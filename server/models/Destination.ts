import mongoose, { Schema, type Document } from 'mongoose';

export interface IDestination extends Document {
  slug: string;
  name: string;
  country: string;
  continent: string;
  listingCount: number;
  rating: number;
  image: string;
  bannerImages: string[];
  summary: string;
  paragraphs: string[];
  features: string[];
  reviews: Array<{
    author: string;
    date: string;
    avatar: string;
    comment: string;
    replies: Array<{ author: string; date: string; comment: string }>;
  }>;
}

const DestinationSchema = new Schema<IDestination>({
  slug: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  country: { type: String, required: true },
  continent: { type: String, required: true, index: true },
  listingCount: { type: Number, default: 20 },
  rating: { type: Number, default: 4.8 },
  image: { type: String, required: true },
  bannerImages: [{ type: String }],
  summary: { type: String, required: true },
  paragraphs: [{ type: String }],
  features: [{ type: String }],
  reviews: [
    {
      author: String,
      date: String,
      avatar: String,
      comment: String,
      replies: [{ author: String, date: String, comment: String }],
    },
  ],
});

export const DestinationModel = mongoose.model<IDestination>('Destination', DestinationSchema);
