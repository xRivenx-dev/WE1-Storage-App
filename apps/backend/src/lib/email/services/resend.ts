import { Resend, type CreateEmailOptions } from "resend";
import { Logger } from "../../Logger";
import { resendConfig } from "../../config/env";

const logger = new Logger("Resend");

function createResendClient(): Resend | null {
  if (!resendConfig.isConfigured()) {
    logger.warn("!  Resend not configured. Check RESEND_API_KEY variable.");
    return null;
  }

  return new Resend(resendConfig.apiKey);
}

const resendClient = createResendClient();

type SendEmailParams = {
  to: string | string[];
  from?: string;
  subject: string;
  text: string;
} & Partial<CreateEmailOptions>;

export async function sendResendEmail(params: SendEmailParams) {
  if (!resendClient) {
    logger.warn("Client not available");
    return null;
  }

  const toAddresses = Array.isArray(params.to) ? params.to : [params.to];
  const fromAddress = params.from || resendConfig.fromEmail;

  const { data, error } = await resendClient.emails.send({
    ...params,
    from: fromAddress,
    to: toAddresses,
  });

  if (data) {
    logger.info(`Email sent`, { data });
  }

  if (error) {
    logger.info("Email not sent", error);
  }
}

export async function testResendConnection(): Promise<boolean> {
  if (!resendClient) return false;

  try {
    const { data, error } = await resendClient.emails.send({
      from: resendConfig.fromEmail,
      to: [resendConfig.fromEmail],
      subject: "Resend Connection Test",
      text: "This is a test email from Storage App.",
    });

    console.log({ data, error });

    console.log("✅ Resend connection verified");
    return true;
  } catch (error) {
    console.error("❌ Resend connection failed:", error);
    return false;
  }
}

export function isResendConfigured(): boolean {
  return resendClient !== null;
}

export { resendClient };
