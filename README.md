# CampusDocFlow

AI-assisted document intake and verification for colleges, scholarship offices and other institutions. Built for the HyperLearningTech Hackathon, problem **HLT-AUT-31: Document Intake and Verification Queue**.

AI reads and checks documents. **A human reviewer makes every final decision.**

> Status: hackathon build. Use sample documents, not real applicant records.

## Features

- Email sign-up with a six-digit code, sign in, and password reset
- Admin, Reviewer and Operator roles, with each institution's records kept separate
- PDF, JPG and PNG upload with file-signature checks
- Gemini reads each document: type, printed information, key fields, subject marks
- Checks for missing documents and fields, dates and expiry, marks, mismatched details and duplicates
- Configurable required documents, minimum percentage and maximum family income
- Evidence-based report (Pass, Fail or Uncertain) with PDF download

## How it works

Upload → file validation → AI reading → rule checks → cross-document comparison → eligibility → report → human decision

In Gemini mode, verification starts automatically after upload. You can also click **Run verification**.

## Tech stack

React, Vite and Tailwind CSS · Node.js and Express · PostgreSQL/Supabase (or local JSON files) · Google Gemini

## Setup (Windows PowerShell)

You need Node.js 20.19 or newer.

```powershell
cd backend
npm install
copy .env.example .env   # first time only
npm run dev
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5175. The API runs on http://localhost:4000.

## Configuration (`backend/.env`)

| Variable | Purpose |
|---|---|
| `AI_PROVIDER` | `gemini` for real reading, `mock` for file-name checks only |
| `GEMINI_API_KEY` | Your Google AI Studio key |
| `GEMINI_MODEL` | For example `gemini-helium` |
| `DATABASE_URL` | Supabase/PostgreSQL connection string. Empty uses local files |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | Private file storage. Empty uses a local folder |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Email for codes |
| `OTP_SECRET` | Random text, 16 characters or more |
| `MAX_FILE_MB` | Upload size limit (default 12) |

Never put real values in `.env.example`, and never commit `.env`. Restart the backend after changing it.

Check the mode at http://localhost:4000/api/health. Test your key with:

```powershell
npm run check-ai -- "C:\path\to\sample.pdf"
```

## First administrator

From `backend`:

```powershell
npm run create-user -- you@example.com "Example College" "Your Name"
npm run approve-user -- you@example.com admin
```

## Roles

| Action | Admin | Reviewer | Operator |
|---|:-:|:-:|:-:|
| Create applications, upload or remove documents | Yes | No | Yes |
| Run verification, view reports | Yes | Yes | Yes |
| Approve, reject, request information | Yes | Yes | No |
| Edit workflows, delete applications | Yes | No | No |

People registering under an existing institution wait for approval: `npm run approve-user -- person@example.com reviewer`. The first person to register a new institution gets in at once as an operator.

## Main API routes

All except health and the sign-in/sign-up routes need a session.

| Method | Route |
|---|---|
| GET | `/api/health` |
| POST | `/api/auth/register`, `verify-email`, `resend`, `login`, `logout`, `forgot`, `verify-reset`, `reset` |
| GET, POST | `/api/applications` |
| GET, DELETE | `/api/applications/:id` |
| POST | `/api/applications/:id/documents`, `verify`, `decision` |
| GET | `/api/applications/:id/report`, `report.pdf` |
| GET, PUT | `/api/workflows`, `/api/workflows/:name` |
| GET | `/api/documents/:id`, `/api/documents/:id/file` |

## Testing

```powershell
cd backend
npm test
cd ..\frontend
npm run build
```

## Limitations

- Document authenticity is **not** verified. There is no issuer, QR or digital-signature check.
- AI can misread. Compare results with the original. Accuracy has not been measured on a labelled dataset.
- DOCX is not supported, and there is no separate OCR step.
- Non-Latin text shows as `?` in PDF reports.
- No antivirus scanning, background job queue, monitoring or deployment setup.
