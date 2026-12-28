export class HttpError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
  }
}

export function httpError(message: string, statusCode = 400): HttpError {
  return new HttpError(message, statusCode);
}
