# CampusDocFlow

<<<<<<< HEAD
AI-assisted document intake and verification workflow for colleges, scholarship offices and institutions.

> **Current status:** hackathon/demo build. It is not safe for real applicant records or public production deployment. AI output is advisory and a human reviewer makes every final decision.

## Requirements

- Node.js 20.19+ (Node 22+ recommended) and npm
- Optional: Gemini API key for AI extraction

## Run locally on Windows (PowerShell)

Terminal 1:
=======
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
>>>>>>> 799140aa3947721a323e31735a14ee75f0b5d64e

```powershell
cd backend
npm install
<<<<<<< HEAD
copy .env.example .env
npm run dev
```

Terminal 2:
=======
copy .env.example .env   # first time only
npm run dev
```

In a second terminal:
>>>>>>> 799140aa3947721a323e31735a14ee75f0b5d64e

```powershell
cd frontend
npm install
npm run dev
```

<<<<<<< HEAD
Open http://localhost:5173. Vite proxies `/api` requests to `http://127.0.0.1:4000`, so the frontend no longer hardcodes a backend host. The backend binds to localhost by default.

## Run checks
=======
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
>>>>>>> 799140aa3947721a323e31735a14ee75f0b5d64e

From `backend`:

```powershell
<<<<<<< HEAD
npm run check
npm test
```

From `frontend`:

```powershell
npm run build
```

## Gemini extraction

1. Create an API key in Google AI Studio.
2. In `backend/.env`, set `AI_PROVIDER=gemini`, `GEMINI_API_KEY=...`, and optionally `GEMINI_MODEL` to a model available to your API key.
3. Restart the backend and check `http://localhost:4000/api/health`.

Gemini currently extracts document type, applicant name, date of birth and father's name from supported PDF/JPEG/PNG files. It returns page/quote/confidence evidence when available. Model output must be checked against the original document. Use synthetic/sample documents during development; do not upload real identity or financial documents to an unreviewed demo.

## What the current build does

- Create and list applications
- Upload PDF, JPG and PNG files (12 MB default maximum)
- Validate file signatures for PDF/JPEG/PNG rather than trusting only the browser MIME type
- Identify exact duplicates by SHA-256 across applications and within an upload batch
- Configure required document categories and compared fields per workflow
- Run mock filename-based checks or Gemini extraction
- Generate an evidence-oriented report with `pass`, `fail` or `uncertain` automated-check outcomes
- Record a human reviewer decision
- Serve uploaded documents through an API route instead of exposing the uploads folder as a public static directory

A `pass` means only that the configured automated checks passed. It does **not** prove the document is genuine or issuer-authenticated. A mismatch or duplicate is a review signal, not an automatic rejection.

## Important limitations still open

1. **Authentication and authorization:** no user login, reviewer/admin roles, password/session management or institution-level tenant isolation is implemented. The API deliberately refuses non-health API requests when `NODE_ENV=production`; do not remove this guard until proper authentication and authorization are added.
2. **Database:** the demo persists to local JSON files. `database/schema.sql` is a starting Supabase/PostgreSQL schema only; the backend does not connect to Supabase.
3. **Document formats:** PDF/JPEG/PNG only. DOCX, HEIC and other formats need a conversion/extraction pipeline before they can be accepted safely.
4. **Authenticity:** no issuer API, digital-signature validation or trusted-source verification is implemented.
5. **OCR/extraction quality:** Gemini extraction needs a representative test set, measured field-level accuracy, confidence calibration and human review. Mock mode uses filenames and is not document-content verification.
6. **Operations:** no antivirus scanning, malware sandbox, rate limiting, background job queue, retention/deletion workflow, backups or monitoring.
7. **Testing:** included tests cover report-status and duplicate helper logic; full API/UI integration tests and end-to-end tests are still required.

Before using real applicant data, implement authentication, institution-scoped authorization, private object storage, encryption/retention controls, a real database connection, security review and privacy/legal review.

## Sign in (required)

In `backend`, create one account per role. You are asked for a password.

```powershell
npm run create-user -- admin@example.com admin "Example College"
npm run create-user -- reviewer@example.com reviewer "Example College"
npm run create-user -- operator@example.com operator "Example College"
```

Operators create applications and upload. Reviewers decide. Admins can do both and edit workflows. Each institution sees only its own records. Sessions last 8 hours and end when the backend restarts. Run tests with `npm test` in `backend`.

## Registration and password reset

Fill `SMTP_*` and `OTP_SECRET` in `backend/.env` (never commit it), then restart. For Gmail use `smtp.gmail.com`, port 587, `SMTP_SECURE=false` and an app password. New accounts verify their email, then wait for approval:

```powershell
npm run approve-user                      # list waiting accounts
npm run approve-user -- person@example.com operator
```

Approve only people you know belong to that institution.
=======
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
>>>>>>> 799140aa3947721a323e31735a14ee75f0b5d64e
