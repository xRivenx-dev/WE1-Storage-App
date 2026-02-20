export function isErrorOfType<T extends new (...args: any[]) => Error>(error: unknown, errorClass: T): error is InstanceType<T> {
  return error instanceof errorClass;
}
