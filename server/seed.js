// Inserts a few courses and tasks. Safe to run again and again: it upserts by a natural key
// (course code, and course + title for tasks), so a second run creates no duplicates.
//
//   docker compose exec api node seed.js      (inside the Compose stack)
//   npm run seed                              (development, reads server/.env)
import config from './config.js';
import { connectWithRetry, disconnect } from './db.js';
import Course from './models/Course.js';
import Task from './models/Task.js';

const COURSES = [
  { code: 'WEB309', name: 'Web Programming' },
  { code: 'DB201', name: 'Database Systems' },
  { code: 'ALG210', name: 'Algorithms' },
];

const TASKS = [
  { course: 'WEB309', title: 'Read the Express 5 routing guide', status: 'done' },
  { course: 'WEB309', title: 'Write the nginx reverse proxy config', status: 'doing' },
  { course: 'WEB309', title: 'Prepare the Docker Compose demo', status: 'todo', dueDate: '2026-12-17' },
  { course: 'DB201', title: 'Revise MongoDB indexes', status: 'doing' },
  { course: 'DB201', title: 'Practice aggregation pipelines', status: 'todo' },
  { course: 'ALG210', title: 'Solve the dynamic programming sheet', status: 'todo', dueDate: '2026-12-20' },
  { course: 'ALG210', title: 'Review graph traversal notes', status: 'done' },
];

async function seed() {
  await connectWithRetry(config.mongodbUri, { retries: 3, delayMs: 2000 });
  await Promise.all([Course.init(), Task.init()]);

  const idsByCode = {};
  let createdCourses = 0;
  for (const { code, name } of COURSES) {
    const result = await Course.updateOne({ code }, { $setOnInsert: { code, name } }, { upsert: true });
    createdCourses += result.upsertedCount;
    const course = await Course.findOne({ code });
    idsByCode[code] = course._id;
  }

  let createdTasks = 0;
  for (const { course, title, status, dueDate } of TASKS) {
    const courseId = idsByCode[course];
    const result = await Task.updateOne(
      { course: courseId, title },
      { $setOnInsert: { course: courseId, title, status, ...(dueDate && { dueDate: new Date(dueDate) }) } },
      { upsert: true, runValidators: true },
    );
    createdTasks += result.upsertedCount;
  }

  console.log(
    `Seed finished: ${createdCourses} new course(s), ${createdTasks} new task(s) ` +
      `(${COURSES.length - createdCourses} course(s) and ${TASKS.length - createdTasks} task(s) already existed).`,
  );
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => disconnect());
