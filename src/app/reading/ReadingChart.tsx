// Bible reading chart: verses marked as read from the reader's action bar (store `reading_mark`).
// Totals come from the bundled bible (verse numbering is shared by the bundled and imported bibles).
// Everything stays on the device.
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { BOOKS, bookName, canonicalRef, type BookNo } from '../../core/bible';
import { clearBookReading, listReading, readVerses, type ReadingRecord } from '../../core/store';
import { t, useLanguage } from '../../i18n';
import { useBackHandler } from '../back';
import { bundledBible, usePreferences } from '../preferences';
import { navigate } from '../router';
import { useBible } from '../useBible';

const OT_LAST = 39;

/** Read verses per chapter: key `${book}:${chapter}` → verse numbers. */
function readMap(records: readonly ReadingRecord[]): Map<string, Set<number>> {
  return new Map(records.map((r) => [`${r.book}:${r.chapter}`, readVerses(r)]));
}

/** Percent with one decimal, so a few verses of the whole Bible do not show as 0. */
const pct = (read: number, total: number) => (total > 0 ? Math.floor((read / total) * 1000) / 10 : 0);

export function ReadingChart() {
  const id = useId();
  const lang = useLanguage();
  const bible = bundledBible(usePreferences());
  const { load } = useBible();
  const [records, setRecords] = useState<ReadingRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<BookNo | null>(null);
  const [confirming, setConfirming] = useState(false);
  useBackHandler(open !== null, () => setOpen(null));
  useBackHandler(confirming, () => setConfirming(false));

  const reload = useCallback(() => {
    listReading().then(setRecords, () => setFailed(true));
  }, []);
  useEffect(reload, [reload]);

  // Verse totals per book and chapter: totals[book - 1][chapter - 1].
  const totals = useMemo(() => {
    if (load.state !== 'ready') return null;
    const repo = load.repo;
    return BOOKS.map((b) => Array.from({ length: repo.chapterCount(bible, b.no) }, (_, i) => repo.verseCount(bible, b.no, i + 1)));
  }, [load, bible]);

  const read = useMemo(() => readMap(records ?? []), [records]);

  if (failed || load.state === 'failed')
    return (
      <p className="field__error" role="alert">
        {t('reading.load_failed')}
      </p>
    );
  if (!totals || !records) return <p className="card__muted">{t('common.loading')}</p>;

  /** Read verses in a chapter, counting only verses that exist in the bundled bible. */
  const readIn = (book: number, chapter: number) => {
    const total = totals[book - 1]?.[chapter - 1] ?? 0;
    let n = 0;
    for (const v of read.get(`${book}:${chapter}`) ?? []) if (v <= total) n++;
    return n;
  };
  const books = BOOKS.map((b) => {
    const chapters = totals[b.no - 1] ?? [];
    const readPer = chapters.map((_, i) => readIn(b.no, i + 1));
    return {
      no: b.no,
      chapters,
      readPer,
      total: chapters.reduce((a, n) => a + n, 0),
      read: readPer.reduce((a, n) => a + n, 0),
    };
  });
  const allTotal = books.reduce((a, b) => a + b.total, 0);
  const allRead = books.reduce((a, b) => a + b.read, 0);
  const chapterCount = books.reduce((a, b) => a + b.chapters.length, 0);
  const chaptersDone = books.reduce((a, b) => a + b.chapters.filter((n, i) => n > 0 && b.readPer[i] === n).length, 0);

  const clear = async (book: BookNo) => {
    try {
      await clearBookReading(book);
      setConfirming(false);
      reload();
    } catch {
      setFailed(true);
    }
  };

  const bookRow = (b: (typeof books)[number]) => {
    const expanded = open === b.no;
    const name = bookName(b.no, lang, 'long');
    return (
      <li key={b.no} className="reading__book">
        <button
          type="button"
          className="reading__book-head"
          aria-expanded={expanded}
          aria-controls={`${id}-b${b.no}`}
          onClick={() => {
            setConfirming(false);
            setOpen(expanded ? null : b.no);
          }}
          data-testid={`reading-book-${b.no}`}
        >
          <span className="reading__book-name">{name}</span>
          <span className="reading__book-count">{t('reading.book_progress', { read: b.read, total: b.total })}</span>
          <Bar value={pct(b.read, b.total)} />
        </button>
        {expanded && (
          <div id={`${id}-b${b.no}`} className="reading__chapters" data-testid="reading-chapters">
            <p className="card__muted">{t('reading.chapters_title', { book: name })}</p>
            <div className="picker__grid picker__grid--numbers">
              {b.chapters.map((total, i) => {
                const n = b.readPer[i] ?? 0;
                const state = n === 0 ? '' : n >= total ? ' reading__ch--full' : ' reading__ch--partial';
                return (
                  <button
                    key={i}
                    type="button"
                    className={`picker__item reading__ch${state}`}
                    aria-label={t('reading.chapter_aria', { chapter: i + 1, read: n, total })}
                    onClick={() => navigate('read', { ref: canonicalRef({ book: b.no, chapter: i + 1, ranges: [] }) })}
                    data-testid={`reading-ch-${i + 1}`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <p className="reading__legend card__muted">
              <span className="reading__swatch reading__ch--partial" aria-hidden="true" /> {t('reading.legend_partial')}{' '}
              <span className="reading__swatch reading__ch--full" aria-hidden="true" /> {t('reading.legend_full')}
            </p>
            {b.read > 0 &&
              (confirming ? (
                <div className="card" role="alertdialog" aria-labelledby={`${id}-c`}>
                  <p id={`${id}-c`}>{t('reading.clear_confirm', { book: name })}</p>
                  <div className="sermons__actions">
                    <button type="button" className="button" onClick={() => void clear(b.no)} data-testid="reading-clear-yes">
                      {t('reading.clear_yes')}
                    </button>
                    <button type="button" className="button button--secondary" onClick={() => setConfirming(false)}>
                      {t('reading.clear_no')}
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="button button--secondary reading__clear" onClick={() => setConfirming(true)} data-testid="reading-clear">
                  {t('reading.clear_book')}
                </button>
              ))}
          </div>
        )}
      </li>
    );
  };

  return (
    <section className="reading" aria-labelledby={`${id}-h`} data-testid="reading">
      <h2 id={`${id}-h`} className="page__title">
        {t('reading.title')}
      </h2>
      <div className="card" data-testid="reading-summary">
        <p className="reading__summary">{t('reading.summary', { read: allRead, total: allTotal, pct: pct(allRead, allTotal) })}</p>
        <Bar value={pct(allRead, allTotal)} />
        <p className="card__muted">{t('reading.chapters_done', { n: chaptersDone, total: chapterCount })}</p>
      </div>
      {allRead === 0 ? (
        <div className="card" data-testid="reading-empty">
          <p>{t('reading.empty')}</p>
          <button type="button" className="button" onClick={() => navigate('read')}>
            {t('reading.go_read')}
          </button>
        </div>
      ) : (
        <p className="card__muted">{t('reading.intro')}</p>
      )}
      <p className="picker__group">{t('viewer.testament_ot')}</p>
      <ul className="reading__books">{books.slice(0, OT_LAST).map(bookRow)}</ul>
      <p className="picker__group">{t('viewer.testament_nt')}</p>
      <ul className="reading__books">{books.slice(OT_LAST).map(bookRow)}</ul>
    </section>
  );
}

function Bar({ value }: { value: number }) {
  return (
    <span className="reading__bar" aria-hidden="true">
      <span className="reading__fill" style={{ width: `${value}%` }} />
    </span>
  );
}
