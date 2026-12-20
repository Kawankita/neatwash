export class AppError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, options?: { code?: string; status?: number }) {
    super(message);
    this.name = "AppError";
    this.code = options?.code ?? "internal_error";
    this.status = options?.status ?? 500;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function errorMessage(error: unknown, fallback = "Terjadi kesalahan. Silakan coba lagi."): string {
  if (isAppError(error)) return error.message;
  // Unexpected errors may contain SQL, filesystem paths or provider details;
  // log them server-side only and never echo them to the client.
  console.error("[api] unexpected error", error);
  return fallback;
}
