interface DatabaseError {
  code?: string;
  message?: string;
}

export function isDatabaseError(error: unknown): error is DatabaseError {
  return error instanceof Error && "code" in error;
}

export function isUniqueConstraintError(error: unknown): boolean {
  if (!isDatabaseError(error)) return false;
  return error.code === "23505";
}
