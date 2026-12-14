import { useState } from 'react';
import { createCourse } from '../api/courses.js';
import ErrorMessage from './ErrorMessage.jsx';

const EMPTY = { name: '', code: '' };

export default function CourseForm({ onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const course = await createCourse(form);
      setForm(EMPTY);
      onCreated?.(course);
    } catch (err) {
      // e.g. 409 "Duplicate value" when the code is already used
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <h3>New course</h3>
      <div className="form-row">
        <label>
          Name
          <input name="name" value={form.name} onChange={handleChange} placeholder="Web Programming" />
        </label>
        <label>
          Code
          <input name="code" value={form.code} onChange={handleChange} placeholder="WEB309" />
        </label>
        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Add course'}
        </button>
      </div>
      <ErrorMessage error={error} onDismiss={() => setError(null)} />
    </form>
  );
}
