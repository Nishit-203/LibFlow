import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Subscription, Seat, Book } from './models.js';

await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/LibFlow');
const email = (process.env.ADMIN_EMAIL || 'admin@libflow.com').toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD;
if (!adminPassword || adminPassword === 'Admin@123' || adminPassword === 'replace-with-a-strong-password') {
  throw new Error('Set a strong ADMIN_PASSWORD in backend/.env before seeding');
}
if (!(await User.exists({ email }))) {
  await User.create({ name: 'LibFlow Admin', email, role: 'admin', password: await bcrypt.hash(adminPassword, 10) });
  console.log('Admin created:', email);
}
if (!(await Subscription.countDocuments())) await Subscription.insertMany([
  { packageName: 'Daily Reader', description: '3 hours per day', price: 499, durationDays: 30, dailyHours: 3 },
  { packageName: 'Scholar', description: '6 hours per day', price: 899, durationDays: 30, dailyHours: 6 },
  { packageName: 'Exam Season', description: '10 hours per day', price: 1299, durationDays: 30, dailyHours: 10 },
]);
if (!(await Seat.countDocuments())) await Seat.insertMany(Array.from({ length: 24 }, (_, i) => ({
  seatNumber: `${'ABCD'[Math.floor(i / 6)]}${(i % 6) + 1}`, location: ['Window row', 'Quiet zone', 'Main hall', 'Study pods'][Math.floor(i / 6)] })));
if (!(await Book.countDocuments())) await Book.insertMany([
  { title: 'Clean Code', author: 'Robert C. Martin', category: 'Programming' },
  { title: 'Discovery of India', author: 'Jawaharlal Nehru', category: 'History' },
  { title: 'Wings of Fire', author: 'A. P. J. Abdul Kalam', category: 'Biography' },
]);
console.log('Seed complete. Database:', mongoose.connection.name);
await mongoose.disconnect();
