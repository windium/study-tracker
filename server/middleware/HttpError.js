// An error that already knows its HTTP status. Routes throw it; the error handler formats it.
export default class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    if (details !== undefined) this.details = details;
  }
}
