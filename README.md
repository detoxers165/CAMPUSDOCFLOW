# CampusDocFlow

AI-assisted document intake and verification workflow for colleges, scholarship offices and institutions.

> **Current status:** hackathon/demo build. It is not safe for real applicant records or public production deployment. AI output is advisory and a human reviewer makes every final decision.

## Requirements

- Node.js 20.19+ (Node 22+ recommended) and npm
- Optional: Gemini API key for AI extraction

## Run locally on Windows (PowerShell)

Terminal 1:

```powershell
cd backend
npm install
copy .env.example .env
npm run dev
```

Terminal 2:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` requests to `http://127.0.0.1:4000`, so the frontend no longer hardcodes a backend host. The backend binds to localhost by default.

## Run checks

From `backend`:

```powershell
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
