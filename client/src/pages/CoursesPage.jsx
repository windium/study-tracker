import { useState } from 'react';
import { Link } from 'react-router';
import { deleteCourse } from '../api/courses.js';
import useCourses from '../hooks/useCourses.js';
import CourseForm from '../components/CourseForm.jsx';
import Loading from '../components/Loading.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

const byName = (a, b) => a.name.localeCompare(b.name);

export default function CoursesPage() {
  const { courses, setCourses, loading, error } = useCourses();
  const [actionError, setActionError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  function handleCreated(course) {
    setCourses((prev) => [...prev, course].sort(byName));
  }

  async function handleDelete(course) {
    setBusyId(course.id);
    setActionError(null);
    try {
      await deleteCourse(course.id);
      setCourses((prev) => prev.filter((c) => c.id !== course.id));
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <h2>Courses</h2>
      <CourseForm onCreated={handleCreated} />
      <ErrorMessage error={actionError} onDismiss={() => setActionError(null)} />

      {loading ? (
        <Loading text="Loading courses…" />
      ) : error ? (
        <ErrorMessage error={error} />
      ) : courses.length === 0 ? (
        <p className="empty">No courses yet. Add one above.</p>
      ) : (
        <ul className="course-list">
          {courses.map((course) => (
            <li key={course.id} className="card">
              <Link to={`/courses/${course.id}`}>
                <strong>{course.code}</strong> · {course.name}
              </Link>
              <button
                type="button"
                className="danger"
                disabled={busyId === course.id}
                onClick={() => handleDelete(course)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
