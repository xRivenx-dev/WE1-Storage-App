import type { Message } from "amqplib";
import { Logger } from "../Logger";
import { getChannel, startRabbitWorker } from "./mq-rabbit";

const logger = new Logger("RabbitWorker");

type MessageHandler<T = unknown> = (data: T, message: Message) => Promise<void>;

export class RabbitWorker<T = unknown> {
  private running = false;
  private consumerTag: string | null = null;
  private handler: MessageHandler<T>;

  constructor(handler: MessageHandler<T>) {
    this.handler = handler;
  }

  async start(): Promise<void> {
    if (this.running) {
      logger.warn("! RabbitMQ worker already running");
      return;
    }

    this.running = true;
    this.setupShutdownHandlers();

    await startRabbitWorker(async (routingKey, data, raw) => {
      if (!this.consumerTag) this.consumerTag = raw.fields.consumerTag!;

      try {
        await this.handler(data, raw);
        logger.debug(`✅ Message processed [${routingKey}]: ${raw.properties.messageId || "no-id"}`);
      } catch (error) {
        logger.error(`❌ Handler failed for ${routingKey}:`, error);
        throw error;
      }
    });

    logger.info("🚀 RabbitMQ Worker started and subscribed");
  }

  private setupShutdownHandlers(): void {
    const shutdown = async (signal: string) => {
      logger.info(`\n📡 Received ${signal}, shutting down gracefully...`);
      await this.stop();
      process.exit(0);
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  }

  async stop(): Promise<void> {
    if (!this.running) return;
    this.running = false;

    const ch = await getChannel();
    if (ch && this.consumerTag) {
      logger.info("🔄 Unsubscribing from RabbitMQ...");
      await ch.cancel(this.consumerTag);
    }
    logger.info("🛑 RabbitMQ Worker stopped");
  }
}

export function createWorker<T = unknown>(handler: MessageHandler<T>): RabbitWorker<T> {
  return new RabbitWorker(handler);
}
