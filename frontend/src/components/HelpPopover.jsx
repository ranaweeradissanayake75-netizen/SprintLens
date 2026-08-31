/**
 * HelpPopover.jsx
 * ---------------
 * A small round button that reveals a panel of guidance on demand.
 *
 * Used for two different jobs, which is why the trigger label is a prop:
 *   "?" — how do I decide what to type in this box (see FormPanel's Field)
 *   "i" — why did the AI produce this result (see Explanation's WhyButton)
 *
 * The guidance stays hidden until asked for, so a form full of hints does not
 * become harder to read than the form itself.
 */
import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';

export default function HelpPopover({ trigger = '?', title, ariaLabel, align = 'left', width = 'w-[24rem]', children }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const buttonRef = useRef(null);
  const panelRef = useRef(null);

  // Pixel width, parsed from the Tailwind `w-[Nrem]` prop, so a fixed-position
  // panel can be right-aligned and clamped inside the viewport.
  const remMatch = /\[(\d+(?:\.\d+)?)rem\]/.exec(width);
  const panelWidth = remMatch ? parseFloat(remMatch[1]) * 16 : 384;

  // Position the panel in a portal with fixed coords so no ancestor with
  // overflow (e.g. a table's overflow-x-auto) can clip it.
  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;
    const place = () => {
      const btn = buttonRef.current.getBoundingClientRect();
      const margin = 8;
      const w = Math.min(panelWidth, window.innerWidth - 2 * margin);
      let left = align === 'right' ? btn.right - w : btn.left;
      left = Math.max(margin, Math.min(left, window.innerWidth - w - margin));
      const panelH = panelRef.current?.offsetHeight || 0;
      let top = btn.bottom + margin;
      if (panelH && top + panelH > window.innerHeight - margin) {
        top = Math.max(margin, btn.top - margin - panelH); // flip above
      }
      setPos({ top, left, width: w });
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open, align, panelWidth, children]);

  // Dismiss on an outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (buttonRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return;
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

  // A <span> wrapper, not a <div>: these buttons sit inside paragraphs and
  // table headings, where a block element would be invalid markup.
  return (
    <span className="inline-block align-middle">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={ariaLabel || `Help: ${title}`}
        className="flex h-5 w-5 items-center justify-center rounded-full border border-ink-300 text-[11px]
                   font-semibold leading-none text-ink-500 transition-colors
                   hover:border-ink-500 hover:bg-ink-50 hover:text-ink-800"
      >
        {trigger}
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width || panelWidth }}
            /* normal-case / tracking-normal / font-normal reset the styling of the
               surrounding context — these buttons sit in table headings, which are
               uppercase and letter-spaced, and the panel must not inherit that. */
            className="z-50 rounded-lg border border-ink-200 bg-white p-4 text-left text-sm font-normal
                       normal-case tracking-normal text-ink-700 shadow-lg"
          >
            {title && <p className="mb-2 text-sm font-semibold text-ink-900">{title}</p>}
            <div className="space-y-2.5 text-sm leading-relaxed text-ink-700">{children}</div>
          </div>,
          document.body,
        )}
    </span>
  );
}

/** A compact two-column reference table used inside the help panels. */
export function HelpTable({ rows, headers }) {
  return (
    <table className="w-full text-xs">
      {headers && (
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h} className="pb-1 pr-3 text-left font-semibold uppercase tracking-wide text-ink-500">
                {h}
              </th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {/* keyed by position: the left column is not unique (a worked example
            can legitimately repeat a value such as "− 2 days") */}
        {rows.map(([left, right], i) => (
          <tr key={i} className="border-t border-ink-100">
            <td className="whitespace-nowrap py-1 pr-3 font-mono font-medium text-ink-900">{left}</td>
            <td className="py-1 text-ink-600">{right}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Pointer to the full write-up, shown at the end of a help panel. */
export function GuideLink() {
  return (
    <p className="border-t border-ink-100 pt-2 text-xs text-ink-500">
      Full explanation: <span className="font-mono">docs/ESTIMATION-GUIDE.md</span>
    </p>
  );
}
