import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { MIGRATIONS, openDb } from '../../../src/core/store/db';
import { clearBookReading, getChapterReading, listReading, markVersesRead, readVerses } from '../../../src/core/store/reading';

let n = 0;
const opened: IDBDatabase[] = [];
async function open() {
  const db = await openDb(`reading-${++n}-${Date.now()}`, MIGRATIONS);
  opened.push(db);
  return db;
}
afterEach(() => {
  opened.splice(0).forEach((db) => db.close());
});

describe('core/store reading marks', () => {
  it('counts each mark per verse and keeps chapters apart', async () => {
    const db = await open();
    await markVersesRead(43, 3, [16, 17], db);
    const rec = await markVersesRead(43, 3, [16, 16, 18], db);
    expect(rec.counts).toEqual({ '16': 2, '17': 1, '18': 1 });
    await markVersesRead(43, 4, [1], db);
    expect([...readVerses(await getChapterReading(43, 3, db))].sort((a, b) => a - b)).toEqual([16, 17, 18]);
    expect(await listReading(db)).toHaveLength(2);
  });

  it('ignores invalid verse numbers', async () => {
    const db = await open();
    const rec = await markVersesRead(1, 1, [0, -2, 1.5, 3], db);
    expect(rec.counts).toEqual({ '3': 1 });
  });

  it('clears one book only', async () => {
    const db = await open();
    await markVersesRead(43, 1, [1], db);
    await markVersesRead(43, 21, [25], db);
    await markVersesRead(44, 1, [1], db);
    await clearBookReading(43, db);
    const left = await listReading(db);
    expect(left.map((r) => [r.book, r.chapter])).toEqual([[44, 1]]);
  });

  it('readVerses of nothing is empty', () => {
    expect(readVerses(undefined).size).toBe(0);
  });
});
