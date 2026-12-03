import mongoose, { Schema, type Document } from 'mongoose';

export interface IAdminUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: 'admin';
  lastLoginAt?: Date;
  createdAt: Date;
}

const AdminUserSchema = new Schema<IAdminUser>({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin'], default: 'admin' },
  lastLoginAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
});

export const AdminUserModel = mongoose.model<IAdminUser>('AdminUser', AdminUserSchema);
