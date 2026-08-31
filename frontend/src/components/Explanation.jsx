/**
 * Explanation.jsx
 * ---------------
 * Two ways of presenting the "why" behind an AI output.
 *
 *   <ExplanationNote>  — always-visible plain-language sentence. Used wherever
 *                        a score is shown, so a number never appears alone.
 *   <WhyButton>        — progressive disclosure: an [i] control that reveals a
 *                        fuller explanation on demand, so tables stay clean
 *                        (wf_priority.png).
 */
import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import FactorBars from './FactorBars';

export function ExplanationNote({ children, className = '' }) {
  if (!children) return null;
  return (
    <div className={`rounded-md border border-ink-200 bg-ink-50 px-3.5 py-2.5 ${className}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Why</p>
      <p className="mt-1 text-sm leading-relaxed text-ink-700">{children}</p>
    </div>
  );
}

export function WhyButton({ title, explanation, factors, positiveLabel }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const buttonRef = useRef(null);
  const panelRef = useRef(null);

  // The panel is rendered in a portal with fixed positioning so it can never be
  // clipped by the table's overflow-x-auto wrapper. Anchor it to the button and
  // keep it inside the viewport (flip up / clamp left as needed).
  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;
    const place = () => {
      const btn = buttonRef.current.getBoundingClientRect();
      const width = 416; // matches w-[26rem]
      const margin = 8;
      let left = btn.right - width; // right-align to the button
      left = Math.max(margin, Math.min(left, window.innerWidth - width - margin));
      const panelH = panelRef.current?.offsetHeight || 0;
      let top = btn.bottom + margin;
      if (panelH && top + panelH > window.innerHeight - margin) {
        top = Math.max(margin, btn.top - margin - panelH); // flip above
      }
      setPos({ top, left });
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open, explanation, factors]);

  // Close when clicking anywhere else on the page.
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (
        buttonRef.current?.contains(e.target) ||
        panelRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Why: ${title}`}
        className="flex h-6 w-6 items-center justify-center rounded-full border border-ink-300 text-xs
                   font-semibold text-ink-600 transition-colors hover:border-ink-500 hover:bg-ink-50"
      >
        i
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            style={{ position: 'fixed', top: pos.top, left: pos.left, width: '26rem' }}
            className="z-50 max-w-[calc(100vw-1rem)] rounded-lg border border-ink-200
                       bg-white p-4 text-left shadow-lg"
            role="dialog"
          >
            <p className="text-sm font-semibold text-ink-900">{title}</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-700">{explanation}</p>

            {factors?.length > 0 && (
              <div className="mt-4 border-t border-ink-100 pt-3">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-500">
                  Contributing factors (SHAP)
                </p>
                <FactorBars factors={factors} positiveLabel={positiveLabel} />
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
