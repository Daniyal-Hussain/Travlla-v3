import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const runtimeJwtFallback = crypto.randomBytes(32).toString('hex');

export const env = {
  nodeEnv: process.env.NODE_ENV?.trim() || 'development',
  isProduction: process.env.NODE_ENV?.trim() === 'production',
  port: Number(process.env.PORT) || 3000,
  host: process.env.HOST?.trim() || '0.0.0.0',

  mongodbUri: process.env.MONGODB_URI?.trim() || '',
  mongodbDbName: process.env.MONGODB_DB_NAME?.trim() || 'tournaure',
  allowEmbeddedDbFallback: process.env.ALLOW_EMBEDDED_DB_FALLBACK === 'true',

  jwtSecret: process.env.JWT_SECRET?.trim() || runtimeJwtFallback,
  hasExplicitJwtSecret: Boolean(process.env.JWT_SECRET?.trim()),

  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD?.trim() || '',

  corsOrigin: process.env.CORS_ORIGIN?.trim() || '',

  smtpHost: process.env.SMTP_HOST?.trim() || 'smtp.gmail.com',
  smtpPort: Number(process.env.SMTP_PORT) || 465,
  smtpSecure: process.env.SMTP_SECURE !== 'false',
  smtpUser: process.env.SMTP_USER?.trim() || '',
  smtpPass: process.env.SMTP_PASS?.trim() || '',
  emailFromName: process.env.EMAIL_FROM_NAME?.trim() || 'TourNaure Travel',
  adminNotificationEmail: process.env.ADMIN_NOTIFICATION_EMAIL?.trim() || '',
};
