import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { deleteCourse, getCourse } from '../api/courses.js';
import useTasks from '../hooks/useTasks.js';
import usePageParams from '../hooks/usePageParam.js';
import TaskForm from '../components/TaskForm.jsx';
import TaskList from '../components/TaskList.jsx';
import Pagination from '../components/Pagination.jsx';
import Loading from '../components/Loading.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

const PAGE_SIZE = 10;

export default function CoursePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { page, updateParams } = usePageParams();

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const tasks = useTasks({ course: id, page, limit: PAGE_SIZE });

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    getCourse(id, { signal: controller.signal })
      .then((data) => setCourse(data))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  async function handleDeleteCourse() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteCourse(id);
      navigate('/courses');
    } catch (err) {
      // 409 when the course still has tasks: the server's message is shown as is
      setDeleteError(err);
      setDeleting(false);
    }
  }

  async function handleDeleteTask(task) {
    const deleted = await tasks.remove(task);
    if (deleted && tasks.items.length === 1 && page > 1) updateParams({ page: page - 1 });
    else if (deleted) tasks.reload();
  }

  function handleCreated() {
    if (page !== 1) updateParams({ page: 1 });
    else tasks.reload();
  }

  if (loading) return <Loading text="Loading course…" />;
  if (error) {
    return (
      <section>
        <ErrorMessage error={error} />
        <Link to="/courses">← Back to courses</Link>
      </section>
    );
  }

  return (
    <section>
      <Link to="/courses">← All courses</Link>
      <div className="course-header">
        <div>
          <h2>{course.name}</h2>
          <p className="muted">Code: {course.code}</p>
        </div>
        <button type="button" className="danger" disabled={deleting} onClick={handleDeleteCourse}>
          {deleting ? 'Deleting…' : 'Delete course'}
        </button>
      </div>
      <ErrorMessage error={deleteError} onDismiss={() => setDeleteError(null)} />

      <TaskForm courseId={id} onCreated={handleCreated} />

      <h3>Tasks of this course</h3>
      <ErrorMessage error={tasks.actionError} onDismiss={tasks.clearActionError} />
      {tasks.loading ? (
        <Loading text="Loading tasks…" />
      ) : tasks.error ? (
        <ErrorMessage error={tasks.error} />
      ) : (
        <>
          <TaskList
            tasks={tasks.items}
            showCourse={false}
            busyId={tasks.busyId}
            onStatusChange={tasks.changeStatus}
            onDelete={handleDeleteTask}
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
