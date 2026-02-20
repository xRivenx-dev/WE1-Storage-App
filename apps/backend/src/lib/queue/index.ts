import { mailer } from "../email/mailer";
import { Logger } from "../Logger";
import { createWorker } from "./worker";

const logger = new Logger("QueueManager");

const globalHandler = async (data: any, message: any) => {
  const routingKey = message.fields.routingKey;

  switch (routingKey) {
    case "notification.email":
      await handleEmail(data);
      break;
    default:
      logger.warn(`Unknown message type: ${routingKey}`);
  }
};

export async function startWorker() {
  const worker = createWorker(globalHandler);
  await worker.start();
}

async function handleEmail(data: any) {
  logger.debug(`Sending email to ${data.to}...`);
  mailer?.sendMail(data);
}
