export function isErrorOfType<T extends new (...args: unknown[]) => Error>(error: unknown, errorType: T): error is InstanceType<T> {
  return error instanceof errorType;
}
