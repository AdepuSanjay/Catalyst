# Zero-Login NAAC / NBA Accreditation Evidence Agent

A deterministic (zero-AI) MERN + Meta WhatsApp Cloud API system for collecting, organising, checking, and verifying college accreditation evidence for **NAAC**, **NBA (programme-specific)**, and **NIRF**.

- **Faculty ("Zero-Login")**: Never log into a portal. They message the college's WhatsApp number, pick an activity type, enter details, send circulars/photos/attendance sheets, and tap each document type.
- **Coordinators, HODs, Principal & Admin**: Log into the React dashboard to track readiness, inspect private Cloudinary files via signed links, approve/return evidence, manage faculty & checklists, and export Excel/PDF reports.

---

## Project Structure

```text
zero-login-accreditation-agent/
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── config/        # MongoDB, Cloudinary private/signed URLs, constants
│       ├── middleware/    # JWT authentication & RBAC authorization
│       ├── models/        # faculty, users, activityTypes, activities, evidence, sessions, reviews, unknownNumbers, processedMessages
│       ├── services/      # whatsappApi.js (live Meta Cloud API), botEngine.js (state machine), reportService.js (ExcelJS + PDFKit)
│       ├── jobs/          # reminderJob.js (node-cron with 24h window + Meta template fallback)
│       ├── routes/        # /webhook, /api/auth, /api/activities, /api/faculty, /api/activity-types, /api/reports, /api/users
│       ├── seed.js        # TKRCET seed script (all 5 roles, faculty, 5 checklists, sample records)
│       └── server.js
└── frontend/
    ├── .env.example
    ├── package.json
    └── src/
        ├── api/           # Axios client with JWT interceptor
        ├── context/       # AuthContext with RBAC helpers
        ├── components/    # Layout, StatusBadge, SkeletonBlock, ActivityDetailDrawer
        └── pages/         # Overview, Evidence List, Review Queue, Missing Docs, Department Status, Faculty, Checklists, Reports, Login
```

---

## Quick Start (Local / Termux / Server)

### 1. Backend Setup

```bash
cd backend
cp .env.example .env
# Edit .env with your MongoDB URI, JWT_SECRET, Cloudinary keys, and Meta WhatsApp Cloud API credentials
npm install
npm run seed
npm run dev
```

The Express API and WhatsApp webhook start on `http://localhost:5000`.

### 2. Frontend Setup

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 3. Default Seeded Dashboard Logins

All seeded accounts use password **`Admin@123`** (change before production):

| Role | Email | Scope |
| :--- | :--- | :--- |
| **Admin** | `admin@tkrcet.ac.in` | Full access (Faculty, Checklists, Users, Reviews, Reports) |
| **IQAC Coordinator** | `iqac@tkrcet.ac.in` | Institutional NAAC/NIRF review, checklists, reminders, reports |
| **NBA Coordinator** | `nba.cse@tkrcet.ac.in` | Programme-scoped (`CSE`) NBA review & reminders |
| **HOD (CSD)** | `hod.csd@tkrcet.ac.in` | Department-scoped (`CSD`) monitoring & reports |
| **Principal** | `principal@tkrcet.ac.in` | Institution-wide read-only overview & reports |

---

## Live Meta WhatsApp Cloud API Setup

1. Create a Meta App with the **WhatsApp** product in [Meta for Developers](https://developers.facebook.com/).
2. Copy your **Permanent Access Token**, **Phone Number ID**, and **App Secret** into `backend/.env`.
3. Expose port `5000` over HTTPS (using `cloudflared tunnel`, `ngrok`, or by deploying `backend/` to Render/Railway).
4. In Meta WhatsApp Configuration → **Webhook**:
   - **Callback URL**: `https://<your-domain>/webhook`
   - **Verify Token**: must match `WHATSAPP_VERIFY_TOKEN` in `backend/.env`
   - Subscribe to the **`messages`** webhook field.
5. Create a Meta-approved utility template named `accreditation_missing_docs_reminder` (or update `WHATSAPP_TEMPLATE_REMINDER` in `.env`) with 3 body parameters: `{{1}}` Faculty Name, `{{2}}` Activity Title, `{{3}}` Missing Documents. This is automatically used by `node-cron` when a faculty member's last message is older than 24 hours.

## Cloudinary Private Storage Setup

- Every WhatsApp media file is uploaded with `type: 'authenticated'` under `<academicYear>/<department>/<activityId>/`.
- Dashboard users view files via short-lived signed URLs (`CLOUDINARY_SIGNED_URL_TTL_SECONDS=900`).
- Make sure your Cloudinary account allows authenticated delivery (enabled by default on standard Cloudinary plans).
# Catalyst
