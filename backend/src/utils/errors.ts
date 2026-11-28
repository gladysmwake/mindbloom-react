export interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

/**
 * Extracts message, HTTP statusCode, and machine code safely from an unknown thrown value.
 */
export function getErrorDetails(
  err: unknown,
  fallbackMessage = 'An unexpected error occurred.'
): { message: string; statusCode?: number; code?: string } {
  if (err instanceof Error) {
    const appErr = err as AppError;
    return {
      message: appErr.message || fallbackMessage,
      statusCode: appErr.statusCode,
      code: appErr.code,
    };
  }
  if (typeof err === 'object' && err !== null) {
    const obj = err as { message?: unknown; statusCode?: unknown; code?: unknown };
    return {
      message: typeof obj.message === 'string' && obj.message ? obj.message : fallbackMessage,
      statusCode: typeof obj.statusCode === 'number' ? obj.statusCode : undefined,
      code: typeof obj.code === 'string' ? obj.code : undefined,
    };
  }
  return { message: fallbackMessage };
}
