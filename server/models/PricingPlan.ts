import mongoose, { Schema, type Document } from 'mongoose';

export interface IPricingPlan extends Document {
  name: string;
  pricePerDay: number;
  image: string;
  features: string[];
  highlighted: boolean;
}

const PricingPlanSchema = new Schema<IPricingPlan>({
  name: { type: String, required: true },
  pricePerDay: { type: Number, required: true },
  image: { type: String, required: true },
  features: [{ type: String }],
  highlighted: { type: Boolean, default: false },
});

export const PricingPlanModel = mongoose.model<IPricingPlan>('PricingPlan', PricingPlanSchema);
