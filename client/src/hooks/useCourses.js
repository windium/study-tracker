import { useEffect, useState } from 'react';
import { listCourses } from '../api/courses.js';

export default function useCourses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    listCourses({ signal: controller.signal })
      .then((data) => setCourses(data))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return { courses, setCourses, loading, error };
}
