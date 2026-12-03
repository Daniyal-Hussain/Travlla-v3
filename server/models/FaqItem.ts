import mongoose, { Schema, type Document } from 'mongoose';

export interface IFaqItem extends Document {
  number: string;
  question: string;
  answer: string;
}

const FaqItemSchema = new Schema<IFaqItem>({
  number: { type: String, required: true },
  question: { type: String, required: true },
  answer: { type: String, required: true },
});

export const FaqItemModel = mongoose.model<IFaqItem>('FaqItem', FaqItemSchema);
