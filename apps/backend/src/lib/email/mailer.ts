import { sendResendEmail, isResendConfigured } from "./services/resend";
import { publishTask } from "../queue/mq-rabbit";
import * as LowStockTemplate from "./templates/LowStock";
import { Logger } from "../Logger";

const logger = new Logger("email/mailer");

type SendMailProps = {
  to: string | string[];
  subject: string;
  body: {
    text?: string;
    html?: string;
  };
  from?: {
    name: string;
    email: string;
  };
};

type EmailProvider = {
  name: string;
  isConfigured: () => boolean;
  sendEmail: (props: SendMailProps) => Promise<boolean>;
};

const emailProvider: EmailProvider[] = [
  {
    name: "resend",
    isConfigured: isResendConfigured,
    sendEmail: async (props) => {
      const res = await sendResendEmail({
        to: props.to,
        subject: props.subject,
        html: props.body.html!,
        text: props.body.text!,
        from: props.from ? `"${props.from.name}" <${props.from.email}>` : undefined!,
      });

      return res != null;
    },
  },
];

function getActiveProvider(): EmailProvider | undefined {
  return emailProvider.filter((provider) => provider.isConfigured())[0];
}

export const mailer = (() => {
  const provider = getActiveProvider();

  if (!provider) {
    logger.warn("!  Email service not configured. Check EMAIL_* or AWS_SES_* environment variables.");
    return null;
  }

  logger.debug(`📧 Email provider: ${provider.name.toUpperCase()}`);

  async function sendMail(props: SendMailProps): Promise<boolean> {
    const activeProvider = getActiveProvider();

    activeProvider?.sendEmail(props);

    logger.warn("No email provider available");
    return false;
  }

  async function testConnection(): Promise<boolean> {
    const activeProvider = getActiveProvider();

    if (activeProvider?.name === "resend") {
      logger.debug("✅ Resend configured (connection test requires sending an email)");
      return true;
    }

    return false;
  }

  return { sendMail, testConnection, provider };
})();

export async function queueLowStockNotification(userEmail: string, lowStockItems: Array<{ name: string; location: string; amount: number; minimum: number }>) {
  const html = LowStockTemplate.Html({ items: lowStockItems });
  const text = LowStockTemplate.Text({ items: lowStockItems });

  publishTask("notification.email", {
    to: userEmail,
    subject: `Low Stock Alert - ${lowStockItems.length} item(s) need restocking`,
    body: {
      text: text,
      html: html,
    },
  });
}

export async function sendTestEmail(to: string): Promise<boolean> {
  if (!mailer) {
    throw new Error("Email service not configured");
  }

  return mailer.sendMail({
    to,
    subject: "Storage App - Test Email",
    body: {
      text: "This is a test email from Storage App. If you receive this, your email configuration is working correctly!",
      html: "<p>This is a test email from <strong>Storage App</strong>.</p><p>If you receive this, your email configuration is working correctly!</p>",
    },
  });
}
