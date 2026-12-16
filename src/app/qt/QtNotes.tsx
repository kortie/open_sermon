// QT notes (quiet time): #/qt-notes lists them, #/qt-note?ref=… starts one for the selected verses,
// #/qt-note?id=… opens a saved one. The questions are kept in the note as they were shown, so a later
// language switch or question change does not rewrite old notes. Encrypted on the device
// (core/meditation); nothing leaves it.
import { useCallback, useEffect, useId, useState } from 'react';
import { formatReference, parseReference, type Reference } from '../../core/bible';
import { deleteQtNote, isEmptyQtNote, listQtNotes, newQtNote, openQtNote, QT_ANSWER_MAX, QT_NOTE_MAX, saveQtNote, type QtNote } from '../../core/meditation';
import { t, useLanguage, type Lang } from '../../i18n';
import { useBackHandler } from '../back';
import { bundledBible, usePreferences } from '../preferences';
import { navigate } from '../router';
import { useBible } from '../useBible';
import { qtQuestions } from '../viewer/qtQuestions';

const refLabel = (ref: string, lang: Lang) => {
  const p = parseReference(ref);
  return p.ok ? formatReference(p.ref, lang, 'long') : ref;
};
const dateOf = (ms: number, lang: Lang) => new Date(ms).toLocaleDateString(lang === 'ko' ? 'ko-KR' : 'en-US');

export function QtNoteList() {
  const lang = useLanguage();
  const [items, setItems] = useState<QtNote[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    listQtNotes().then(setItems, () => setFailed(true));
  }, []);

  return (
    <div className="qt-notes" data-testid="qt-note-list">
      <h2 className="page__title">{t('qt_note.list_title')}</h2>
      <p className="card__muted">{t('qt_note.list_intro')}</p>
      {failed && (
        <p className="field__error" role="alert">
          {t('common.load_failed')}
        </p>
      )}
      {items && items.length === 0 && (
        <div data-testid="qt-note-empty">
          <p className="card__muted">{t('qt_note.list_empty')}</p>
          <button type="button" className="button" onClick={() => navigate('read')}>
            {t('reading.go_read')}
          </button>
        </div>
      )}
      {items && items.length > 0 && (
        <ul className="sermon-list">
          {items.map((n) => {
            const first = n.answers.find((a) => a.trim() !== '') ?? n.note;
            return (
              <li key={n.id} className="sermon-list__item" data-testid="qt-note-item">
                <button type="button" className="qt-notes__open" onClick={() => navigate('qt-note', { id: n.id })} data-testid="qt-note-open">
                  <span className="sermon-list__title">{refLabel(n.ref, lang)}</span>
                  <span className="card__muted">{t('common.saved_on', { date: dateOf(n.updated_at, lang) })}</span>
                  {first.trim() !== '' && <span className="qt-notes__snippet">{first}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function QtNoteScreen({ refParam, idParam }: { refParam?: string; idParam?: string }) {
  if (idParam) return <OpenSaved id={idParam} />;
  const parsed = parseReference(refParam ?? '');
  if (!parsed.ok || parsed.ref.ranges.length === 0)
    return (
      <p className="field__error" role="alert">
        {t('common.bad_ref')}
      </p>
    );
  return <StartNew refText={refParam ?? ''} reference={parsed.ref} />;
}

function OpenSaved({ id }: { id: string }) {
  const [note, setNote] = useState<QtNote | null | 'failed' | 'loading'>('loading');
  useEffect(() => {
    openQtNote(id).then(setNote, () => setNote('failed'));
  }, [id]);
  if (note === 'loading') return <p className="card__muted">{t('common.loading')}</p>;
  if (note === 'failed' || note === null)
    return (
      <p className="field__error" role="alert" data-testid="qt-note-missing">
        {t('qt_note.missing')}
      </p>
    );
  return <Editor initial={note} saved />;
}

function StartNew({ refText, reference }: { refText: string; reference: Reference }) {
  const lang = useLanguage();
  const bible = bundledBible(usePreferences());
  const { load } = useBible();
  if (load.state === 'loading') return <p className="card__muted">{t('common.loading')}</p>;
  const texts = load.state === 'ready' ? load.repo.getVerses(bible, reference).map((v) => v.text) : [];
  const q = qtQuestions(formatReference(reference, lang), texts);
  return <Editor initial={newQtNote(refText, [...q.common, q.passage])} saved={false} />;
}

function Passage({ refText }: { refText: string }) {
  const bible = bundledBible(usePreferences());
  const { load } = useBible();
  const parsed = parseReference(refText);
  if (load.state !== 'ready' || !parsed.ok) return null;
  const verses = load.repo.getVerses(bible, parsed.ref);
  if (verses.length === 0) return null;
  return (
    <blockquote className="quote qt-note__passage" data-testid="qt-note-passage">
      {verses.map((v) => (
        <p key={`${v.chapter}:${v.verse}`} className="quote__text">
          <sup>{v.verse}</sup> {v.text}
        </p>
      ))}
    </blockquote>
  );
}

function Editor({ initial, saved: savedAtStart }: { initial: QtNote; saved: boolean }) {
  const id = useId();
  const lang = useLanguage();
  const [note, setNote] = useState(initial);
  const [saved, setSaved] = useState(savedAtStart);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<'saved' | 'save_failed' | 'empty' | 'delete_failed' | null>(null);
  const [confirming, setConfirming] = useState(false);
  useBackHandler(confirming, () => setConfirming(false));

  const edit = useCallback((change: Partial<Pick<QtNote, 'answers' | 'note'>>) => {
    setNote((n) => ({ ...n, ...change }));
    setDirty(true);
    setMessage(null);
  }, []);

  const save = async () => {
    if (isEmptyQtNote(note)) return setMessage('empty');
    try {
      setNote(await saveQtNote(note));
      setSaved(true);
      setDirty(false);
      setMessage('saved');
    } catch {
      setMessage('save_failed');
    }
  };

  const remove = async () => {
    try {
      await deleteQtNote(note.id);
      navigate('qt-notes', undefined, { replace: true });
    } catch {
      setConfirming(false);
      setMessage('delete_failed');
    }
  };

  return (
    <div className="qt-note" data-testid="qt-note">
      <h2 className="page__title" data-testid="qt-note-ref">
        {t('qt_note.title', { ref: refLabel(note.ref, lang) })}
      </h2>
      {saved && <p className="card__muted">{t('common.saved_on', { date: dateOf(note.updated_at, lang) })}</p>}
      <Passage refText={note.ref} />
      <h3 className="qt-note__questions">{t('qt.title')}</h3>
      {note.questions.map((q, i) => (
        <div key={i} className="field">
          <label htmlFor={`${id}-a${i}`} className="field__label">
            {i + 1}. {q}
          </label>
          <textarea
            id={`${id}-a${i}`}
            className="field__input field__textarea"
            rows={4}
            maxLength={QT_ANSWER_MAX}
            value={note.answers[i] ?? ''}
            onChange={(e) => edit({ answers: note.answers.map((a, j) => (j === i ? e.target.value : a)) })}
            data-testid={`qt-note-answer-${i + 1}`}
          />
        </div>
      ))}
      <div className="field">
        <label htmlFor={`${id}-n`} className="field__label">
          {t('qt_note.note_label')}
        </label>
        <textarea
          id={`${id}-n`}
          className="field__input field__textarea"
          rows={5}
          maxLength={QT_NOTE_MAX}
          value={note.note}
          onChange={(e) => edit({ note: e.target.value })}
          data-testid="qt-note-text"
        />
      </div>
      <p className={message === 'saved' ? 'sermons__status' : 'field__error'} role="status" data-testid="qt-note-status">
        {message && t(`qt_note.${message}`)}
      </p>
      {confirming ? (
        <div className="sermon-list__confirm" role="alertdialog" aria-label={t('common.delete')}>
          <p>{t('qt_note.delete_confirm')}</p>
          <div className="sermons__actions">
            <button type="button" className="button" onClick={() => void remove()} data-testid="qt-note-delete-yes">
              {t('common.delete_yes')}
            </button>
            <button type="button" className="button button--secondary" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      ) : (
        <div className="sermons__actions">
          <button type="button" className="button" onClick={() => void save()} disabled={saved && !dirty} data-testid="qt-note-save">
            {t('common.save')}
          </button>
          <button type="button" className="button button--secondary" onClick={() => navigate('qt-notes')} data-testid="qt-note-list-link">
            {t('qt_note.to_list')}
          </button>
          {saved && (
            <button type="button" className="button button--secondary" onClick={() => setConfirming(true)} data-testid="qt-note-delete">
              {t('common.delete')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
