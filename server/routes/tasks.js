import { Router } from 'express';
import mongoose from 'mongoose';
import Course from '../models/Course.js';
import Task, { TASK_STATUSES } from '../models/Task.js';
import HttpError from '../middleware/HttpError.js';
import pick from '../utils/pick.js';

// Mounted at /api/tasks in app.js, so every path here is relative to it.
const router = Router();

const CREATE_FIELDS = ['title', 'course', 'status', 'dueDate'];
const UPDATE_FIELDS = ['title', 'status', 'dueDate'];

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

// Only these fields of the course are embedded in a task
const COURSE_FIELDS = 'name code';

function parsePositiveInt(value, name, fallback, max) {
  if (value === undefined) return fallback;
  const valid = typeof value === 'string' && /^\d+$/.test(value);
  const number = valid ? Number(value) : NaN;
  if (!valid || number < 1 || (max !== undefined && number > max)) {
    const range = max !== undefined ? `between 1 and ${max}` : 'of at least 1';
    throw new HttpError(400, `Invalid ${name}`, [
      { field: name, message: `${name} must be a whole number ${range}` },
    ]);
  }
  return number;
}

function buildFilter(query) {
  const filter = {};

  if (query.status !== undefined) {
    if (typeof query.status !== 'string' || !TASK_STATUSES.includes(query.status)) {
      throw new HttpError(400, 'Invalid status', [
        { field: 'status', message: `status must be one of: ${TASK_STATUSES.join(', ')}` },
      ]);
    }
    filter.status = query.status;
  }

  if (query.course !== undefined) {
    if (typeof query.course !== 'string' || !mongoose.isObjectIdOrHexString(query.course)) {
      throw new HttpError(400, 'Invalid id', [{ field: 'course', message: 'Malformed course id' }]);
    }
    filter.course = query.course;
  }

  return filter;
}

async function findTaskOr404(id) {
  const task = await Task.findById(id).populate('course', COURSE_FIELDS); // malformed id -> 400
  if (!task) throw new HttpError(404, 'Task not found');
  return task;
}

// GET /api/tasks?status=&course=&page=&limit=
router.get('/', async (req, res) => {
  const filter = buildFilter(req.query);
  const page = parsePositiveInt(req.query.page, 'page', DEFAULT_PAGE);
  const limit = parsePositiveInt(req.query.limit, 'limit', DEFAULT_LIMIT, MAX_LIMIT);

  const [items, total] = await Promise.all([
    Task.find(filter)
      .sort({ createdAt: -1, _id: -1 }) // newest first; _id breaks ties
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('course', COURSE_FIELDS),
    Task.countDocuments(filter),
  ]);

  res.json({ items, page, limit, total });
});

// GET /api/tasks/:id
router.get('/:id', async (req, res) => {
  const task = await findTaskOr404(req.params.id);
  res.json(task);
});

// POST /api/tasks
router.post('/', async (req, res) => {
  const task = new Task(pick(req.body, CREATE_FIELDS));

  // Schema rules first (missing title, bad status, malformed course id ...) -> 400
  await task.validate();

  // Then the course must really exist -> 404
  if (!(await Course.exists({ _id: task.course }))) {
    throw new HttpError(404, 'Course not found: a task can only be created for an existing course');
  }

  await task.save();

  // If the course was deleted between the check and the save, do not leave an orphan task behind
  if (!(await Course.exists({ _id: task.course }))) {
    await task.deleteOne();
    throw new HttpError(404, 'Course not found: a task can only be created for an existing course');
  }

  await task.populate('course', COURSE_FIELDS);
  res.status(201).location(`/api/tasks/${task.id}`).json(task);
});

// PATCH /api/tasks/:id  (title, status and/or dueDate)
router.patch('/:id', async (req, res) => {
  const task = await Task.findByIdAndUpdate(req.params.id, pick(req.body, UPDATE_FIELDS), {
    returnDocument: 'after',
    runValidators: true,
  }).populate('course', COURSE_FIELDS);
  if (!task) throw new HttpError(404, 'Task not found');
  res.json(task);
});

// DELETE /api/tasks/:id
router.delete('/:id', async (req, res) => {
  const task = await Task.findByIdAndDelete(req.params.id);
  if (!task) throw new HttpError(404, 'Task not found');
  res.status(204).end();
});

export default router;
