import mongoose, { Schema, type Document } from 'mongoose';

export interface IMailSettings extends Document {
  key: string;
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
  updatedAt: Date;
}

const MailSettingsSchema = new Schema<IMailSettings>({
  key: { type: String, required: true, unique: true, default: 'default' },
  smtpHost: { type: String, default: 'smtp.gmail.com' },
  smtpPort: { type: Number, default: 465 },
  smtpSecure: { type: Boolean, default: true },
  smtpUser: { type: String, default: 'gbtournature@gmail.com' },
  smtpPass: { type: String, default: '' },
  fromName: { type: String, default: 'TourNaure Travel' },
  notificationEmail: { type: String, default: 'gbtournature@gmail.com' },
  autoNotifyBookings: { type: Boolean, default: true },
  autoNotifyEnquiries: { type: Boolean, default: true },
  autoReplyCustomers: { type: Boolean, default: true },
  updatedAt: { type: Date, default: Date.now },
});

export const MailSettingsModel = mongoose.model<IMailSettings>('MailSettings', MailSettingsSchema);
