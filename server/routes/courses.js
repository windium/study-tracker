import { Router } from 'express';
import Course from '../models/Course.js';
import Task from '../models/Task.js';
import HttpError from '../middleware/HttpError.js';
import pick from '../utils/pick.js';

// Mounted at /api/courses in app.js, so every path here is relative to it.
const router = Router();

const EDITABLE_FIELDS = ['name', 'code'];

async function findCourseOr404(id) {
  const course = await Course.findById(id); // a malformed id throws a CastError -> 400
  if (!course) throw new HttpError(404, 'Course not found');
  return course;
}

// GET /api/courses
router.get('/', async (req, res) => {
  const courses = await Course.find().sort({ name: 1 });
  res.json(courses);
});

// GET /api/courses/:id
router.get('/:id', async (req, res) => {
  const course = await findCourseOr404(req.params.id);
  res.json(course);
});

// POST /api/courses
router.post('/', async (req, res) => {
  const course = await Course.create(pick(req.body, EDITABLE_FIELDS));
  res.status(201).location(`/api/courses/${course.id}`).json(course);
});

// PATCH /api/courses/:id
router.patch('/:id', async (req, res) => {
  const course = await Course.findByIdAndUpdate(req.params.id, pick(req.body, EDITABLE_FIELDS), {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!course) throw new HttpError(404, 'Course not found');
  res.json(course);
});

// DELETE /api/courses/:id
router.delete('/:id', async (req, res) => {
  const course = await findCourseOr404(req.params.id);

  const taskCount = await Task.countDocuments({ course: course._id });
  if (taskCount > 0) {
    throw new HttpError(
      409,
      `Cannot delete course ${course.code}: it still has ${taskCount} task(s). Delete them first.`,
    );
  }

  await course.deleteOne();
  res.status(204).end();
});

export default router;
