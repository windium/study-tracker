import { request } from './request.js';

export const listCourses = (options) => request('/courses', options);

export const getCourse = (id, options) => request(`/courses/${encodeURIComponent(id)}`, options);

export const createCourse = (course) => request('/courses', { method: 'POST', body: course });

export const updateCourse = (id, changes) =>
  request(`/courses/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes });

export const deleteCourse = (id) => request(`/courses/${encodeURIComponent(id)}`, { method: 'DELETE' });
