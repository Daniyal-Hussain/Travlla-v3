import mongoose, { Schema, type Document } from 'mongoose';

export interface IBooking extends Document {
  bookingRef: string;
  tourSlug: string;
  tourTitle: string;
  location: string;
  activityType: string;
  travelDate: string;
  travelers: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  specialRequests?: string;
  pricePerDay: number;
  totalEstimate: number;
  status: 'Confirmed' | 'Pending' | 'Cancelled';
  createdAt: Date;
}

const BookingSchema = new Schema<IBooking>({
  bookingRef: { type: String, required: true, unique: true },
  tourSlug: { type: String, required: true },
  tourTitle: { type: String, required: true },
  location: { type: String, required: true },
  activityType: { type: String, required: true },
  travelDate: { type: String, required: true },
  travelers: { type: Number, required: true, min: 1 },
  customerName: { type: String, required: true },
  customerEmail: { type: String, required: true },
  customerPhone: { type: String, required: true },
  specialRequests: { type: String, default: '' },
  pricePerDay: { type: Number, required: true },
  totalEstimate: { type: Number, required: true },
  status: { type: String, enum: ['Confirmed', 'Pending', 'Cancelled'], default: 'Confirmed' },
  createdAt: { type: Date, default: Date.now },
});

export const BookingModel = mongoose.model<IBooking>('Booking', BookingSchema);
