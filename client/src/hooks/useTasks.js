import { useCallback, useEffect, useState } from 'react';
import { deleteTask, listTasks, updateTask } from '../api/tasks.js';

// Loads one page of tasks for the given filters and offers the actions on a task.
// Every state change creates new arrays/objects (map / filter / spread), never mutates.
export default function useTasks({ status, course, page, limit }) {
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    listTasks({ status, course, page, limit }, { signal: controller.signal })
      .then((result) => setData({ items: result.items, total: result.total }))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [status, course, page, limit, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  async function changeStatus(task, newStatus) {
    setBusyId(task.id);
    setActionError(null);
    try {
      const updated = await updateTask(task.id, { status: newStatus });
      if (status && updated.status !== status) {
        // It no longer matches the status filter: drop it from this view
        setData((prev) => ({
          items: prev.items.filter((t) => t.id !== updated.id),
          total: prev.total - 1,
        }));
      } else {
        setData((prev) => ({
          ...prev,
          items: prev.items.map((t) => (t.id === updated.id ? updated : t)),
        }));
      }
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  }

  async function remove(task) {
    setBusyId(task.id);
    setActionError(null);
    try {
      await deleteTask(task.id);
      setData((prev) => ({
        items: prev.items.filter((t) => t.id !== task.id),
        total: prev.total - 1,
      }));
      return true;
    } catch (err) {
      setActionError(err);
      return false;
    } finally {
      setBusyId(null);
    }
  }

  return {
    items: data.items,
    total: data.total,
    loading,
    error,
    actionError,
    clearActionError: () => setActionError(null),
    busyId,
    reload,
    changeStatus,
    remove,
  };
}
