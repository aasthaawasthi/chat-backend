export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code: string = 'ERROR',
  ) {
    super(message);
    this.name = 'AppError';
  }

  static badRequest(message: string) {
    return new AppError(400, message, 'BAD_REQUEST');
  }
  static forbidden(message = 'You are not a member of this chat') {
    return new AppError(403, message, 'FORBIDDEN');
  }
  static notFound(message: string) {
    return new AppError(404, message, 'NOT_FOUND');
  }
  static notImplemented(message = 'Not implemented yet') {
    return new AppError(501, message, 'NOT_IMPLEMENTED');
  }
}
