import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { deleteQtNote, isEmptyQtNote, listQtNotes, newQtNote, openQtNote, QT_ANSWER_MAX, saveQtNote } from '../../../src/core/meditation/note';
import { MIGRATIONS, openDb } from '../../../src/core/store/db';
import { listQtNoteRecords } from '../../../src/core/store/qtNote';
import { getOrCreateDeviceKey } from '../../../src/core/vault/crypto-key';

const opened: IDBDatabase[] = [];
async function device() {
  const db = await openDb(`qt-${Math.random()}`, MIGRATIONS);
  opened.push(db);
  return { db, key: await getOrCreateDeviceKey(db) };
}
afterEach(() => {
  opened.splice(0).forEach((db) => db.close());
});

describe('core/meditation QT notes', () => {
  it('a new note has one empty answer per question and is empty', () => {
    const n = newQtNote('JHN 3:16', ['a', 'b', 'c'], 9);
    expect(n.answers).toEqual(['', '', '']);
    expect(n.created_at).toBe(9);
    expect(isEmptyQtNote(n)).toBe(true);
    expect(isEmptyQtNote({ answers: ['  ', ''], note: 'x' })).toBe(false);
  });

  it('saves encrypted (fresh IV each time) and opens again; list is newest first; delete removes', async () => {
    const d = await device();
    const a = { ...newQtNote('JHN 3:16', ['Q1'], 1), answers: ['비밀답변ZQX'] };
    await saveQtNote(a, { ...d, now: 10 });
    const r1 = (await listQtNoteRecords(d.db))[0]!;
    await saveQtNote(a, { ...d, now: 11 });
    const r2 = (await listQtNoteRecords(d.db))[0]!;
    expect(JSON.stringify([...new Uint8Array(r1.ciphertext)])).not.toBe(JSON.stringify([...new Uint8Array(r2.ciphertext)]));
    expect([...r1.iv]).not.toEqual([...r2.iv]);
    expect(new TextDecoder().decode(r2.ciphertext)).not.toContain('비밀답변');

    const b = { ...newQtNote('PSA 23:1', ['Q'], 2), note: '기도' };
    await saveQtNote(b, { ...d, now: 20 });
    const list = await listQtNotes(d);
    expect(list.map((n) => n.ref)).toEqual(['PSA 23:1', 'JHN 3:16']);
    expect((await openQtNote(a.id, d))?.answers).toEqual(['비밀답변ZQX']);
    expect((await openQtNote(a.id, d))?.updated_at).toBe(11);

    await deleteQtNote(a.id, d.db);
    expect(await openQtNote(a.id, d)).toBeNull();
  });

  it('clips answers to the maximum length', async () => {
    const d = await device();
    const n = { ...newQtNote('JHN 1:1', ['Q'], 1), answers: ['가'.repeat(QT_ANSWER_MAX + 50)] };
    await saveQtNote(n, d);
    expect([...(await openQtNote(n.id, d))!.answers[0]!].length).toBe(QT_ANSWER_MAX);
  });
});
