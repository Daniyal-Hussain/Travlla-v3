import mongoose, { Schema, type Document } from 'mongoose';

export interface IService extends Document {
  slug: string;
  title: string;
  image: string;
  headline: string;
  intro: string;
  whatIsTitle: string;
  whatIsBullets: string[];
  serviceTypes: Array<{ name: string; description: string }>;
  keyFeatures: Array<{ label: string; description: string }>;
  faqs: Array<{ number: string; question: string; answer: string }>;
  amenitiesTravel: Array<{ category: string; detail: string }>;
  amenitiesFood: Array<{ category: string; detail: string }>;
}

const ServiceSchema = new Schema<IService>({
  slug: { type: String, required: true, unique: true, index: true },
  title: { type: String, required: true },
  image: { type: String, required: true },
  headline: { type: String, required: true },
  intro: { type: String, required: true },
  whatIsTitle: { type: String, required: true },
  whatIsBullets: [{ type: String }],
  serviceTypes: [{ name: String, description: String }],
  keyFeatures: [{ label: String, description: String }],
  faqs: [{ number: String, question: String, answer: String }],
  amenitiesTravel: [{ category: String, detail: String }],
  amenitiesFood: [{ category: String, detail: String }],
});

export const ServiceModel = mongoose.model<IService>('Service', ServiceSchema);
