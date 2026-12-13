import HttpError from './HttpError.js';

// Registered after all routers: every URL nothing else answered becomes a JSON 404.
export default function notFound(req, res, next) {
  const path = req.originalUrl.split('?')[0];
  next(new HttpError(404, `Cannot ${req.method} ${path}`));
}
