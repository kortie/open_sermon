// Bible viewer (DESIGN 3.1, 3.2; S12 layout). The top of the screen is a single sticky toolbar row —
// [book ▾] [chapter ▾] [bible ▾] [search] — so the first verse shows without scrolling.
// Each ▾ opens its list inside the sticky toolbar, so it is on screen even after scrolling down.
// The DB loads lazily after the first paint (DESIGN ch. 10). Text is rendered as React text nodes only (rule 9).
import { useCallback, useState } from 'react';
import { bookName, parseReference, type BookNo, type VerseRange } from '../../core/bible';
import { t, useLanguage } from '../../i18n';
import { usePreferences } from '../preferences';
import { useReader } from '../useBible';
import { BibleSwitcher, useBibleLabel } from './BibleSwitcher';
import { ChapterView } from './ChapterView';
import { ReaderPicker, type PickerKind } from './ReaderPicker';
import { SearchPanel } from './SearchPanel';
import { useBackHandler } from '../back';

export interface Position {
  book: BookNo;
  chapter: number;
  highlight: VerseRange[];
  /** Bumped on every navigation so the same target scrolls again. */
  seq: number;
}

interface Props {
  /** Reference to open (e.g. from Home's passage of the day): "JHN 3:16" or a Korean short form. */
  initialRef?: string;
  /** Query to search right away (opens the search tab). */
  initialQuery?: string;
}

type Panel = 'none' | PickerKind | 'bible';

function initialPosition(ref: string | undefined): Position {
  const r = ref ? parseReference(ref) : null;
  if (r?.ok) return { book: r.ref.book, chapter: r.ref.chapter, highlight: r.ref.ranges, seq: 1 };
  return { book: 43, chapter: 1, highlight: [], seq: 0 };
}

export function Viewer({ initialRef, initialQuery }: Props) {
  const lang = useLanguage();
  const bible = usePreferences().bible_id;
  const bibleLabel = useBibleLabel(bible);
  const { load, retry } = useReader(bible);
  const [tab, setTab] = useState<'read' | 'search'>(initialQuery !== undefined ? 'search' : 'read');
  const [panel, setPanel] = useState<Panel>('none');
  const [pos, setPos] = useState<Position>(() => initialPosition(initialRef));

  const goTo = useCallback((book: BookNo, chapter: number, highlight: VerseRange[] = []) => {
    setPos((p) => ({ book, chapter, highlight, seq: p.seq + 1 }));
    setTab('read');
    setPanel('none');
  }, []);

  // A new book opens at chapter 1 and the chapter list opens next.
  const pickBook = (book: BookNo) => {
    if (book !== pos.book) setPos((p) => ({ book, chapter: 1, highlight: [], seq: p.seq + 1 }));
    setTab('read');
    setPanel('chapter');
  };

  const toggle = (p: Panel) => setPanel((cur) => (cur === p ? 'none' : p));
  // Back key: close an open panel first, then the search tab opened from the reader (DESIGN ch. 8).
  useBackHandler(tab === 'search' && initialQuery === undefined, () => setTab('read'));
  useBackHandler(panel !== 'none', () => setPanel('none'));

  const toolbar = (
    <div className="reader-bar" role="toolbar" aria-label={t('viewer.toolbar')} data-testid="reader-bar">
      <button
        type="button"
        className="reader-bar__book"
        aria-expanded={panel === 'book'}
        aria-controls="reader-pop"
        onClick={() => toggle('book')}
        data-testid="picker-book"
      >
        <span className="visually-hidden">{t('viewer.book_choose')}</span>
        <span className="reader-bar__label">{bookName(pos.book, lang, 'long')}</span>
        <Chevron open={panel === 'book'} />
      </button>
      <button
        type="button"
        className="reader-bar__num"
        aria-expanded={panel === 'chapter'}
        aria-controls="reader-pop"
        onClick={() => toggle('chapter')}
        data-testid="picker-chapter"
      >
        <span className="visually-hidden">{t('viewer.chapter_choose')}</span>
        <span className="reader-bar__label">{t('viewer.chapter_label', { n: pos.chapter })}</span>
      </button>
      <button
        type="button"
        className="reader-bar__bible"
        aria-expanded={panel === 'bible'}
        aria-controls="reader-pop"
        onClick={() => toggle('bible')}
        data-testid="reader-bible-toggle"
      >
        <span className="visually-hidden">{t('viewer.bible_choose')}</span>
        <span className="reader-bar__label">{bibleLabel}</span>
      </button>
      <button
        type="button"
        className="reader-bar__icon"
        aria-label={t('viewer.tab_search')}
        aria-pressed={tab === 'search'}
        onClick={() => {
          setPanel('none');
          setTab((cur) => (cur === 'search' ? 'read' : 'search'));
        }}
        data-testid="reader-search-toggle"
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
          <circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="2.2" fill="none" />
          <path d="M15.5 15.5 20 20" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );

  let body;
  if (load.state === 'loading') {
    body = (
      <p className="viewer__status" role="status" data-testid="viewer-loading">
        {t('viewer.loading')}
      </p>
    );
  } else if (load.state === 'failed') {
    body = (
      <div className="viewer__status" role="alert">
        <p>{t('viewer.load_failed')}</p>
        <button type="button" className="button" onClick={retry}>
          {t('viewer.retry')}
        </button>
      </div>
    );
  } else {
    const { repo } = load;
    body = (
      <>
        {tab === 'read' ? (
          <ChapterView repo={repo} bible={bible} lang={lang} pos={pos} onGo={goTo} />
        ) : (
          <SearchPanel key={bible} repo={repo} bible={bible} lang={lang} onGo={goTo} initialQuery={initialQuery} />
        )}
      </>
    );
  }

  let pop = null;
  if (panel === 'bible') pop = <BibleSwitcher current={bible} onDone={() => setPanel('none')} />;
  else if (panel !== 'none' && load.state === 'ready')
    pop = (
      <div className="picker__panel" data-testid="picker-panel">
        <ReaderPicker
          kind={panel}
          repo={load.repo}
          bible={bible}
          lang={lang}
          book={pos.book}
          chapter={pos.chapter}
          onBook={pickBook}
          onChapter={(c) => goTo(pos.book, c)}
        />
      </div>
    );

  return (
    <div className="viewer" data-testid="viewer">
      <div className="reader-top">
        {toolbar}
        {pop && (
          <>
            <button type="button" className="reader-pop__backdrop" tabIndex={-1} aria-label={t('viewer.picker_close')} onClick={() => setPanel('none')} data-testid="picker-backdrop" />
            <div id="reader-pop" className="reader-pop">
              {pop}
            </div>
          </>
        )}
      </div>
      {body}
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg className="reader-bar__chevron" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path d={open ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}
