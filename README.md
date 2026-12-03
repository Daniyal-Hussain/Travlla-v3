# TourNaure — MERN Travel & Expedition Platform

Production-ready full-stack MERN (MongoDB, Express, React, Node.js) travel booking, destination discovery, and operations portal built for **TourNaure**.

## Industrial Project Structure

```text
├── public/                 # Static assets & uploaded expedition gallery media
├── src/                    # React 19 + TypeScript + Tailwind CSS frontend
│   ├── components/         # Reusable UI sections, Navbar, Footer, Logo
│   ├── lib/                # API clients, social links, shared utilities
│   ├── pages/              # Public pages & Admin Portal (/admin, /admin/login)
│   └── types/              # Frontend TypeScript interfaces
├── server/                 # Modular Express + Mongoose MongoDB backend
│   ├── config/             # Environment loader (env.ts) & MongoDB connection (database.ts)
│   ├── controllers/        # Route business logic (public & admin controllers)
│   ├── middleware/         # JWT + cookie auth, NoSQL sanitization, ObjectId & error handlers
│   ├── models/             # Dedicated Mongoose schema & model per domain collection
│   ├── routes/             # REST API router modules (/api/*, /api/admin/*)
│   ├── seeds/              # Idempotent MongoDB starter data & owner admin bootstrap
│   └── services/           # Nodemailer SMTP email delivery & notification service
├── server.ts               # Application entry point & graceful shutdown
├── Dockerfile              # Multi-stage production container build
├── render.yaml             # Blueprint for direct GitHub deployment on Render
├── tsconfig.json           # Frontend TypeScript configuration
└── tsconfig.server.json    # Strict server TypeScript configuration
```

## MongoDB Collections

All persistence runs exclusively on **MongoDB** via Mongoose (`server/models/`):
- `destinations`, `tours`, `services`, `tourguides`, `blogposts`, `testimonials`, `pricingplans`, `faqitems`, `galleryitems`
- `bookings`, `enquiries`, `newslettersubscribers`
- `adminusers`, `mailsettings`, `emaillogs`

## Local Development

```bash
npm install
npm run dev
```

When `MONGODB_URI` is not set locally, the server automatically starts an embedded MongoDB instance for development. In production, configure `MONGODB_URI` (e.g., MongoDB Atlas) for persistent cloud storage.

## Direct GitHub Hosting Setup (Render / Railway / Cloud Run)

1. Push this repository to GitHub.
2. Connect the GitHub repo to your hosting platform (**Render** auto-detects `render.yaml`, or **Railway / Docker / Cloud Run** uses `Dockerfile` or `npm install && npm run build` + `npm start`).
3. Configure these environment variables on your host:
   - `MONGODB_URI` — MongoDB Atlas connection string (`mongodb+srv://...`)
   - `MONGODB_DB_NAME` — `tournaure`
   - `JWT_SECRET` — Strong random string (auto-generated on Render via `render.yaml`)
   - `ADMIN_EMAIL` — `gbtournature@gmail.com`
   - `ADMIN_PASSWORD` — Your chosen admin login password
   - `SMTP_HOST` — `smtp.gmail.com`
   - `SMTP_PORT` — `465`
   - `SMTP_SECURE` — `true`
   - `SMTP_USER` — `gbtournature@gmail.com`
   - `SMTP_PASS` — 16-character Gmail App Password (from Google Account → Security → App passwords)
   - `ADMIN_NOTIFICATION_EMAIL` — `gbtournature@gmail.com`
4. Verify live health after deployment: `GET /api/health`.
