import mongoose, { Schema, type Document } from 'mongoose';

export interface ITourGuide extends Document {
  slug: string;
  name: string;
  role: string;
  avatar: string;
  age: number;
  education: string;
  jobTitle: string;
  location: string;
  experiences: string;
  contact: string;
  email: string;
  bio: string;
  skills: string[];
  certifications: Array<{ region: string; detail: string }>;
}

const TourGuideSchema = new Schema<ITourGuide>({
  slug: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  role: { type: String, default: 'Tourist Guide' },
  avatar: { type: String, required: true },
  age: { type: Number, default: 36 },
  education: { type: String, required: true },
  jobTitle: { type: String, required: true },
  location: { type: String, required: true },
  experiences: { type: String, required: true },
  contact: { type: String, required: true },
  email: { type: String, required: true },
  bio: { type: String, required: true },
  skills: [{ type: String }],
  certifications: [{ region: String, detail: String }],
});

export const TourGuideModel = mongoose.model<ITourGuide>('TourGuide', TourGuideSchema);
