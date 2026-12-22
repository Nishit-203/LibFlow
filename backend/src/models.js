import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const ref = (m) => ({ type: Schema.Types.ObjectId, ref: m });
const opts = { timestamps: true };

export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['member', 'admin'], default: 'member' },
  phone: String,
  // Incremented on logout so previously issued tokens stop working immediately.
  tokenVersion: { type: Number, default: 0, min: 0 },
}, opts));

export const Subscription = model('Subscription', new Schema({
  packageName: { type: String, required: true },
  description: String,
  price: { type: Number, required: true, min: 0 },
  durationDays: { type: Number, default: 30 },
  dailyHours: { type: Number, required: true, min: 0.5 },
  totalHours: Number,
  active: { type: Boolean, default: true },
}, opts));

export const UserSubscription = model('UserSubscription', new Schema({
  userId: ref('User'),
  subscriptionId: ref('Subscription'),
  startDate: Date, expiryDate: Date,
  status: { type: String, enum: ['active', 'expired', 'cancelled'], default: 'active' },
  usedHours: { type: Number, default: 0 },
}, opts));

export const Seat = model('Seat', new Schema({
  seatNumber: { type: String, required: true, unique: true },
  location: String,
  status: { type: String, enum: ['available', 'occupied', 'maintenance'], default: 'available' },
  currentUserId: { ...ref('User'), default: null },
  currentSessionId: { ...ref('Session'), default: null },
}, opts));

const sessionSchema = new Schema({
  userId: ref('User'),
  seatId: ref('Seat'),
  userSubscriptionId: ref('UserSubscription'),
  startTime: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  endTime: Date,
  durationMs: { type: Number, default: 0 },
  status: { type: String, enum: ['active', 'completed', 'expired', 'terminated'], default: 'active' },
  warned15: { type: Boolean, default: false },
  warned5: { type: Boolean, default: false },
}, opts);
// A member can only ever have one active session (enforced by MongoDB itself)
sessionSchema.index({ userId: 1 }, { unique: true, partialFilterExpression: { status: 'active' }, name: 'one_active_session_per_user' });
sessionSchema.index({ userId: 1, startTime: -1 });
export const Session = model('Session', sessionSchema);

export const Book = model('Book', new Schema({
  title: { type: String, required: true }, author: String, category: String,
  availability: { type: Boolean, default: true },
}, opts));
export const BookAccess = model('BookAccess', new Schema({
  userId: ref('User'), bookId: ref('Book'), accessedAt: { type: Date, default: Date.now },
}, opts));
export const Payment = model('Payment', new Schema({
  userId: ref('User'), subscriptionId: ref('Subscription'), amount: Number,
  status: { type: String, enum: ['created', 'paid', 'failed'], default: 'created' },
  razorpayOrderId: String, razorpayPaymentId: String,
}, opts));
export const Notification = model('Notification', new Schema({
  userId: { ...ref('User'), index: true }, message: String, type: String,
  readStatus: { type: Boolean, default: false },
}, opts));

// Accountability trail for every privileged action.
export const AuditLog = model('AuditLog', new Schema({
  actorId: { ...ref('User'), index: true },
  action: { type: String, required: true },
  targetType: String,
  targetId: String,
  meta: { type: Schema.Types.Mixed, default: {} },
}, opts));
