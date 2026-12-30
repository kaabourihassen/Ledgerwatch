import type { ErrorRequestHandler, RequestHandler } from 'express';

export class MetaError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: number = 100,
    readonly type: string = 'OAuthException',
  ) {
    super(message);
    this.name = 'MetaError';
  }
}

export const notFoundHandler: RequestHandler = (req) => {
  throw new MetaError(`Unknown path components: ${req.path}`, 404);
};

/** The single error middleware: every error leaves in the Meta error shape. */
// Express identifies error middleware by its 4-argument arity, so `_next` must stay declared.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof MetaError) {
    res.status(err.status).json({ error: { message: err.message, type: err.type, code: err.code } });
    return;
  }
  res
    .status(500)
    .json({ error: { message: 'An unexpected error occurred.', type: 'Exception', code: 2 } });
};
