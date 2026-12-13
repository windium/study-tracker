import express from 'express';
import coursesRouter from './routes/courses.js';
import tasksRouter from './routes/tasks.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';

// Builds and exports the Express app. It does not connect to the database and does not listen:
// that is server.js's job, so the app can be imported on its own (tests, seeding, tools).
const app = express();

app.disable('x-powered-by');
// nginx sits in front of the API and sets X-Forwarded-* headers
app.set('trust proxy', 1);

app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/courses', coursesRouter);
app.use('/api/tasks', tasksRouter);

// Anything not answered above
app.use(notFound);

// Registered last so it receives the errors of everything above
app.use(errorHandler);

export default app;
