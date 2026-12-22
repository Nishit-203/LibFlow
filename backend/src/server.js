import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { Server } from 'socket.io';
import { z } from 'zod';
import {
  User, Subscription, UserSubscription, Seat, Session, Book, BookAccess,
  Notification, Payment, AuditLog,
} from './models.js';
import { notify, usedTodayMs, finishSession, startSweeper, setIO } from './services.js';

const {
  PORT = 5000,
  MONGO_URI = 'mongodb://localhost:27017/LibFlow',
  JWT_SECRET,
  CLIENT_URL = 'http://localhost:5173',
} = process.env;

if (!JWT_SECRET || JWT_SECRET === 'change-this-to-a-long-random-string') {
  throw new Error('Set a strong, random JWT_SECRET in backend/.env');
}

// A single origin or a comma-separated list of allowed frontends.
const allowedOrigins = CLIENT_URL.split(',')
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean);

// Local/demo only: simulate a successful payment instead of sending the member
// to a desk. Production always uses real approval, even if this flag is set.
const DEMO_PAYMENTS = process.env.NODE_ENV !== 'production'
  && process.env.DEMO_PAYMENTS !== 'false';

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({
  origin(origin, cb) {
    if (!origin || allowedOrigins.includes(origin.replace(/\/$/, ''))) return cb(null, true);
    const e = new Error('Origin not allowed by CORS');
    e.status = 403;
    cb(e);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
}));
app.use(express.json({ limit: '100kb' }));

// Basic abuse protection. Auth limits count failures only, so normal users are not blocked.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 400,
  standardHeaders: 'draft-7', legacyHeaders: false,
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again in 15 minutes.' },
});
app.use('/api', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

app.get('/', (_req, res) => res.json({
  message: 'LibFlow API is running.',
  frontend: allowedOrigins[0],
  endpoints: ['/api/auth/register', '/api/auth/login', '/api/auth/me', '/api/subscriptions', '/api/seats', '/api/sessions/active', '/api/books'],
}));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: allowedOrigins } });
setIO(io);

/* ---------- helpers ---------- */
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const fail = (status, message) => Object.assign(new Error(message), { status });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });

// No role in the token: it is always read from the database on every request.
// tv = token version, incremented on logout to revoke every existing token.
const sign = (u) => jwt.sign(
  { id: String(u._id), tv: u.tokenVersion || 0 },
  JWT_SECRET,
  { expiresIn: '1d' },
);

const auth = wrap(async (req, _res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  let decoded;
  try { decoded = jwt.verify(token, JWT_SECRET); }
  catch { throw fail(401, 'Please log in'); }
  const u = await User.findById(decoded.id);
  if (!u || (u.tokenVersion || 0) !== (decoded.tv || 0)) throw fail(401, 'Please log in again');
  req.user = { id: u._id, role: u.role };
  req.dbUser = u;
  next();
});

const admin = (req, _res, next) => {
  if (req.user.role !== 'admin') return next(fail(403, 'Admins only'));
  next();
};

const activeSub = (userId) => UserSubscription.findOne({
  userId, status: 'active', expiryDate: { $gt: new Date() },
}).populate('subscriptionId');

const audit = (req, action, targetType, targetId, meta = {}) => AuditLog.create({
  actorId: req.user.id,
  action,
  targetType,
  targetId: String(targetId),
  meta,
});

// Reject malformed Mongo ids with 400 instead of an unhandled cast error (500).
app.param('id', (_req, _res, next, id) => {
  if (!/^[a-f0-9]{24}$/i.test(id)) return next(fail(400, 'Invalid id'));
  next();
});

io.use(async (socket, next) => {
  try {
    const decoded = jwt.verify(socket.handshake.auth?.token, JWT_SECRET);
    const u = await User.findById(decoded.id);
    if (!u || (u.tokenVersion || 0) !== (decoded.tv || 0)) return next(new Error('unauthorised'));
    socket.user = { id: u._id, role: u.role };
    next();
  } catch { next(new Error('unauthorised')); }
});
io.on('connection', (s) => {
  s.join(`user:${s.user.id}`);
  if (s.user.role === 'admin') s.join('admins');
});

/* ---------- validation schemas ---------- */
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const regSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(128),
  phone: z.string().trim().max(30).optional(),
}).strict();

const subscriptionSchema = z.object({
  packageName: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional(),
  price: z.number().nonnegative().max(1000000),
  durationDays: z.number().int().min(1).max(3650),
  dailyHours: z.number().min(0.5).max(24),
  totalHours: z.number().positive().max(100000).optional(),
  active: z.boolean().optional(),
}).strict();

const seatCreateSchema = z.object({
  seatNumber: z.string().trim().min(1).max(20).regex(/^[A-Za-z0-9-]+$/),
  location: z.string().trim().max(100).optional(),
}).strict();

const seatPatchSchema = z.object({
  status: z.enum(['available', 'maintenance']).optional(),
  location: z.string().trim().max(100).optional(),
}).strict();

const bookSchema = z.object({
  title: z.string().trim().min(1).max(200),
  author: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
  availability: z.boolean().optional(),
}).strict();

/* ---------- auth ---------- */
app.post('/api/auth/register', wrap(async (req, res) => {
  const d = regSchema.parse(req.body);
  const email = d.email.toLowerCase();
  if (await User.exists({ email })) {
    // Spend the same time as a real hash check so existing accounts can't be timed out.
    await bcrypt.compare(d.password, DUMMY_HASH);
    throw fail(400, 'Unable to register with those details');
  }
  const u = await User.create({ ...d, email, password: await bcrypt.hash(d.password, 10) });
  res.status(201).json({ token: sign(u), user: publicUser(u) });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const { email, password } = z.object({
    email: z.string().trim().email(), password: z.string().max(128),
  }).strict().parse(req.body);
  const u = await User.findOne({ email: email.toLowerCase() }).select('+password +tokenVersion');
  if (!u || !(await bcrypt.compare(password, u.password))) {
    if (!u) await bcrypt.compare(password, DUMMY_HASH);
    throw fail(401, 'Wrong email or password');
  }
  res.json({ token: sign(u), user: publicUser(u) });
}));

// The browser asks the server who the user really is on every page load.
app.get('/api/auth/me', auth, wrap(async (req, res) => res.json(publicUser(req.dbUser))));

// Revokes all tokens for this user (logout is no longer browser-only).
app.post('/api/auth/logout', auth, wrap(async (req, res) => {
  await User.updateOne({ _id: req.user.id }, { $inc: { tokenVersion: 1 } });
  res.json({ ok: true });
}));

/* ---------- subscriptions ---------- */
app.get('/api/subscriptions', wrap(async (_req, res) => res.json(await Subscription.find({ active: true }))));

app.post('/api/subscriptions', auth, admin, wrap(async (req, res) => {
  const body = subscriptionSchema.parse(req.body);
  const plan = await Subscription.create(body);
  await audit(req, 'plan.create', 'Subscription', plan._id);
  res.status(201).json(plan);
}));

app.put('/api/subscriptions/:id', auth, admin, wrap(async (req, res) => {
  const patch = subscriptionSchema.partial().parse(req.body);
  const plan = await Subscription.findByIdAndUpdate(req.params.id, patch, { new: true, runValidators: true });
  if (!plan) throw fail(404, 'Plan not found');
  await audit(req, 'plan.update', 'Subscription', plan._id, patch);
  res.json(plan);
}));

app.get('/api/user/subscription', auth, wrap(async (req, res) => {
  const sub = await activeSub(req.user.id);
  if (!sub) return res.json(null);
  const usedMs = await usedTodayMs(req.user.id);
  res.json({
    ...sub.toObject(),
    usedTodayHours: usedMs / 3600000,
    remainingTodayHours: Math.max(0, sub.subscriptionId.dailyHours - usedMs / 3600000),
  });
}));

// Single place that turns a paid payment into an active subscription.
async function activatePayment(paymentId) {
  const payment = await Payment.findOneAndUpdate(
    { _id: paymentId, status: 'created' }, { $set: { status: 'paid' } }, { returnDocument: 'after' },
  );
  if (!payment) throw fail(409, 'This payment was already processed');
  const plan = await Subscription.findById(payment.subscriptionId);
  if (!plan) throw fail(404, 'Plan no longer exists');
  await UserSubscription.updateMany({ userId: payment.userId, status: 'active' }, { status: 'cancelled' });
  const us = await UserSubscription.create({
    userId: payment.userId,
    subscriptionId: plan._id,
    startDate: new Date(),
    expiryDate: new Date(Date.now() + plan.durationDays * 864e5),
  });
  await notify(payment.userId, `${plan.packageName} is now active.`, 'subscription');
  io.to(`user:${payment.userId}`).emit('subscription:activated', us);
  return { payment, plan, subscription: us };
}

// No free activation. A member submits a payment request; an admin approves it
// (cash/counter or a future Razorpay webhook) before the plan becomes active.
app.post('/api/subscriptions/:id/checkout', auth, wrap(async (req, res) => {
  const plan = await Subscription.findOne({ _id: req.params.id, active: true });
  if (!plan) throw fail(404, 'Plan not found');
  const pending = await Payment.findOne({ userId: req.user.id, status: 'created' });
  if (pending) {
    // Locally a stale request would block trying another plan. In production it
    // must be settled by an admin/real gateway first.
    if (!DEMO_PAYMENTS) throw fail(409, 'You already have a pending payment request');
    pending.status = 'failed';
    await pending.save();
  }
  const payment = await Payment.create({
    userId: req.user.id, subscriptionId: plan._id, amount: plan.price, status: 'created',
  });
  await notify(
    req.user.id,
    DEMO_PAYMENTS
      ? `${plan.packageName} demo checkout created — confirming payment now.`
      : `${plan.packageName} payment request submitted. Pay at the library desk to activate.`,
    'payment',
  );
  io.to('admins').emit('payment:created', payment);
  // `demo` lets the browser know it can complete the simulated payment in one click.
  res.status(201).json({ ...payment.toObject(), demo: DEMO_PAYMENTS });
}));

// Local demo: a stand-in for a gateway webhook. Members can only confirm their
// own pending payment, and this route is unavailable in production.
app.post('/api/payments/:id/mock-pay', auth, wrap(async (req, res) => {
  if (!DEMO_PAYMENTS) throw fail(403, 'Demo payments are disabled');
  const payment = await Payment.findOne({ _id: req.params.id, status: 'created' });
  if (!payment) throw fail(409, 'Payment request is not pending');
  if (String(payment.userId) !== String(req.user.id)) throw fail(403, 'Not your payment request');
  const { plan, subscription } = await activatePayment(req.params.id);
  await audit(req, 'payment.demo_pay', 'Payment', req.params.id, { plan: plan.packageName });
  res.json({ ...subscription.toObject(), simulated: true });
}));

/* ---------- admin payments / audit ---------- */
app.get('/api/admin/payments', auth, admin, wrap(async (_req, res) => res.json(
  await Payment.find({ status: 'created' }).populate('userId subscriptionId').sort('-createdAt').limit(100),
)));

app.post('/api/admin/payments/:id/approve', auth, admin, wrap(async (req, res) => {
  const { payment, plan, subscription } = await activatePayment(req.params.id);
  await audit(req, 'payment.approve', 'Payment', payment._id, { userId: payment.userId, plan: plan.packageName });
  res.json(subscription);
}));

app.post('/api/admin/payments/:id/reject', auth, admin, wrap(async (req, res) => {
  const payment = await Payment.findOneAndUpdate(
    { _id: req.params.id, status: 'created' }, { $set: { status: 'failed' } }, { returnDocument: 'after' },
  );
  if (!payment) throw fail(409, 'This payment was already processed');
  await notify(payment.userId, 'Your payment request could not be verified. Please contact the library desk.', 'payment');
  await audit(req, 'payment.reject', 'Payment', payment._id);
  res.json(payment);
}));

app.get('/api/admin/audit', auth, admin, wrap(async (_req, res) => res.json(
  await AuditLog.find().populate('actorId', 'name email').sort('-createdAt').limit(100),
)));

/* ---------- seats ---------- */
app.get('/api/seats', auth, wrap(async (_req, res) => res.json(await Seat.find().sort('seatNumber'))));

app.post('/api/seats', auth, admin, wrap(async (req, res) => {
  const seat = await Seat.create(seatCreateSchema.parse(req.body));
  await audit(req, 'seat.create', 'Seat', seat._id);
  res.status(201).json(seat);
}));

app.patch('/api/seats/:id', auth, admin, wrap(async (req, res) => {
  const { status, location } = seatPatchSchema.parse(req.body);
  if (status === 'available' || status === 'maintenance') {
    const s = await Seat.findOneAndUpdate(
      { _id: req.params.id, status: { $ne: 'occupied' } },
      { status, ...(location && { location }) },
      { new: true, runValidators: true },
    );
    if (!s) throw fail(409, 'Seat is occupied. End the session first.');
    io.emit('seat:update', { seatId: s._id, status: s.status });
    await audit(req, 'seat.status', 'Seat', s._id, { status });
    return res.json(s);
  }
  const s = await Seat.findByIdAndUpdate(req.params.id, { ...(location && { location }) }, { new: true, runValidators: true });
  if (!s) throw fail(404, 'Seat not found');
  await audit(req, 'seat.update', 'Seat', s._id, { location });
  res.json(s);
}));

app.delete('/api/seats/:id', auth, admin, wrap(async (req, res) => {
  const r = await Seat.deleteOne({ _id: req.params.id, status: { $ne: 'occupied' } });
  if (!r.deletedCount) throw fail(409, 'Seat is occupied or missing');
  await audit(req, 'seat.delete', 'Seat', req.params.id);
  res.status(204).end();
}));

/* ---------- sessions ---------- */
app.post('/api/sessions/start', auth, wrap(async (req, res) => {
  const { seatId } = z.object({ seatId: z.string().regex(/^[a-f0-9]{24}$/i) }).strict().parse(req.body);
  const sub = await activeSub(req.user.id);
  if (!sub) throw fail(403, 'You need an active subscription');
  if (await Session.exists({ userId: req.user.id, status: 'active' })) throw fail(409, 'You already have a session running');
  const usedMs = await usedTodayMs(req.user.id);
  const allowanceMs = sub.subscriptionId.dailyHours * 3600000 - usedMs;
  if (allowanceMs < 60000) throw fail(403, "You have used all of today's reading hours");
  if (sub.subscriptionId.totalHours && sub.usedHours >= sub.subscriptionId.totalHours) throw fail(403, 'Your monthly hours are used up');

  // Atomic lock: only one request can flip this seat from available to occupied.
  const seat = await Seat.findOneAndUpdate(
    { _id: seatId, status: 'available' },
    { status: 'occupied', currentUserId: req.user.id },
    { returnDocument: 'after' },
  );
  if (!seat) throw fail(409, 'That seat is no longer available');
  try {
    const now = new Date();
    let limit = allowanceMs;
    if (sub.subscriptionId.totalHours) limit = Math.min(limit, (sub.subscriptionId.totalHours - sub.usedHours) * 3600000);
    limit = Math.min(limit, sub.expiryDate - now);
    const session = await Session.create({
      userId: req.user.id, seatId: seat._id, userSubscriptionId: sub._id,
      startTime: now, expiresAt: new Date(now.getTime() + limit),
    });
    seat.currentSessionId = session._id;
    await seat.save();
    io.emit('seat:update', { seatId: seat._id, status: 'occupied' });
    await notify(req.user.id, `Session started at seat ${seat.seatNumber}.`, 'session_start');
    res.status(201).json({ ...session.toObject(), serverNow: Date.now() });
  } catch (e) {
    // Roll the seat back if the session could not be created.
    await Seat.updateOne(
      { _id: seat._id, currentSessionId: null },
      { status: 'available', currentUserId: null },
    );
    throw e;
  }
}));

// Used after a refresh: the frontend rebuilds its countdown from expiresAt and serverNow.
app.get('/api/sessions/active', auth, wrap(async (req, res) => {
  const s = await Session.findOne({ userId: req.user.id, status: 'active' }).populate('seatId');
  res.json(s ? { ...s.toObject(), serverNow: Date.now() } : null);
}));

app.post('/api/sessions/end', auth, wrap(async (req, res) => {
  const s = await Session.findOne({ userId: req.user.id, status: 'active' });
  if (!s) throw fail(404, 'No active session');
  res.json(await finishSession(s._id, 'completed'));
}));

app.get('/api/sessions/history', auth, wrap(async (req, res) => res.json(
  await Session.find({ userId: req.user.id }).populate('seatId').sort('-startTime').limit(100),
)));

app.get('/api/admin/sessions', auth, admin, wrap(async (_req, res) => res.json(
  await Session.find({ status: 'active' }).populate('userId seatId'),
)));

app.post('/api/admin/sessions/:id/terminate', auth, admin, wrap(async (req, res) => {
  const s = await finishSession(req.params.id, 'terminated');
  if (!s) throw fail(404, 'Session is not active');
  await audit(req, 'session.terminate', 'Session', req.params.id);
  res.json(s);
}));

/* ---------- books ---------- */
app.get('/api/books', auth, wrap(async (req, res) => {
  const q = req.query.q ? String(req.query.q).slice(0, 100) : '';
  const filter = q
    ? { $or: ['title', 'author', 'category'].map((f) => ({ [f]: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') })) }
    : {};
  res.json(await Book.find(filter).sort('title'));
}));

app.post('/api/books', auth, admin, wrap(async (req, res) => {
  const book = await Book.create(bookSchema.parse(req.body));
  await audit(req, 'book.create', 'Book', book._id);
  res.status(201).json(book);
}));

app.put('/api/books/:id', auth, admin, wrap(async (req, res) => {
  const patch = bookSchema.partial().parse(req.body);
  const book = await Book.findByIdAndUpdate(req.params.id, patch, { new: true, runValidators: true });
  if (!book) throw fail(404, 'Book not found');
  await audit(req, 'book.update', 'Book', book._id, patch);
  res.json(book);
}));

app.delete('/api/books/:id', auth, admin, wrap(async (req, res) => {
  const r = await Book.deleteOne({ _id: req.params.id });
  if (!r.deletedCount) throw fail(404, 'Book not found');
  await audit(req, 'book.delete', 'Book', req.params.id);
  res.status(204).end();
}));

app.post('/api/books/:id/access', auth, wrap(async (req, res) => {
  if (!(await Book.exists({ _id: req.params.id }))) throw fail(404, 'Book not found');
  res.status(201).json(await BookAccess.create({ userId: req.user.id, bookId: req.params.id }));
}));

app.get('/api/books/access/history', auth, wrap(async (req, res) => res.json(
  await BookAccess.find({ userId: req.user.id }).populate('bookId').sort('-accessedAt'),
)));

/* ---------- notifications & admin stats ---------- */
app.get('/api/notifications', auth, wrap(async (req, res) => res.json(
  await Notification.find({ userId: req.user.id }).sort('-createdAt').limit(50),
)));

app.patch('/api/notifications/read', auth, wrap(async (req, res) => {
  await Notification.updateMany({ userId: req.user.id }, { readStatus: true });
  res.json({ ok: true });
}));

app.get('/api/admin/stats', auth, admin, wrap(async (_req, res) => {
  const [members, activeSubs, occupied, available, activeSessions, pendingPayments] = await Promise.all([
    User.countDocuments({ role: 'member' }),
    UserSubscription.countDocuments({ status: 'active' }),
    Seat.countDocuments({ status: 'occupied' }),
    Seat.countDocuments({ status: 'available' }),
    Session.countDocuments({ status: 'active' }),
    Payment.countDocuments({ status: 'created' }),
  ]);
  res.json({ members, activeSubs, occupied, available, activeSessions, pendingPayments });
}));

/* ---------- errors ---------- */
app.use((err, _req, res, _next) => {
  if (err instanceof z.ZodError) {
    return res.status(400).json({ message: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ') });
  }
  if (err.code === 11000) {
    const message = err.message.includes('one_active_session_per_user')
      ? 'You already have a session running'
      : 'A record with those details already exists';
    return res.status(409).json({ message });
  }
  if (err.status) return res.status(err.status).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on our side' });
});

mongoose.connect(MONGO_URI).then(async () => {
  await Session.syncIndexes(); // makes sure the one-active-session-per-member index exists
  await User.syncIndexes();    // token version and unique email
  console.log(`MongoDB connected: ${mongoose.connection.name} @ ${mongoose.connection.host}:${mongoose.connection.port}`);
  startSweeper();
  server.listen(PORT, () => console.log(`LibFlow API running on http://localhost:${PORT}`));
}).catch((e) => {
  console.error('MongoDB connection failed. Is mongod running on localhost:27017?\n', e.message);
  process.exit(1);
});
