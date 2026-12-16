// `qt_note` store: QT (quiet time) notes. Plain: canonical reference and dates. The questions,
// answers and free note are one AES-GCM ciphertext made by core/meditation before reaching here.
import { req, withTransaction } from './db';

export interface QtNoteRecord {
  id: string;
  /** Canonical reference of the passage ("JHN 3:16-17"). */
  ref: string;
  created_at: number;
  updated_at: number;
  ciphertext: ArrayBuffer;
  iv: Uint8Array;
}

export async function putQtNote(record: QtNoteRecord, db?: IDBDatabase): Promise<void> {
  await withTransaction('qt_note', 'readwrite', (tx) => req(tx.objectStore('qt_note').put(record)), db);
}

export async function getQtNote(id: string, db?: IDBDatabase): Promise<QtNoteRecord | undefined> {
  return withTransaction('qt_note', 'readonly', (tx) => req(tx.objectStore('qt_note').get(id)) as Promise<QtNoteRecord | undefined>, db);
}

/** All records, newest first. */
export async function listQtNoteRecords(db?: IDBDatabase): Promise<QtNoteRecord[]> {
  const rows = (await withTransaction('qt_note', 'readonly', (tx) => req(tx.objectStore('qt_note').getAll()), db)) as QtNoteRecord[];
  return rows.sort((a, b) => b.updated_at - a.updated_at);
}

export async function deleteQtNote(id: string, db?: IDBDatabase): Promise<void> {
  await withTransaction('qt_note', 'readwrite', (tx) => req(tx.objectStore('qt_note').delete(id)), db);
}
