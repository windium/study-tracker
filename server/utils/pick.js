import HttpError from '../middleware/HttpError.js';

// Copies only the allowed fields from a request body.
// Everything else (id, createdAt, updatedAt, unknown fields) is ignored.
export default function pick(body, fields) {
  if (body === undefined) return {};
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object');
  }
  return Object.fromEntries(
    fields.filter((field) => Object.hasOwn(body, field)).map((field) => [field, body[field]]),
  );
}
