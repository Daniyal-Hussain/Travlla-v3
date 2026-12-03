import mongoose, { Schema, type Document } from 'mongoose';

export interface ITour extends Document {
  slug: string;
  title: string;
  location: string;
  city: string;
  activityType: string;
  theme: string;
  durationDays: number;
  durationNights: number;
  hotelRating: number;
  amenities: string[];
  pricePerDay: number;
  rating: number;
  reviewCount: number;
  image: string;
  gallery: string[];
  shortDesc: string;
  overview: string;
  geography: string;
  highlights: Array<{ title: string; text: string }>;
  quote: string;
  quoteAuthor: string;
  includes: string[];
  excludes: string[];
  itinerary: Array<{ day: string; title: string; description: string }>;
  coordinates: { lat: number; lng: number; address: string; label: string };
  featured: boolean;
  travelDate: string;
}

const TourSchema = new Schema<ITour>({
  slug: { type: String, required: true, unique: true, index: true },
  title: { type: String, required: true },
  location: { type: String, required: true },
  city: { type: String, required: true, index: true },
  activityType: { type: String, required: true, index: true },
  theme: { type: String, required: true, index: true },
  durationDays: { type: Number, default: 8 },
  durationNights: { type: Number, default: 3 },
  hotelRating: { type: Number, default: 5 },
  amenities: [{ type: String }],
  pricePerDay: { type: Number, required: true },
  rating: { type: Number, default: 4.8 },
  reviewCount: { type: Number, default: 120 },
  image: { type: String, required: true },
  gallery: [{ type: String }],
  shortDesc: { type: String, required: true },
  overview: { type: String, required: true },
  geography: { type: String, required: true },
  highlights: [{ title: String, text: String }],
  quote: { type: String, default: '' },
  quoteAuthor: { type: String, default: '' },
  includes: [{ type: String }],
  excludes: [{ type: String }],
  itinerary: [{ day: String, title: String, description: String }],
  coordinates: {
    lat: Number,
    lng: Number,
    address: String,
    label: String,
  },
  featured: { type: Boolean, default: true },
  travelDate: { type: String, default: '5 Sep 2025' },
});

export const TourModel = mongoose.model<ITour>('Tour', TourSchema);
