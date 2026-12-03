import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { EmailLogModel, MailSettingsModel } from './models.ts';

export const DEFAULT_OWNER_EMAIL = 'gbtournature@gmail.com';

const PERSISTED_MAIL_FILE = path.resolve(process.cwd(), '.data', 'mail-settings.json');

export interface PersistedMailSettings {
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  fromName: string;
  notificationEmail: string;
  autoNotifyBookings: boolean;
  autoNotifyEnquiries: boolean;
  autoReplyCustomers: boolean;
}

export function normalizeSmtpPass(raw: string, smtpHost = 'smtp.gmail.com'): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (smtpHost.toLowerCase().includes('gmail')) {
    return trimmed.replace(/\s+/g, '');
  }
  return trimmed;
}

export function loadPersistedMailSettings(): Partial<PersistedMailSettings> | null {
  try {
    if (!fs.existsSync(PERSISTED_MAIL_FILE)) return null;
    const raw = fs.readFileSync(PERSISTED_MAIL_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedMailSettings>;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function savePersistedMailSettings(settings: PersistedMailSettings): void {
  try {
    const dir = path.dirname(PERSISTED_MAIL_FILE);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(PERSISTED_MAIL_FILE, JSON.stringify(settings, null, 2), {
      encoding: 'utf-8',
      mode: 0o600,
    });
  } catch (err) {
    console.warn('Unable to persist mail settings to disk:', err);
  }
}

export interface ResolvedMailConfig {
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  fromName: string;
  notificationEmail: string;
  autoNotifyBookings: boolean;
  autoNotifyEnquiries: boolean;
  autoReplyCustomers: boolean;
  configured: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const TYPO_EMAILS = new Set([
  'dawooeductionalnetwork@gmail.com',
  'gbtoutnature@gmail.com',
  'gbtournaturek@gmail.com',
]);

function normalizeOwnerEmail(candidate: string | undefined, fallback: string): string {
  const trimmed = (candidate || '').trim();
  if (!trimmed || TYPO_EMAILS.has(trimmed.toLowerCase())) {
    return fallback;
  }
  return trimmed;
}

export async function getResolvedMailConfig(): Promise<ResolvedMailConfig> {
  const doc = await MailSettingsModel.findOne({ key: 'default' }).lean();
  const persisted = loadPersistedMailSettings();

  const smtpHost =
    doc?.smtpHost?.trim() ||
    persisted?.smtpHost?.trim() ||
    process.env.SMTP_HOST?.trim() ||
    'smtp.gmail.com';
  const smtpPort =
    doc?.smtpPort ||
    persisted?.smtpPort ||
    Number(process.env.SMTP_PORT) ||
    465;
  const smtpSecure =
    typeof doc?.smtpSecure === 'boolean'
      ? doc.smtpSecure
      : typeof persisted?.smtpSecure === 'boolean'
        ? persisted.smtpSecure
        : process.env.SMTP_SECURE !== 'false';
  const smtpUser = normalizeOwnerEmail(
    doc?.smtpUser?.trim() || persisted?.smtpUser?.trim() || process.env.SMTP_USER?.trim(),
    DEFAULT_OWNER_EMAIL,
  );
  const smtpPass = normalizeSmtpPass(
    doc?.smtpPass || persisted?.smtpPass || process.env.SMTP_PASS || '',
    smtpHost,
  );
  const fromName =
    doc?.fromName?.trim() ||
    persisted?.fromName?.trim() ||
    'TourNaure Travel';
  const notificationEmail = normalizeOwnerEmail(
    doc?.notificationEmail?.trim() ||
      persisted?.notificationEmail?.trim() ||
      process.env.ADMIN_NOTIFICATION_EMAIL?.trim(),
    smtpUser || DEFAULT_OWNER_EMAIL,
  );

  return {
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    fromName,
    notificationEmail,
    autoNotifyBookings: doc?.autoNotifyBookings ?? persisted?.autoNotifyBookings ?? true,
    autoNotifyEnquiries: doc?.autoNotifyEnquiries ?? persisted?.autoNotifyEnquiries ?? true,
    autoReplyCustomers: doc?.autoReplyCustomers ?? persisted?.autoReplyCustomers ?? true,
    configured: Boolean(smtpHost && smtpUser && smtpPass),
  };
}

function buildTransport(cfg: ResolvedMailConfig) {
  return nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpSecure,
    auth: {
      user: cfg.smtpUser,
      pass: cfg.smtpPass,
    },
  });
}

export async function verifySmtpConnection(): Promise<{ ok: boolean; error?: string; configured: boolean }> {
  const cfg = await getResolvedMailConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      configured: false,
      error: 'SMTP password / App Password is not configured yet. Add your Gmail App Password in Email Settings or SMTP_PASS env variable.',
    };
  }
  try {
    const transporter = buildTransport(cfg);
    await transporter.verify();
    return { ok: true, configured: true };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error: err instanceof Error ? err.message : 'SMTP verification failed',
    };
  }
}

export async function sendProjectEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  category: 'booking' | 'enquiry' | 'newsletter' | 'test' | 'reply';
}): Promise<{ ok: boolean; status: 'sent' | 'not-configured' | 'failed'; messageId?: string; error?: string }> {
  const cfg = await getResolvedMailConfig();
  const fromAddress = `${cfg.fromName} <${cfg.smtpUser}>`;

  if (!cfg.configured) {
    const reason = 'SMTP credentials incomplete (missing Gmail App Password / SMTP_PASS)';
    await EmailLogModel.create({
      to: params.to,
      from: fromAddress,
      subject: params.subject,
      category: params.category,
      status: 'not-configured',
      error: reason,
    }).catch(() => {});
    return { ok: false, status: 'not-configured', error: reason };
  }

  try {
    const transporter = buildTransport(cfg);
    const info = await transporter.sendMail({
      from: fromAddress,
      to: params.to,
      replyTo: params.replyTo || cfg.notificationEmail,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    await EmailLogModel.create({
      to: params.to,
      from: fromAddress,
      subject: params.subject,
      category: params.category,
      status: 'sent',
      messageId: info.messageId || '',
    }).catch(() => {});

    return { ok: true, status: 'sent', messageId: info.messageId };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Nodemailer error';
    await EmailLogModel.create({
      to: params.to,
      from: fromAddress,
      subject: params.subject,
      category: params.category,
      status: 'failed',
      error: message,
    }).catch(() => {});
    return { ok: false, status: 'failed', error: message };
  }
}

export async function sendBookingNotifications(booking: {
  bookingRef: string;
  tourTitle: string;
  location: string;
  activityType: string;
  travelDate: string;
  travelers: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  specialRequests?: string;
  totalEstimate: number;
}): Promise<void> {
  const cfg = await getResolvedMailConfig();

  if (cfg.autoNotifyBookings) {
    const subject = `New Tour Booking ${booking.bookingRef} — ${booking.tourTitle}`;
    const text = [
      `New Tour Booking Received`,
      `Reference: ${booking.bookingRef}`,
      `Tour: ${booking.tourTitle} (${booking.location})`,
      `Activity: ${booking.activityType}`,
      `Travel Date: ${booking.travelDate}`,
      `Travelers: ${booking.travelers}`,
      `Total Estimate: $${booking.totalEstimate}`,
      ``,
      `Customer: ${booking.customerName}`,
      `Email: ${booking.customerEmail}`,
      `Phone: ${booking.customerPhone}`,
      `Special Requests: ${booking.specialRequests || 'None'}`,
    ].join('\n');

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #d7ebee;border-radius:12px;overflow:hidden;">
        <div style="background:#094B53;color:#ffffff;padding:20px 24px;">
          <h2 style="margin:0;font-size:20px;">New Tour Booking — ${escapeHtml(booking.bookingRef)}</h2>
          <p style="margin:6px 0 0;font-size:13px;color:#cce1e3;">TourNaure Admin Notification</p>
        </div>
        <div style="padding:24px;color:#183135;font-size:14px;line-height:1.6;">
          <p><strong>Tour Package:</strong> ${escapeHtml(booking.tourTitle)} (${escapeHtml(booking.location)})</p>
          <p><strong>Activity Type:</strong> ${escapeHtml(booking.activityType)}</p>
          <p><strong>Travel Date:</strong> ${escapeHtml(booking.travelDate)}</p>
          <p><strong>Travelers:</strong> ${booking.travelers}</p>
          <p><strong>Estimated Total:</strong> $${booking.totalEstimate}</p>
          <hr style="border:none;border-top:1px solid #eef5f6;margin:16px 0;" />
          <p><strong>Customer Name:</strong> ${escapeHtml(booking.customerName)}</p>
          <p><strong>Customer Email:</strong> ${escapeHtml(booking.customerEmail)}</p>
          <p><strong>Customer Phone:</strong> ${escapeHtml(booking.customerPhone)}</p>
          <p><strong>Special Requests:</strong> ${escapeHtml(booking.specialRequests || 'None')}</p>
        </div>
      </div>
    `;

    await sendProjectEmail({
      to: cfg.notificationEmail,
      replyTo: booking.customerEmail,
      subject,
      text,
      html,
      category: 'booking',
    });
  }

  if (cfg.autoReplyCustomers) {
    const subject = `Booking Confirmation ${booking.bookingRef} — TourNaure`;
    const text = `Hi ${booking.customerName},\n\nThank you for booking ${booking.tourTitle} (${booking.location}) for ${booking.travelDate} (${booking.travelers} traveler(s)).\nBooking Reference: ${booking.bookingRef}\nEstimated Total: $${booking.totalEstimate}\n\nOur team will reach out shortly via ${cfg.notificationEmail}.\n\nBest regards,\nTourNaure Travel`;
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #d7ebee;border-radius:12px;overflow:hidden;">
        <div style="background:#094B53;color:#ffffff;padding:20px 24px;">
          <h2 style="margin:0;font-size:20px;">Booking Confirmed — ${escapeHtml(booking.bookingRef)}</h2>
        </div>
        <div style="padding:24px;color:#183135;font-size:14px;line-height:1.6;">
          <p>Hi ${escapeHtml(booking.customerName)},</p>
          <p>Thank you for reserving <strong>${escapeHtml(booking.tourTitle)}</strong> (${escapeHtml(booking.location)}).</p>
          <p><strong>Travel Date:</strong> ${escapeHtml(booking.travelDate)}<br />
          <strong>Travelers:</strong> ${booking.travelers}<br />
          <strong>Estimated Total:</strong> $${booking.totalEstimate}</p>
          <p>If you need to adjust your itinerary, reply directly to this email (${escapeHtml(cfg.notificationEmail)}).</p>
        </div>
      </div>
    `;
    await sendProjectEmail({
      to: booking.customerEmail,
      subject,
      text,
      html,
      category: 'booking',
    });
  }
}

export async function sendEnquiryNotifications(enquiry: {
  name: string;
  email: string;
  subject: string;
  message: string;
  sourcePage: string;
}): Promise<void> {
  const cfg = await getResolvedMailConfig();

  if (cfg.autoNotifyEnquiries) {
    const subject = `New Enquiry: ${enquiry.subject} — from ${enquiry.name}`;
    const text = [
      `New Contact Enquiry`,
      `From: ${enquiry.name} <${enquiry.email}>`,
      `Subject: ${enquiry.subject}`,
      `Source Page: ${enquiry.sourcePage}`,
      ``,
      `Message:`,
      enquiry.message,
    ].join('\n');

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #d7ebee;border-radius:12px;overflow:hidden;">
        <div style="background:#094B53;color:#ffffff;padding:20px 24px;">
          <h2 style="margin:0;font-size:20px;">New Website Enquiry</h2>
          <p style="margin:6px 0 0;font-size:13px;color:#cce1e3;">Submitted via ${escapeHtml(enquiry.sourcePage)}</p>
        </div>
        <div style="padding:24px;color:#183135;font-size:14px;line-height:1.6;">
          <p><strong>Name:</strong> ${escapeHtml(enquiry.name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(enquiry.email)}</p>
          <p><strong>Subject:</strong> ${escapeHtml(enquiry.subject)}</p>
          <div style="margin-top:16px;padding:16px;background:#f4fbfb;border-radius:8px;border:1px solid #d7ebee;">
            ${escapeHtml(enquiry.message).replace(/\n/g, '<br />')}
          </div>
        </div>
      </div>
    `;

    await sendProjectEmail({
      to: cfg.notificationEmail,
      replyTo: enquiry.email,
      subject,
      text,
      html,
      category: 'enquiry',
    });
  }

  if (cfg.autoReplyCustomers) {
    await sendProjectEmail({
      to: enquiry.email,
      subject: `We received your inquiry: ${enquiry.subject} — TourNaure`,
      text: `Hi ${enquiry.name},\n\nThank you for contacting TourNaure. We received your message regarding "${enquiry.subject}" and our concierge team will respond shortly.\n\nBest regards,\nTourNaure Travel`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #d7ebee;border-radius:12px;overflow:hidden;">
          <div style="background:#094B53;color:#ffffff;padding:20px 24px;">
            <h2 style="margin:0;font-size:20px;">Thank You for Contacting TourNaure</h2>
          </div>
          <div style="padding:24px;color:#183135;font-size:14px;line-height:1.6;">
            <p>Hi ${escapeHtml(enquiry.name)},</p>
            <p>We received your inquiry regarding <strong>${escapeHtml(enquiry.subject)}</strong>. A travel specialist will respond shortly from ${escapeHtml(cfg.notificationEmail)}.</p>
          </div>
        </div>
      `,
      category: 'enquiry',
    });
  }
}

export async function sendNewsletterNotifications(subscriberEmail: string): Promise<void> {
  const cfg = await getResolvedMailConfig();
  await sendProjectEmail({
    to: subscriberEmail,
    subject: 'Welcome to TourNaure Weekly Travel Updates',
    text: `Welcome to TourNaure!\n\nYou are now subscribed to receive curated alpine, island, and cultural travel dispatches.\n\nQuestions? Write to us anytime at ${cfg.notificationEmail}.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #d7ebee;border-radius:12px;overflow:hidden;">
        <div style="background:#094B53;color:#ffffff;padding:20px 24px;">
          <h2 style="margin:0;font-size:20px;">Welcome to TourNaure</h2>
        </div>
        <div style="padding:24px;color:#183135;font-size:14px;line-height:1.6;">
          <p>You are subscribed to TourNaure weekly travel updates.</p>
          <p>Expect curated destination guides, seasonal offers, and expedition itineraries.</p>
        </div>
      </div>
    `,
    category: 'newsletter',
  });
}
