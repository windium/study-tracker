import mongoose from 'mongoose';
import HttpError from './HttpError.js';

const GENERIC_MESSAGE = 'Something went wrong on our side. Please try again later.';

// Turns any error into { status, message, details? }.
function describe(err) {
  if (err instanceof HttpError) {
    return { status: err.status, message: err.message, details: err.details };
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e instanceof mongoose.Error.CastError ? `Invalid value for ${e.path}` : e.message,
    }));
    return { status: 400, message: 'Validation failed', details };
  }

  if (err instanceof mongoose.Error.CastError) {
    if (err.kind === 'ObjectId') {
      return { status: 400, message: 'Invalid id', details: [{ field: err.path, message: 'Malformed id' }] };
    }
    return {
      status: 400,
      message: 'Validation failed',
      details: [{ field: err.path, message: `Invalid value for ${err.path}` }],
    };
  }

  // Unique index violation from MongoDB (e.g. two courses with the same code)
  if (err && err.code === 11000) {
    const fields = Object.keys(err.keyValue ?? err.keyPattern ?? {});
    const details = fields.map((field) => ({ field, message: `${field} already exists` }));
    return { status: 409, message: 'Duplicate value', details };
  }

  // express.json() could not parse the request body
  if (err && err.type === 'entity.parse.failed') {
    return { status: 400, message: 'Invalid JSON' };
  }

  // Other client errors raised by express.json() (e.g. body too large); their messages are safe
  if (err && err.expose === true && Number.isInteger(err.status) && err.status >= 400 && err.status < 500) {
    return { status: err.status, message: err.message };
  }

  return { status: 500, message: GENERIC_MESSAGE };
}

// The one error-handling middleware. It has four parameters and is registered last in app.js.
export default function errorHandler(err, req, res, next) {
  // A response already started: let Express close the connection
  if (res.headersSent) {
    return next(err);
  }

  const { status, message, details } = describe(err);

  if (status >= 500) {
    // The full error stays on the server; the client only gets the generic message
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
  }

  const body = { error: { status, message } };
  if (details && details.length > 0) body.error.details = details;

  res.status(status).json(body);
}
