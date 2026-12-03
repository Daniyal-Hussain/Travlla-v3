import mongoose, { Schema, type Document } from 'mongoose';

export interface IEmailLog extends Document {
  to: string;
  from: string;
  subject: string;
  category: 'booking' | 'enquiry' | 'newsletter' | 'test' | 'reply';
  status: 'sent' | 'not-configured' | 'failed';
  messageId?: string;
  error?: string;
  createdAt: Date;
}

const EmailLogSchema = new Schema<IEmailLog>({
  to: { type: String, required: true },
  from: { type: String, required: true },
  subject: { type: String, required: true },
  category: { type: String, enum: ['booking', 'enquiry', 'newsletter', 'test', 'reply'], required: true },
  status: { type: String, enum: ['sent', 'not-configured', 'failed'], required: true },
  messageId: { type: String, default: '' },
  error: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});

export const EmailLogModel = mongoose.model<IEmailLog>('EmailLog', EmailLogSchema);
