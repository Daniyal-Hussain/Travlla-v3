import mongoose, { Schema, type Document } from 'mongoose';

export interface IEnquiry extends Document {
  name: string;
  email: string;
  subject: string;
  message: string;
  sourcePage: string;
  status: 'New' | 'Replied' | 'Archived';
  adminReply?: string;
  repliedAt?: Date;
  createdAt: Date;
}

const EnquirySchema = new Schema<IEnquiry>({
  name: { type: String, required: true },
  email: { type: String, required: true },
  subject: { type: String, required: true },
  message: { type: String, required: true },
  sourcePage: { type: String, default: 'contact' },
  status: { type: String, enum: ['New', 'Replied', 'Archived'], default: 'New' },
  adminReply: { type: String, default: '' },
  repliedAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
});

export const EnquiryModel = mongoose.model<IEnquiry>('Enquiry', EnquirySchema);
