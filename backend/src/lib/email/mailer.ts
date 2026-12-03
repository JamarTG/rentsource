import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../../config/env.js';
import { logger } from '../logger.js';
import { LOGO_CID } from './layout.js';
import { emailLogoPng } from './logo.js';

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Replies go here instead of to our no-reply sender address. */
  replyTo?: string | null;
}

export interface Mailer {
  send(email: OutgoingEmail): Promise<void>;
}

/** Development only: prints emails to the log instead of sending them. */
class ConsoleMailer implements Mailer {
  async send(email: OutgoingEmail) {
    logger.info(
      `\n----- EMAIL to ${email.to}${email.replyTo ? ` (reply-to ${email.replyTo})` : ''} -----\nSubject: ${email.subject}\n\n${email.text}\n-----`,
    );
  }
}

class SmtpMailer implements Mailer {
  private transporter: Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }

  async send(email: OutgoingEmail) {
    const { replyTo, ...rest } = email;
    await this.transporter.sendMail({
      from: env.EMAIL_FROM,
      ...rest,
      replyTo: replyTo ?? undefined,
      // Every email shows the logo from this inline attachment (see layout.ts).
      attachments: [{ filename: 'jarentsource.png', content: await emailLogoPng(), cid: LOGO_CID }],
    });
  }
}

let mailer: Mailer = env.EMAIL_TRANSPORT === 'smtp' ? new SmtpMailer() : new ConsoleMailer();

export function getMailer(): Mailer {
  return mailer;
}

/** Lets tests capture outgoing emails. */
export function setMailer(replacement: Mailer) {
  mailer = replacement;
}
