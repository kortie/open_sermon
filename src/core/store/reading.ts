// `reading_mark` store: verses the user marked as read from the reader's action bar. One record per
// chapter; `counts` keeps how many times each verse was marked. Verse numbers only, never text, and
// independent of the reading bible (book/chapter/verse numbering is shared).
import { req, withTransaction } from './db';

export interface ReadingRecord {
  book: number;
  chapter: number;
  /** Verse number (as a string key) → times marked as read (≥ 1). */
  counts: Record<string, number>;
  updated_at: number;
}

const STORE = 'reading_mark';

/** Mark verses of one chapter as read once more. Returns the updated record. */
export async function markVersesRead(book: number, chapter: number, verses: Iterable<number>, db?: IDBDatabase, now: () => number = Date.now): Promise<ReadingRecord> {
  const list = [...new Set(verses)].filter((v) => Number.isInteger(v) && v > 0);
  return withTransaction(
    STORE,
    'readwrite',
    async (tx) => {
      const store = tx.objectStore(STORE);
      const prev = (await req(store.get([book, chapter]))) as ReadingRecord | undefined;
      const counts = { ...(prev?.counts ?? {}) };
      for (const v of list) counts[String(v)] = (counts[String(v)] ?? 0) + 1;
      const rec: ReadingRecord = { book, chapter, counts, updated_at: now() };
      await req(store.put(rec));
      return rec;
    },
    db,
  );
}

export async function getChapterReading(book: number, chapter: number, db?: IDBDatabase): Promise<ReadingRecord | undefined> {
  return withTransaction(STORE, 'readonly', (tx) => req(tx.objectStore(STORE).get([book, chapter])) as Promise<ReadingRecord | undefined>, db);
}

export async function listReading(db?: IDBDatabase): Promise<ReadingRecord[]> {
  return (await withTransaction(STORE, 'readonly', (tx) => req(tx.objectStore(STORE).getAll()), db)) as ReadingRecord[];
}

/** Remove the reading marks of every chapter of one book. */
export async function clearBookReading(book: number, db?: IDBDatabase): Promise<void> {
  await withTransaction(
    STORE,
    'readwrite',
    (tx) => req(tx.objectStore(STORE).delete(IDBKeyRange.bound([book, 0], [book, Number.MAX_SAFE_INTEGER]))),
    db,
  );
}

/** Verse numbers marked at least once in a record. */
export function readVerses(rec: ReadingRecord | undefined): Set<number> {
  if (!rec) return new Set();
  return new Set(
    Object.entries(rec.counts)
      .filter(([, n]) => n > 0)
      .map(([v]) => Number(v)),
  );
}
