import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { bookName, canonicalRef, formatReference, type BibleSource, type BookNo, type VerseRange } from '../../core/bible';
import { selectionReference } from '../../core/selection';
import { t, type Lang } from '../../i18n';
import { ActionBar, type SelectionAction } from '../../ui/ActionBar';
import { navigate } from '../router';
import { useLongPress, useTapOutside } from './useLongPress';
import { useChapterReading } from './useReading';
import { recordStats, useSelection } from './useSelection';
import { VerseList } from './VerseList';
import type { Position } from './Viewer';
import { useBackHandler } from '../back';

interface Props {
  repo: BibleSource;
  bible: string;
  lang: Lang;
  pos: Position;
  onGo: (book: BookNo, chapter: number, highlight?: VerseRange[]) => void;
}

export function ChapterView({ repo, bible, lang, pos, onGo }: Props) {
  const id = useId();
  const listRef = useRef<HTMLOListElement>(null);
  const verses = useMemo(() => repo.getChapter(bible, pos.book, pos.chapter), [repo, bible, pos.book, pos.chapter]);
  const prev = repo.adjacentChapter(bible, pos.book, pos.chapter, -1);
  const next = repo.adjacentChapter(bible, pos.book, pos.chapter, 1);
  const name = bookName(pos.book, lang, 'long');
  const { state: sel, send } = useSelection(`${bible}:${pos.book}:${pos.chapter}`);
  const [status, setStatus] = useState<'mark_failed' | null>(null);
  const selecting = sel.mode === 'selecting';
  // Unfolded action bar (Share · QT): its button, or releasing a long press. Folds again when the
  // selection ends; the back key folds it before it clears the selection.
  const [expanded, setExpanded] = useState(false);
  const longPressed = useRef(false);
  useBackHandler(selecting, () => send({ t: 'clear_all' }));
  useBackHandler(selecting && expanded, () => setExpanded(false));
  if (!selecting && expanded) setExpanded(false);
  const reference = selecting ? formatReference(selectionReference(pos.book, pos.chapter, sel.verses), lang) : '';
  const { read, mark } = useChapterReading(pos.book, pos.chapter);
  useLongPress(listRef, {
    onLongPress: (verse) => {
      longPressed.current = true;
      send({ t: 'long_press', verse });
    },
    onTap: (verse) => send({ t: 'tap', verse }),
    onDragTo: (verse) => send({ t: 'drag_to', verse }),
    onDragEnd: () => {
      send({ t: 'drag_end' });
      if (longPressed.current) setExpanded(true);
      longPressed.current = false;
    },
    onCancelledAttempt: () => recordStats(['long_press_cancel']),
  });
  useTapOutside(selecting, () => send({ t: 'tap_empty' }));

  // A new selection (or change) hides the previous message.
  const selKey = [...sel.verses].join(',');
  const [shownFor, setShownFor] = useState(selKey);
  if (shownFor !== selKey) {
    setShownFor(selKey);
    setStatus(null);
  }

  // Mark the selection as read (once more), then clear it so the faint read background shows.
  const markRead = () => {
    const chosen = [...sel.verses];
    send({ t: 'action' });
    mark(chosen).then(
      () => send({ t: 'clear_all' }),
      () => setStatus('mark_failed'),
    );
  };

  // Independent screens get the canonical reference ("JHN 15:1-8,12") in the URL; no verse text.
  const openAction = (action: SelectionAction) => {
    const ref = canonicalRef(selectionReference(pos.book, pos.chapter, sel.verses));
    send({ t: 'action' });
    if (action === 'my_sermons') navigate('retrieve', { ref });
    else if (action === 'qt_note') navigate('qt-note', { ref });
    // The Reflection Draft always opens the generate screen; without a connection it explains
    // the choices there (connect AI / use the outline) and sends nothing (DESIGN 3.1.1, S12).
    else navigate('generate', { ref, kind: 'sermon' });
  };

  useEffect(() => {
    const first = pos.highlight[0]?.start;
    const target = first ? listRef.current?.querySelector(`[data-verse="${first}"]`) : null;
    if (target) target.scrollIntoView({ block: 'center' });
    else if (pos.seq > 0) window.scrollTo({ top: 0 });
  }, [pos]);

  return (
    <section className="chapter" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="visually-hidden" data-testid="chapter-title">
        {t('viewer.chapter_heading', { book: name, chapter: pos.chapter })}
      </h2>

      {verses.length === 0 && (
        <p className="card__muted" data-testid="chapter-missing">
          {t('viewer.chapter_missing')}
        </p>
      )}

      <VerseList verses={verses} highlight={pos.highlight} selected={sel.verses} read={read} listRef={listRef} onCheck={(verse) => send({ t: 'toggle_check', verse })} />

      <nav className="chapter__nav">
        <button
          type="button"
          className="button button--secondary"
          disabled={!prev}
          onClick={() => prev && onGo(prev.book, prev.chapter)}
          data-testid="prev-chapter"
        >
          {t('viewer.prev')}
        </button>
        <button
          type="button"
          className="button button--secondary"
          disabled={!next}
          onClick={() => next && onGo(next.book, next.chapter)}
          data-testid="next-chapter"
        >
          {t('viewer.next')}
        </button>
      </nav>

      {selecting && (
        <ActionBar
          reference={reference}
          count={sel.verses.size}
          status={status}
          expanded={expanded}
          onExpandedChange={setExpanded}
          onMarkRead={markRead}
          onClearAll={() => send({ t: 'clear_all' })}
          onAction={openAction}
        />
      )}
    </section>
  );
}
