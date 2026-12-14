import useCourses from '../hooks/useCourses.js';
import useTasks from '../hooks/useTasks.js';
import usePageParams from '../hooks/usePageParam.js';
import TaskForm from '../components/TaskForm.jsx';
import TaskList from '../components/TaskList.jsx';
import Pagination from '../components/Pagination.jsx';
import Loading from '../components/Loading.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import { STATUSES, STATUS_LABELS } from '../status.js';

const PAGE_SIZE = 5;

export default function TasksPage() {
  const { searchParams, page, updateParams } = usePageParams();
  const status = searchParams.get('status') ?? '';
  const course = searchParams.get('course') ?? '';

  const { courses, error: coursesError } = useCourses();
  const tasks = useTasks({ status: status || undefined, course: course || undefined, page, limit: PAGE_SIZE });

  function handleCreated() {
    if (page !== 1) updateParams({ page: 1 });
    else tasks.reload();
  }

  async function handleDelete(task) {
    const deleted = await tasks.remove(task);
    // The last task of a page is gone: go back one page, otherwise refill this page
    if (deleted && tasks.items.length === 1 && page > 1) updateParams({ page: page - 1 });
    else if (deleted) tasks.reload();
  }

  return (
    <section>
      <h2>Tasks</h2>

      <ErrorMessage error={coursesError} />
      <TaskForm courses={courses} onCreated={handleCreated} />

      <div className="filters card">
        <label>
          Status
          <select value={status} onChange={(e) => updateParams({ status: e.target.value, page: 1 })}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Course
          <select value={course} onChange={(e) => updateParams({ course: e.target.value, page: 1 })}>
            <option value="">All courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
        </label>
        {(status || course) && (
          <button type="button" className="link-button" onClick={() => updateParams({ status: '', course: '', page: 1 })}>
            Clear filters
          </button>
        )}
      </div>

      <ErrorMessage error={tasks.actionError} onDismiss={tasks.clearActionError} />

      {tasks.loading ? (
        <Loading text="Loading tasks…" />
      ) : tasks.error ? (
        <ErrorMessage error={tasks.error} />
      ) : (
        <>
          <TaskList
            tasks={tasks.items}
            busyId={tasks.busyId}
            onStatusChange={tasks.changeStatus}
            onDelete={handleDelete}
          />
          <Pagination
            page={page}
            limit={PAGE_SIZE}
            total={tasks.total}
            onPageChange={(next) => updateParams({ page: next })}
          />
        </>
      )}
    </section>
  );
}
