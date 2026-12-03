import mongoose, { Schema, type Document } from 'mongoose';

export interface IBlogPost extends Document {
  slug: string;
  title: string;
  author: string;
  dateDay: string;
  dateMonth: string;
  fullDate: string;
  category: string;
  image: string;
  secondaryImages: string[];
  excerpt: string;
  paragraphs: string[];
  quote: string;
  quoteAuthor: string;
  subHeading: string;
  subParagraph: string;
  precautionsTitle: string;
  precautions: string[];
  tags: string[];
  comments: Array<{
    author: string;
    date: string;
    avatar: string;
    comment: string;
    replies: Array<{ author: string; date: string; comment: string }>;
  }>;
}

const BlogPostSchema = new Schema<IBlogPost>({
  slug: { type: String, required: true, unique: true, index: true },
  title: { type: String, required: true },
  author: { type: String, required: true },
  dateDay: { type: String, required: true },
  dateMonth: { type: String, required: true },
  fullDate: { type: String, required: true },
  category: { type: String, required: true },
  image: { type: String, required: true },
  secondaryImages: [{ type: String }],
  excerpt: { type: String, required: true },
  paragraphs: [{ type: String }],
  quote: { type: String, required: true },
  quoteAuthor: { type: String, required: true },
  subHeading: { type: String, required: true },
  subParagraph: { type: String, required: true },
  precautionsTitle: { type: String, required: true },
  precautions: [{ type: String }],
  tags: [{ type: String }],
  comments: [
    {
      author: String,
      date: String,
      avatar: String,
      comment: String,
      replies: [{ author: String, date: String, comment: String }],
    },
  ],
});

export const BlogPostModel = mongoose.model<IBlogPost>('BlogPost', BlogPostSchema);
