import { Link } from 'react-router';
import { STATUSES, STATUS_LABELS } from '../status.js';

function formatDate(value) {
  // Due dates are stored as midnight UTC, so show them in UTC to avoid an off-by-one day
  return value ? new Date(value).toLocaleDateString(undefined, { timeZone: 'UTC' }) : '—';
}

export default function TaskList({ tasks, onStatusChange, onDelete, showCourse = true, busyId }) {
  if (tasks.length === 0) {
    return <p className="empty">No tasks here yet.</p>;
  }

  return (
    <table className="task-table">
      <thead>
        <tr>
          <th>Title</th>
          {showCourse && <th>Course</th>}
          <th>Status</th>
          <th>Due</th>
          <th aria-label="Actions" />
        </tr>
      </thead>
      <tbody>
        {tasks.map((task) => (
          <tr key={task.id} className={`status-${task.status}`}>
            <td>{task.title}</td>
            {showCourse && (
              <td>{task.course ? <Link to={`/courses/${task.course.id}`}>{task.course.code}</Link> : '—'}</td>
            )}
            <td>
              <select
                value={task.status}
                disabled={busyId === task.id}
                onChange={(e) => onStatusChange(task, e.target.value)}
                aria-label={`Status of ${task.title}`}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </td>
            <td>{formatDate(task.dueDate)}</td>
            <td>
              <button
                type="button"
                className="danger"
                disabled={busyId === task.id}
                onClick={() => onDelete(task)}
              >
                Delete
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
