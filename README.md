# 🚀 Bulk Email Sender - React + TypeScript Frontend Migration Project

This project contains the migrated, optimized, production-grade frontend for the Bulk Email Sender, transitioned from the legacy vanilla HTML/CSS/JS frontend to a **React + TypeScript + Vite** Single Page Application (SPA), connected with the existing **Hono (Bun runtime)** backend API.

---

## 📋 Architecture & Tech Stack

The application has been separated into a clean client-server architecture:

```
┌─────────────────────────────────┐
│        React Frontend SPA       │  (Vite Dev Port 5173 / Production Build)
│   (TypeScript, Glassmorphic CSS)│
└────────────────┬────────────────┘
                 │
                 │ HTTP Requests (/auth, /send, etc.)
                 ▼
┌─────────────────────────────────┐
│        Hono Backend API         │  (Bun Runtime, Port 3000)
│   (Nodemailer, SQLite, Argon2)  │
└─────────────────────────────────┘
```

### Stack Details
- **Backend**: Hono API serving strictly JSON responses (Bun runtime)
- **Frontend**: React 19, TypeScript, Vite, Vanilla CSS Design System, TanStack Query
- **Database**: SQLite (via Bun `sqlite`)
- **Authentication**: Secure password hashing with Argon2, session tokens managed in HTTP cookies/Authorization headers.
- **Email Dispatch**: Nodemailer with custom SMTP profile parameters and throttling.

---

## 📂 Project Directory Structure

```
.
├── src/                    # Hono Backend Source Code
│   ├── routes/             # Backend API Endpoints (auth, config, send, reports, etc.)
│   ├── middleware/         # Session authentication guards
│   ├── services/           # DB, Email, Scheduler, Logs, and Batch runners
│   ├── app.ts              # Hono entry point (no longer serves static html/css files)
│   └── types.ts            # Shared typescript type definitions
├── frontend/               # React Frontend SPA Source Code
│   ├── src/
│   │   ├── assets/         # Project logos and image placeholders
│   │   ├── components/     # Reusable components (Navbar, ActiveDashboard, etc.)
│   │   ├── context/        # Session and Authentication state wrappers
│   │   ├── views/          # Tabs and Views (ComposeView, ReportsView, ConfigsView)
│   │   ├── App.tsx         # Main router layout
│   │   ├── index.css       # Premium custom Glassmorphic CSS design system
│   │   └── main.tsx        # React client entry point
│   ├── vite.config.ts      # Vite dev settings with backend API proxy mapping
│   └── package.json        # Frontend node packages
├── data/                   # SQLite database directory (created on startup)
├── uploads/                # Recipient spreadsheet attachments
└── logs/                   # System logging folder
```

---

## 🚀 Setup & Execution Instructions

Ensure you have [Bun](https://bun.sh/) installed locally on your machine.

### 1. Environment Configuration

Create a `.env` file in the root directory (you can copy `.env.example`):
```bash
PORT=3000
# Optional: Setup a fallback global SMTP sender
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-gmail-app-password
FROM_EMAIL=your-email@gmail.com
FROM_NAME="Campaign Admin"
```

### 2. Run the Hono Backend

From the project root:
```bash
# Install backend dependencies
bun install

# Start backend server in watch mode (Runs on http://localhost:3000)
bun run dev
```

### 3. Run the React Frontend

From the `frontend/` directory:
```bash
cd frontend

# Install client packages
npm install

# Start Vite React server (Runs on http://localhost:5173 with proxy configuration)
npm run dev
```

Open your browser and navigate to **`http://localhost:5173`** to access the dashboard.

To compile the React SPA for production deployment:
```bash
npm run build
```

---

## 📡 API Documentation

All API calls are authenticated using the `session_token` cookie or `Authorization: Bearer <token>` header.

### 🔐 Authentication Endpoints
- `POST /auth/register` - Create a new user account. Body: `{ email, name, password }`
- `POST /auth/login` - Authenticate credentials and establish session. Body: `{ email, password }`
- `POST /auth/logout` - Invalidate active session token.
- `GET /auth/me` - Retrieve current session's user payload.
- `GET /user/info` - Get user profile details (id, email, name).

### ⚙️ SMTP Configurations
- `GET /config/smtp` - Retrieve list of all SMTP servers created by the user and the default profile.
- `POST /config/smtp` - Create a new SMTP server config. Body: `{ name, host, port, secure, user, pass, fromEmail, fromName, isDefault }`
- `PUT /config/smtp/:id` - Update existing configuration details.
- `DELETE /config/smtp/:id` - Remove SMTP profile.
- `POST /config/smtp/:id/default` - Set selected configuration as default sender.
- `POST /config/smtp/test` - Dry run test SMTP credentials without saving.

### 📧 Email Operations
- `POST /send` - Create and dispatch campaign. Accepts `multipart/form-data` containing:
  - `configId`, `subject`, `htmlContent`, `delay`
  - `excelFile` (Recipient spreadsheet, parsed in background)
  - `useBatch`, `batchSize`, `batchDelay`, `emailDelay` (Batch settings)
  - `scheduleEmail`, `scheduledTime`, `notifyEmail`, `notifyBrowser` (Schedule settings)
  - `emailRangeStart`, `emailRangeCount` (Custom slice boundary)
- `POST /parse-excel` - Upload and retrieve spreadsheet validation preview. Body: `multipart/form-data` containing `excelFile`. Returns parsed counts and first 5 contact previews.
- `GET /scheduled-jobs` - Get upcoming campaign queues.
- `DELETE /scheduled-jobs/:id` - Revoke scheduled campaign task.

### 📊 Batch Jobs Monitoring
- `GET /batch-status` - Check current execution parameters of active campaigns.
- `POST /batch-pause` - Pause currently executing email dispatch batch.
- `POST /batch-resume` - Resume paused email dispatch batch.
- `DELETE /batch-cancel` - Abort batch job execution.

### 📈 Delivery Logs & Reports
- `GET /report` - Fetch transmission logs and total stats.
- `GET /report/export/csv` - Stream delivery logs compiled as CSV download.
- `GET /report/export/json` - Stream delivery logs compiled as JSON file.
- `DELETE /report/clear` - Flush the transmission history tables.
