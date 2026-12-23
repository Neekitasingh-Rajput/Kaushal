// A modal form built from a field list, so simple create/edit screens stay short.
import { useState } from 'react';
import { Modal } from './ui';
import { useToast } from '../context/contexts';

/**
 * fields: { name, label, type?, options?: [value, text][], required?, hint? }
 * type: text (default), email, password, date, number, textarea, select, multiselect, checkbox
 */
export default function FormModal({ title, fields, initial = {}, submitLabel = 'Save', success = 'Saved', onSubmit, onClose }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? (f.type === 'multiselect' ? [] : f.type === 'checkbox' ? false : '')])));
  const [busy, setBusy] = useState(false);
  const { run } = useToast();
  const set = (name, value) => setValues((v) => ({ ...v, [name]: value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const worked = await run(() => onSubmit(values), success);
    setBusy(false);
    if (worked) onClose();
  };

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="dialog-body">
          {fields.map((f) => {
            const common = { id: f.name, required: f.required, value: values[f.name], onChange: (e) => set(f.name, e.target.value) };
            if (f.type === 'checkbox') {
              return (
                <label key={f.name} className="form-check">
                  <input type="checkbox" className="form-check-input" checked={values[f.name]} onChange={(e) => set(f.name, e.target.checked)} /> {f.label}
                </label>
              );
            }
            return (
              <div key={f.name}>
                <label htmlFor={f.name} className="form-label">{f.label}</label>
                {f.type === 'select' && (
                  <select {...common} className="form-select">
                    <option value="">Select</option>
                    {f.options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select>
                )}
                {f.type === 'multiselect' && (
                  <div className="checklist">
                    {f.options.map(([v, t]) => (
                      <label key={v} className="form-check">
                        <input type="checkbox" className="form-check-input" checked={values[f.name].includes(v)}
                          onChange={(e) => set(f.name, e.target.checked ? [...values[f.name], v] : values[f.name].filter((x) => x !== v))} /> {t}
                      </label>
                    ))}
                  </div>
                )}
                {f.type === 'textarea' && <textarea {...common} className="form-control" rows="3" />}
                {!['select', 'multiselect', 'textarea'].includes(f.type) && <input {...common} type={f.type || 'text'} className="form-control" />}
                {f.hint && <div className="form-text">{f.hint}</div>}
              </div>
            );
          })}
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving' : submitLabel}</button>
        </div>
      </form>
    </Modal>
  );
}
