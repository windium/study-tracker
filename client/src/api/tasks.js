import { request, toQueryString } from './request.js';

// filters: { status, course, page, limit } -> { items, page, limit, total }
export const listTasks = (filters = {}, options) => request(`/tasks${toQueryString(filters)}`, options);

export const getTask = (id, options) => request(`/tasks/${encodeURIComponent(id)}`, options);

export const createTask = (task) => request('/tasks', { method: 'POST', body: task });

export const updateTask = (id, changes) =>
  request(`/tasks/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes });

export const deleteTask = (id) => request(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
