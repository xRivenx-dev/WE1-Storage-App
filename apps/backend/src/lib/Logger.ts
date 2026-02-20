import pino, { type Logger as PinoInstance } from "pino";
import { type PrettyOptions } from "pino-pretty";
import { env, isDevelopment, isProduction } from "./config/env";

export type LogContext = Record<string, unknown>;

export class Logger {
  private logger: PinoInstance;

  constructor(serviceName: string) {
    this.logger = pino({
      level: env.LOG_LEVEL ?? "info",
      transport:
        isProduction() || isDevelopment()
          ? {
              target: "pino-pretty",
              options: {
                colorize: true,
                translateTime: "HH:MM:ss Z",
                messageFormat: `\x1b[36m${serviceName}\x1b[0m {msg}`,
                ignore: "pid,hostname,service,env",
                singleLine: true,
              } satisfies PrettyOptions,
            }
          : undefined,
      base: {
        service: serviceName,
        env: env.NODE_ENV,
      },
    });
  }

  info(message: string, context?: LogContext) {
    this.logger.info(context || {}, message);
  }

  error(message: string, error?: Error | unknown, context?: LogContext) {
    this.logger.error({ err: error, ...context }, message);
  }

  warn(message: string, context?: LogContext) {
    this.logger.warn(context || {}, message);
  }

  debug(message: string, context?: LogContext) {
    this.logger.debug(context || {}, message);
  }

  child(context: LogContext) {
    return this.logger.child(context);
  }
}
