# LibFlow (full stack)

```
libflow/
  backend/    Express + MongoDB + Socket.IO  (http://localhost:5000)
  frontend/   React + Vite                   (http://localhost:5173)
```

## Run it

1. Start MongoDB on localhost:27017.
2. `npm run install:all`
3. Create `backend/.env` from `backend/.env.example` and set:
   - a strong random `JWT_SECRET` (e.g. `openssl rand -base64 48`)
   - a strong `ADMIN_PASSWORD` (no default is allowed)
   - `CLIENT_URL` = your frontend origin(s), comma-separated if more than one
   - optional `LIBRARY_TZ` (e.g. `Asia/Kolkata`) for daily-hour limits
4. `npm run seed` — creates the admin, plans, seats and books.
5. `npm run dev` — starts the API and website together.
6. Open http://localhost:5173.

The Vite dev server proxies `/api` and `/socket.io` to port 5000, so no CORS setup is needed locally.

## Plans and payments

There is no free activation endpoint. A member requests a package, which creates a pending payment.

- **Local/demo (default):** demo payments are enabled because `NODE_ENV` is not `production`. The member sees **“Pay & activate (demo)”**; one click creates the payment and immediately simulates the gateway confirming it. No real money is involved, and the plan activates instantly so you can test booking/seats/timers without an admin.
- **Production:** demo payments are hard-disabled even if the flag is set. Members see **“Request plan”**, an admin approves/rejects it from the **Payments** tab after receiving payment at the desk, and the member is notified live. A real gateway webhook can later call the same activation path.

Set `DEMO_PAYMENTS=false` in `backend/.env` (and rebuild the frontend after setting `VITE_DEMO_PAYMENTS=false`) if you want to test the desk/approval flow locally.

## Security notes

- Passwords are bcrypt-hashed; tokens expire after 1 day and logout revokes all of them.
- Roles and accounts are re-checked against MongoDB on every API and socket request — the client cannot grant itself admin access.
- Login/register are rate-limited, origins are allow-listed, security headers are set, and all writes are validated with zod.
- Every admin mutation is written to the **Audit Log** tab.
- For a public deploy: use HTTPS, set `NODE_ENV=production`, set `CLIENT_URL` to the deployed frontend, set `VITE_API_URL` and `VITE_SOCKET_URL` to the backend origin, then **rebuild** the frontend (Vite bakes env vars into the build).
- The backend needs a persistent host (Render/Fly/etc.) because it uses Socket.IO and a timer; Vercel serverless is not suitable for it.
