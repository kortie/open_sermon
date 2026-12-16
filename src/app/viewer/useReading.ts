// Reading marks of the chapter on screen (store `reading_mark`). Best effort: a storage failure
// leaves the chapter without marks and never disturbs reading.
import { useCallback, useEffect, useState } from 'react';
import { getChapterReading, markVersesRead, readVerses } from '../../core/store';

export function useChapterReading(book: number, chapter: number) {
  const key = `${book}:${chapter}`;
  const [state, setState] = useState<{ key: string; read: Set<number> }>({ key, read: new Set() });

  useEffect(() => {
    let live = true;
    getChapterReading(book, chapter).then(
      (rec) => live && setState({ key: `${book}:${chapter}`, read: readVerses(rec) }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [book, chapter]);

  const mark = useCallback(
    async (verses: Iterable<number>) => {
      const rec = await markVersesRead(book, chapter, verses);
      setState({ key: `${book}:${chapter}`, read: readVerses(rec) });
    },
    [book, chapter],
  );

  return { read: state.key === key ? state.read : EMPTY, mark };
}

const EMPTY: ReadonlySet<number> = new Set();
