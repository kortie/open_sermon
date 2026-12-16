// Book / chapter dropdown lists of the reader toolbar. Each list opens inside the sticky
// toolbar, so it stays on screen however far the chapter has been scrolled. Buttons, not native
// <select>: WebKit applies a user-agent stylesheet to it that our CSP (style-src 'self') reports.
import { BOOKS, bookName, type BibleSource, type BookNo } from '../../core/bible';
import { t, type Lang } from '../../i18n';

export type PickerKind = 'book' | 'chapter';

interface Props {
  kind: PickerKind;
  repo: BibleSource;
  bible: string;
  lang: Lang;
  book: BookNo;
  chapter: number;
  onBook: (book: BookNo) => void;
  onChapter: (chapter: number) => void;
}

const OT_LAST = 39;

export function ReaderPicker({ kind, repo, bible, lang, book, chapter, onBook, onChapter }: Props) {
  if (kind === 'book') {
    const bookButtons = (from: number, to: number) =>
      BOOKS.slice(from - 1, to).map((b) => (
        <button key={b.no} type="button" className="picker__item" aria-pressed={b.no === book} onClick={() => onBook(b.no)} data-testid={`pick-book-${b.no}`}>
          {bookName(b.no, lang, 'long')}
        </button>
      ));
    return (
      <>
        <p className="picker__title">{t('viewer.book_choose')}</p>
        <p className="picker__group">{t('viewer.testament_ot')}</p>
        <div className="picker__grid">{bookButtons(1, OT_LAST)}</div>
        <p className="picker__group">{t('viewer.testament_nt')}</p>
        <div className="picker__grid">{bookButtons(OT_LAST + 1, BOOKS.length)}</div>
      </>
    );
  }
  const count = repo.chapterCount(bible, book);
  return (
    <>
      <p className="picker__title">{t('viewer.chapter_choose')}</p>
      <div className="picker__grid picker__grid--numbers">
        {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" className="picker__item" aria-pressed={n === chapter} onClick={() => onChapter(n)} data-testid={`pick-chapter-${n}`}>
            {n}
          </button>
        ))}
      </div>
    </>
  );
}
