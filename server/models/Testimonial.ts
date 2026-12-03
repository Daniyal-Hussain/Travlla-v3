import mongoose, { Schema, type Document } from 'mongoose';

export interface ITestimonial extends Document {
  name: string;
  role: string;
  avatar: string;
  rating: number;
  quote: string;
  featured: boolean;
}

const TestimonialSchema = new Schema<ITestimonial>({
  name: { type: String, required: true },
  role: { type: String, default: 'Tourist' },
  avatar: { type: String, required: true },
  rating: { type: Number, default: 5 },
  quote: { type: String, required: true },
  featured: { type: Boolean, default: false },
});

export const TestimonialModel = mongoose.model<ITestimonial>('Testimonial', TestimonialSchema);
