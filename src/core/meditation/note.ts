// Encrypted QT notes. The questions (as shown when the note was made), the answers and the free note
// are JSON-encoded and encrypted with the device key before they reach core/store.
import { deleteQtNote, getQtNote, listQtNoteRecords, putQtNote, type QtNoteRecord } from '../store/qtNote';
import { decryptText, encrypt } from '../vault/cipher';

export const QT_ANSWER_MAX = 2000;
export const QT_NOTE_MAX = 4000;

export interface QtNote {
  id: string;
  ref: string;
  questions: string[];
  /** One answer per question (same length as questions). */
  answers: string[];
  note: string;
  created_at: number;
  updated_at: number;
}

export interface NoteOpts {
  db?: IDBDatabase;
  key?: CryptoKey;
}

const clip = (s: string, max: number) => [...s].slice(0, max).join('');

export function newQtNote(ref: string, questions: readonly string[], now: number = Date.now()): QtNote {
  return { id: crypto.randomUUID(), ref, questions: [...questions], answers: questions.map(() => ''), note: '', created_at: now, updated_at: now };
}

/** True when nothing has been written yet (such a note is not worth saving). */
export function isEmptyQtNote(n: Pick<QtNote, 'answers' | 'note'>): boolean {
  return n.answers.every((a) => a.trim() === '') && n.note.trim() === '';
}

async function toRecord(n: QtNote, key?: CryptoKey): Promise<QtNoteRecord> {
  const body = { v: 1, questions: n.questions, answers: n.answers.map((a) => clip(a, QT_ANSWER_MAX)), note: clip(n.note, QT_NOTE_MAX) };
  const { ciphertext, iv } = await encrypt(JSON.stringify(body), key);
  return { id: n.id, ref: n.ref, created_at: n.created_at, updated_at: n.updated_at, ciphertext, iv };
}

async function fromRecord(r: QtNoteRecord, key?: CryptoKey): Promise<QtNote> {
  const body = JSON.parse(await decryptText(r.ciphertext, r.iv, key)) as { questions: string[]; answers: string[]; note: string };
  return { id: r.id, ref: r.ref, questions: body.questions, answers: body.answers, note: body.note, created_at: r.created_at, updated_at: r.updated_at };
}

/** Save (create or replace); `updated_at` becomes `now`. */
export async function saveQtNote(n: QtNote, opts: NoteOpts & { now?: number } = {}): Promise<QtNote> {
  const saved = { ...n, updated_at: opts.now ?? Date.now() };
  await putQtNote(await toRecord(saved, opts.key), opts.db);
  return saved;
}

export async function openQtNote(id: string, opts: NoteOpts = {}): Promise<QtNote | null> {
  const r = await getQtNote(id, opts.db);
  return r ? fromRecord(r, opts.key) : null;
}

/** Every note decrypted, newest first. */
export async function listQtNotes(opts: NoteOpts = {}): Promise<QtNote[]> {
  return Promise.all((await listQtNoteRecords(opts.db)).map((r) => fromRecord(r, opts.key)));
}

export { deleteQtNote };
