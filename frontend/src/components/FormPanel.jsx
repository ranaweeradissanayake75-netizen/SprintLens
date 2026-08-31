/**
 * FormPanel.jsx
 * -------------
 * The inline form used by the Projects, Sprints, Tasks and Team screens for
 * both adding and editing a record. The page owns the open/closed state and
 * the field values, so the same panel serves "New Sprint" and "Edit Sprint" —
 * only the title, the button label and what `onSubmit` does are different.
 *
 *   <FormPanel open={open} title={editingId ? 'Edit Sprint' : 'New Sprint'}
 *              submitLabel={editingId ? 'Save Changes' : 'Create Sprint'}
 *              onSubmit={save} onCancel={() => setOpen(false)}>
 *     …fields…
 *   </FormPanel>
 */
import { useState, useEffect } from 'react';
import HelpPopover from './HelpPopover';

export default function FormPanel({ open, title, submitLabel = 'Save', onSubmit, onCancel, children }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // A stale error from a previous attempt should not greet the next one.
  useEffect(() => {
    if (!open) setError('');
  }, [open]);

  if (!open) return null;

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSubmit();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">{title}</h2>
      </div>
      <form onSubmit={submit} className="card-body">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>

        {error && (
          <p className="mt-4 rounded-md border border-risk-high/25 bg-risk-high/5 px-3 py-2 text-sm text-risk-high">
            {error}
          </p>
        )}

        <div className="mt-5 flex gap-3">
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : submitLabel}
          </button>
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}

/**
 * A labelled field that spans one or both grid columns.
 *
 * `hint` is a one-line note always visible under the input. `help` is the
 * longer guidance — how to actually decide what to type — hidden behind a "?"
 * next to the label so the form stays readable.
 */
export function Field({ label, htmlFor, wide = false, children, hint, help }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <div className="mb-1.5 flex items-center gap-2">
        <label className="label mb-0" htmlFor={htmlFor}>
          {label}
        </label>
        {help && (
          <HelpPopover title={label} ariaLabel={`How to decide ${label}`}>
            {help}
          </HelpPopover>
        )}
      </div>
      {children}
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </div>
  );
}

/**
 * MySQL DATE columns arrive as "YYYY-MM-DD" strings, which is exactly what an
 * <input type="date"> wants — but guard against nulls and full timestamps.
 */
export function toDateInput(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}
