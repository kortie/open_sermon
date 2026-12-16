// Bottom action bar for selected verses (DESIGN 3.1.1). Presentational only.
// Folded (while verses are being chosen): the reference with a small "Share · QT" button, then
// mark as read / clear. Unfolded (that button, or releasing a long press): one compact row with the
// Reflection Draft, Write QT Note (the QT questions show in the note only) and Search My Sermons. The parent owns `expanded` so a long press can unfold it.
import { useEffect, useId, useRef } from 'react';
import { t } from '../i18n';

interface Props {
  reference: string;
  count: number;
  status: 'mark_failed' | null;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onMarkRead: () => void;
  onClearAll: () => void;
  onAction: (action: SelectionAction) => void;
}

/** Unfolded panel, one compact row: the Reflection Draft (primary), QT note, Search My Sermons. */
export const SELECTION_ACTIONS = ['draft', 'qt_note', 'my_sermons'] as const;
export type SelectionAction = (typeof SELECTION_ACTIONS)[number];

export function ActionBar({ reference, count, status, expanded, onExpandedChange, onMarkRead, onClearAll, onAction }: Props) {
  const id = useId();
  const bar = useRef<HTMLElement>(null);
  const spacer = useRef<HTMLDivElement>(null);

  // Keep the last verses reachable: a spacer as tall as the fixed bar.
  useEffect(() => {
    const el = bar.current;
    const sp = spacer.current;
    if (!el || !sp) return;
    const sync = () => {
      sp.style.height = `${el.offsetHeight}px`;
    };
    sync();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sync);
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  return (
    <>
      <div ref={spacer} aria-hidden="true" />
      <section ref={bar} className="action-bar" aria-label={t('selection.bar_label')} data-testid="action-bar" data-selection-keep>
        <div className="action-bar__head">
          <p className="action-bar__ref" aria-live="polite" data-testid="action-ref">
            <span>{reference}</span> <span className="action-bar__count">{t('selection.count', { n: count })}</span>
          </p>
          <button
            type="button"
            className="action-bar__more"
            aria-expanded={expanded}
            aria-controls={`${id}-panel`}
            onClick={() => onExpandedChange(!expanded)}
            data-testid="action-more"
          >
            <span>{t('selection.more')}</span>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
              <path d={expanded ? 'M6 9l6 6 6-6' : 'M6 15l6-6 6 6'} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </svg>
          </button>
        </div>
        <div className="action-bar__grid">
          <button type="button" className="button" onClick={onMarkRead} data-testid="action-mark-read">
            {t('selection.mark_read')}
          </button>
          <button type="button" className="button button--secondary" onClick={onClearAll} data-testid="action-clear-all">
            {t('selection.clear_all')}
          </button>
        </div>
        {expanded && (
          <div id={`${id}-panel`} className="action-bar__panel action-bar__tools" data-testid="action-panel">
            {SELECTION_ACTIONS.map((k) => (
              <button
                key={k}
                type="button"
                className={k === 'draft' ? 'button' : 'button button--secondary'}
                onClick={() => onAction(k)}
                data-testid={`action-${k}`}
              >
                {t(`selection.action.${k}`)}
              </button>
            ))}
          </div>
        )}
        {status && (
          <p className="action-bar__status action-bar__status--error" role="status" data-testid="action-status">
            {t(`selection.${status}`)}
          </p>
        )}
      </section>
    </>
  );
}
