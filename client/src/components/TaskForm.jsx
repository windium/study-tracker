import { useState } from 'react';
import { createTask } from '../api/tasks.js';
import ErrorMessage from './ErrorMessage.jsx';
import { STATUSES, STATUS_LABELS } from '../status.js';

const EMPTY = { title: '', course: '', status: 'todo', dueDate: '' };

// If courseId is given, the task is created for that course and no course picker is shown.
export default function TaskForm({ courses = [], courseId, onCreated }) {
  const [form, setForm] = useState({ ...EMPTY, course: courseId ?? '' });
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
      const payload = { title: form.title, course: courseId ?? form.course, status: form.status };
      if (form.dueDate) payload.dueDate = form.dueDate;
      const task = await createTask(payload);
      setForm((prev) => ({ ...EMPTY, course: prev.course }));
      onCreated?.(task);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <h3>New task</h3>
      <div className="form-row">
        <label>
          Title
          <input name="title" value={form.title} onChange={handleChange} placeholder="What needs doing?" />
        </label>
        {!courseId && (
          <label>
            Course
            <select name="course" value={form.course} onChange={handleChange}>
              <option value="">Choose a course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Status
          <select name="status" value={form.status} onChange={handleChange}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input type="date" name="dueDate" value={form.dueDate} onChange={handleChange} />
        </label>
        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Add task'}
        </button>
      </div>
      <ErrorMessage error={error} onDismiss={() => setError(null)} />
    </form>
  );
}
