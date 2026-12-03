import mongoose, { Schema, type Document } from 'mongoose';

export interface IGalleryItem extends Document {
  title: string;
  location: string;
  category: string;
  image: string;
  bentoGroup: 'top' | 'carousel';
}

const GalleryItemSchema = new Schema<IGalleryItem>({
  title: { type: String, required: true },
  location: { type: String, required: true },
  category: { type: String, required: true },
  image: { type: String, required: true },
  bentoGroup: { type: String, enum: ['top', 'carousel'], default: 'carousel' },
});

export const GalleryItemModel = mongoose.model<IGalleryItem>('GalleryItem', GalleryItemSchema);
