import amqp, { type Channel, type ChannelModel, type Connection, type Message } from "amqplib";
import { Logger } from "../Logger";
import { env } from "../config/env";

const logger = new Logger("mq-rabbit");

let connection: ChannelModel | null = null;
let channel: Channel | null = null;

export async function getChannel(): Promise<Channel | null> {
  if (channel) return channel;
  if (!env.RABBITMQ_URL || !env.QUEUE_NAME) return null;

  try {
    connection = await amqp.connect(env.RABBITMQ_URL!);

    connection.on("error", (err) => {
      logger.error("RabbitMQ Connection Error", err);
      connection = null;
      channel = null;
    });

    connection.on("close", () => {
      logger.warn("RabbitMQ Connection Closed. Reconnecting on next call...");
      connection = null;
      channel = null;
    });

    channel = await connection.createChannel();
    await channel.assertQueue(env.QUEUE_NAME, { durable: true });
    channel.prefetch(10);

    logger.debug("RabbitMQ Connected and Queue Asserted");
    return channel;
  } catch (error) {
    logger.error("RabbitMQ Connection Error:", error);
    return null;
  }
}

export async function publishTask(routingKey: string, data: any) {
  const ch = await getChannel();
  if (!ch) return;

  const exchange = "app_events";
  await ch.assertExchange(exchange, "topic", { durable: true });

  const buffer = Buffer.from(JSON.stringify(data));
  ch.publish(exchange, routingKey, buffer, { persistent: true });

  logger.debug(`📡 Published to ${routingKey}`);
}

export async function sendMessage(body: unknown, options: { delay?: number } = {}) {
  const ch = await getChannel();
  if (!ch) return null;

  const buffer = Buffer.from(JSON.stringify(body));

  const sent = ch.sendToQueue(env.QUEUE_NAME!, buffer, {
    persistent: true,
    headers: options.delay ? { "x-delay": options.delay } : undefined,
  });

  logger.debug(`📨 Message sent to RabbitMQ: ${sent}`);
  return sent;
}

export async function startRabbitWorker(onMessage: (routingKey: string, content: any, raw: Message) => Promise<void> | void) {
  const ch = await getChannel();
  if (!ch) return;
  const exchange = "app_events";

  await ch.assertExchange(exchange, "topic", { durable: true });
  const q = await ch.assertQueue("main_worker_queue", { durable: true });

  await ch.bindQueue(q.queue, exchange, "notification.*");
  await ch.bindQueue(q.queue, exchange, "system.#");

  logger.debug(`🚀 Worker listening on ${env.QUEUE_NAME}...`);

  ch.consume(q.queue!, async (msg) => {
    if (!msg) return;

    const routingKey = msg.fields.routingKey;
    const data = JSON.parse(msg.content.toString());

    try {
      onMessage(routingKey, data, msg);
      ch.ack(msg);
    } catch (error) {
      logger.error(`Worker Error on key ${routingKey}:`, error);
      ch.nack(msg, false, true);
    }
  });
}

export async function getQueueStats() {
  const ch = await getChannel();
  if (!ch) return null;

  const info = await ch.checkQueue(env.QUEUE_NAME!);
  return {
    approximate: info.messageCount,
    consumers: info.consumerCount,
  };
}

export { type Message };
