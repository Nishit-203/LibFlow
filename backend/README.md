# LibFlow backend

Auth, subscriptions, seat locking, server-timed reading sessions, Socket.IO notifications, books, payments, admin stats and an audit log.

## Run

1. Start MongoDB locally (it must listen on localhost:27017).
2. `npm install`
3. Copy `.env.example` to `.env` and set a strong random `JWT_SECRET` and `ADMIN_PASSWORD`.
   `CLIENT_URL` must match the frontend origin (comma-separated for multiple origins).
4. `npm run seed` — creates the admin, plans, seats and books.
5. `npm run dev` — API on http://localhost:5000.

The admin login is `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`. There is no default password.

## Main endpoints

```
POST /api/auth/register | /login | /logout
GET  /api/auth/me
GET  /api/subscriptions                       POST/PUT (admin)
POST /api/subscriptions/:id/checkout          GET  /api/user/subscription
POST /api/payments/:id/mock-pay               (local demo only, own pending payment)
GET  /api/admin/payments                      POST /api/admin/payments/:id/approve | /reject
GET  /api/admin/audit                         GET  /api/admin/stats
GET  /api/seats                               POST/PATCH/DELETE (admin)
POST /api/sessions/start {seatId}             POST /api/sessions/end
GET  /api/sessions/active | /history           GET/POST /api/admin/sessions
GET  /api/books?q=                            POST /api/books/:id/access
GET  /api/notifications                       PATCH /api/notifications/read
```

Socket.IO: connect with `auth: { token }`. Events: `notification`, `seat:update`, `session:ended`, `subscription:activated`, `payment:created`.

## How the timer works

`expiresAt` is stored on the session when it starts. A sweeper checks every 15 s, sends the
15/5-minute warnings and closes expired sessions, so nothing depends on the browser. Daily limits
use `LIBRARY_TZ` (or the machine timezone) rather than the hosting provider's timezone.

## Security

- bcrypt passwords, 1-day JWTs, server-side role checks, logout token revocation (`tokenVersion`).
- CORS allow-list, Helmet headers, rate limits on API/auth, zod validation on every write.
- No free plan activation — a payment must be confirmed before a plan becomes active.
- `DEMO_PAYMENTS` is on by default only when `NODE_ENV !== 'production'`, and is ignored in production. It lets the member confirm their own pending request locally; every confirmation is still recorded in `AuditLog`.
- All admin mutations are recorded in `AuditLog`.
