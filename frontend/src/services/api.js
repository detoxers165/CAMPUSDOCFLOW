// CampusDocFlow API client + normalizers + fallback demo dataset

const API_BASE = '/api'

export const VERIFICATION_STEPS = [
  'Documents uploaded',
  'Reading documents',
  'Field extraction',
  'Cross-document check',
  'Institution rules',
  'AI report ready',
]

export const MONTHLY_ACTIVITY = [
  { label: 'Jul 2026', value: 84 },
  { label: 'Aug 2026', value: 132 },
  { label: 'Sep 2026', value: 176 },
  { label: 'Oct 2026', value: 148 },
  { label: 'Nov 2026', value: 191 },
  { label: 'Dec 2026', value: 163 },
]

const STATUS_FROM_API = {
  draft: 'Draft',
  submitted: 'Submitted',
  ready_for_review: 'Ready for Review',
  approved: 'Approved',
  rejected: 'Rejected',
  request_information: 'Needs Information',
}

const CHECK_FROM_API = {
  pass: 'Passed',
  fail: 'Failed',
  uncertain: 'Uncertain',
}

const WORKFLOW_LABELS = {
  admission: 'Admission',
  scholarship: 'Scholarship',
  onboarding: 'Employment',
  general: 'General',
}

const EXTRACTED_FIELD_LABELS = {
  name: 'Applicant name',
  dateOfBirth: 'Date of birth',
  fatherName: "Father's name",
  motherName: "Mother's name",
  gender: 'Gender',
  rollNumber: 'Roll number',
  board: 'Board / University',
  examination: 'Examination',
  passingYear: 'Passing year',
  marksObtained: 'Marks obtained',
  marksMaximum: 'Maximum marks',
  percentage: 'Percentage',
  cgpa: 'CGPA',
  annualIncome: 'Annual income',
  certificateNumber: 'Certificate number',
  issuingAuthority: 'Issuing authority',
  issueDate: 'Issue date',
  validUntil: 'Valid until',
  category: 'Category',
  bankName: 'Bank name',
  ifsc: 'IFSC code',
}

export function normalizeBackendApp(raw) {
  const docs = (raw.documents || []).map(d => {
    const extFields = d.extractedFields || d.extraction?.fields || {}
    const parsedFields = Object.entries(extFields)
      .filter(([, v]) => v && v.value)
      .map(([key, v]) => ({
        label: EXTRACTED_FIELD_LABELS[key] || key,
        value: v.value,
        confidence:
          typeof v.confidence === 'number'
            ? Math.round(v.confidence * 100)
            : v.confidence === 'high'
              ? 96
              : v.confidence === 'low'
                ? 68
                : 85,
        page: v.page || 1,
        quote: v.quote || '',
      }))

    if (!parsedFields.length) {
      parsedFields.push(
        { label: 'Document file', value: d.name, confidence: 99, page: 1 },
        { label: 'Detected category', value: d.documentType || 'Not classified', confidence: 85, page: 1 }
      )
    }

    return {
      id: d.id,
      name: d.documentType
        ? d.documentType.charAt(0).toUpperCase() + d.documentType.slice(1)
        : d.name.replace(/\.[^.]+$/, ''),
      file: d.name,
      mimeType: d.mimeType,
      fileUrl: `${API_BASE}/documents/${d.id}/file`,
      aiType: d.documentType,
      summary: d.extraction?.summary || '',
      allFields: d.extraction?.allFields || [],
      subjects: d.extraction?.subjects || [],
      aiError: d.extraction?.error || '',
      format: d.mimeType === 'application/pdf' ? 'PDF · Gemini API' : 'Image · Gemini Vision',
      hash: d.sha256 || '',
      size: `${Math.max(1, Math.round((d.size || 1024) / 1024))} KB`,
      duplicate: Boolean(d.duplicate),
      extractionError: d.extraction?.error || '',
      fields: parsedFields,
    }
  })

  const checks = (raw.report?.checks || []).map((c, idx) => ({
    id: `chk-${raw.id}-${idx}`,
    name: c.name,
    status: CHECK_FROM_API[c.result] || 'Not Verified',
    detail: c.detail + (c.evidence?.length ? ` (${c.evidence.join(' | ')})` : ''),
  }))

  if (!checks.length) {
    checks.push({
      id: `chk-${raw.id}-pending`,
      name: 'AI Verification pending',
      status: 'Not Verified',
      detail: 'Run verification to generate a report.',
    })
  }

  return {
    id: raw.id,
    displayId: raw.referenceNumber || raw.id.slice(0, 8).toUpperCase(),
    name: raw.applicantName,
    email: raw.email,
    type: WORKFLOW_LABELS[raw.workflow] || raw.workflow || 'Admission',
    workflow: raw.workflow || 'admission',
    date: (raw.createdAt || new Date().toISOString()).slice(0, 10),
    reviewer: raw.review?.reviewedBy || 'Unassigned',
    status: STATUS_FROM_API[raw.status] || raw.status || 'Draft',
    rawStatus: raw.status,
    priority: raw.status === 'ready_for_review' || raw.status === 'request_information' ? 'High' : 'Normal',
    aiVerified: Boolean(raw.report),
    aiSummary:
      raw.report?.summary ||
      'Uploaded to CampusDocFlow backend. Click Run AI Verification to inspect documents.',
    docs,
    checks,
    history: (raw.history || []).map(h => ({
      at: (h.at || '').replace('T', ' ').slice(0, 16),
      actor: h.by || 'System',
      action: h.action,
    })),
  }
}

async function apiJson(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`)
    err.status = res.status
    throw err
  }
  return data
}

export const authApi = {
  me: () => apiJson('/auth/me'),
  status: () => apiJson('/auth/status'),
  logout: () => apiJson('/auth/logout', { method: 'POST' }),
  getUsers: () => apiJson('/auth/users'),
  post: (action, body) =>
    apiJson(`/auth/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
}

export const backendApi = {
  health: () => apiJson('/health'),
  getApplications: () => apiJson('/applications'),
  createApplication: payload =>
    apiJson('/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  uploadDocuments: (appId, files) => {
    const fd = new FormData()
    files.forEach(f => fd.append('documents', f))
    return apiJson(`/applications/${appId}/documents`, { method: 'POST', body: fd })
  },
  verifyApplication: appId => apiJson(`/applications/${appId}/verify`, { method: 'POST' }),
  decideApplication: (appId, decision, comments = '') =>
    apiJson(`/applications/${appId}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, comments }),
    }),
  deleteApplication: appId => apiJson(`/applications/${appId}`, { method: 'DELETE' }),
  deleteDocument: (appId, docId) => apiJson(`/applications/${appId}/documents/${docId}`, { method: 'DELETE' }),
  getWorkflows: () => apiJson('/workflows'),
  saveWorkflow: (name, rule) =>
    apiJson(`/workflows/${name}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rule),
    }),
}

// Offline Demo Dataset (when backend is not running or user chooses Demo Mode)
export const INITIAL_APPLICATIONS = [
  {
    id: 'CDF-2041',
    displayId: 'CDF-2041',
    name: 'Rahul Sharma',
    email: 'rahul.sharma@example.edu',
    type: 'Scholarship',
    workflow: 'scholarship',
    date: '2026-12-21',
    reviewer: 'Priya Nair',
    status: 'Ready for Review',
    priority: 'High',
    aiVerified: true,
    aiSummary:
      'All 3 documents parsed via Gemini API. Name and category match across uploads; annual income is within the ₹2,50,000 institutional ceiling. Issuer registry check remains unlinked.',
    docs: [
      {
        id: 'doc-2041-1',
        name: 'Income certificate',
        file: 'income.pdf',
        format: 'PDF · Gemini API',
        hash: 'sha256:9f82a1-income-rahul',
        size: '412 KB',
        fields: [
          { label: 'Applicant name', value: 'Rahul Sharma', confidence: 98, page: 1 },
          { label: 'Annual income', value: '₹1,80,000', confidence: 94, page: 1 },
          { label: 'Issue date', value: '12/08/2026', confidence: 91, page: 1 },
        ],
      },
      {
        id: 'doc-2041-2',
        name: 'Marksheet',
        file: 'marksheet.pdf',
        format: 'PDF · Gemini API',
        hash: 'sha256:4c19b2-marks-rahul',
        size: '628 KB',
        fields: [
          { label: 'Applicant name', value: 'Rahul Sharma', confidence: 97, page: 1 },
          { label: 'Percentage', value: '82.4%', confidence: 89, page: 1 },
          { label: 'Academic term', value: 'Sem VI · 2026', confidence: 93, page: 1 },
        ],
      },
      {
        id: 'doc-2041-3',
        name: 'Identity proof',
        file: 'identity.jpg',
        format: 'Image · Gemini Vision',
        hash: 'sha256:7d31e4-id-rahul',
        size: '284 KB',
        fields: [
          { label: 'Applicant name', value: 'Rahul Sharma', confidence: 96, page: 1 },
          { label: 'ID number', value: 'XXXX-XXXX-4912', confidence: 95, page: 1 },
        ],
      },
    ],
    checks: [
      {
        id: 'chk-1',
        name: 'Duplicate upload detection',
        status: 'Passed',
        detail: 'No identical file hashes found in prior submissions.',
      },
      {
        id: 'chk-2',
        name: 'Name comparison',
        status: 'Passed',
        detail: '“Rahul Sharma” matches across all three documents.',
      },
      {
        id: 'chk-3',
        name: 'Income eligibility',
        status: 'Passed',
        detail: '₹1,80,000 is within the ₹2,50,000 scholarship limit.',
      },
      {
        id: 'chk-4',
        name: 'Issuer authenticity',
        status: 'Uncertain',
        detail: 'No external issuer API connected yet. Manual look-up recommended.',
      },
    ],
    history: [
      { at: '2026-12-21 10:12', actor: 'System', action: 'Uploaded 3 files (income.pdf, marksheet.pdf, identity.jpg)' },
      { at: '2026-12-21 10:13', actor: 'Gemini AI Agent', action: 'Completed automated cross-document verification' },
    ],
  },
  {
    id: 'CDF-2036',
    displayId: 'CDF-2036',
    name: 'Gurpreet Kaur',
    email: 'gurpreet.kaur@example.edu',
    type: 'Scholarship',
    workflow: 'scholarship',
    date: '2026-12-16',
    reviewer: 'Unassigned',
    status: 'Submitted',
    priority: 'High',
    aiVerified: false,
    aiSummary: 'Awaiting AI or manual verification. Includes XLSX financial sheet queued for Microsoft MarkItDown.',
    docs: [
      {
        id: 'doc-2036-1',
        name: 'Household income sheet',
        file: 'household_finances.xlsx',
        format: 'XLSX · MarkItDown',
        hash: 'sha256:2a11c8-xlsx-gurpreet',
        size: '94 KB',
        fields: [
          { label: 'Applicant name', value: 'Gurpreet Kaur', confidence: 99, page: 1 },
          { label: 'Declared income', value: '₹2,15,000', confidence: 96, page: 1 },
        ],
      },
      {
        id: 'doc-2036-2',
        name: 'Income certificate',
        file: 'income_cert_gurpreet.pdf',
        format: 'PDF · Gemini API',
        hash: 'sha256:6b20f1-pdf-gurpreet',
        size: '510 KB',
        fields: [
          { label: 'Applicant name', value: 'Gurpreet Kaur', confidence: 95, page: 1 },
          { label: 'Certified income', value: '₹2,15,000', confidence: 92, page: 1 },
        ],
      },
    ],
    checks: [
      {
        id: 'chk-2036-1',
        name: 'AI Verification pending',
        status: 'Not Verified',
        detail: 'Click “Run verification” to convert XLSX via MarkItDown and verify with Gemini.',
      },
    ],
    history: [{ at: '2026-12-16 14:40', actor: 'System', action: 'Application submitted to queue' }],
  },
  {
    id: 'CDF-2038',
    displayId: 'CDF-2038',
    name: 'Sneha Kulkarni',
    email: 'sneha.k@example.edu',
    type: 'Employment',
    workflow: 'onboarding',
    date: '2026-12-18',
    reviewer: 'Unassigned',
    status: 'Processing',
    priority: 'Normal',
    aiVerified: false,
    aiSummary: 'Word document (.docx) and experience certificate ready for AI rule evaluation.',
    docs: [
      {
        id: 'doc-2038-1',
        name: 'Offer & profile summary',
        file: 'candidate_profile.docx',
        format: 'DOCX · MarkItDown',
        hash: 'sha256:88ac12-docx-sneha',
        size: '138 KB',
        fields: [
          { label: 'Candidate name', value: 'Sneha Kulkarni', confidence: 99, page: 1 },
          { label: 'Role applied', value: 'Research Associate', confidence: 97, page: 1 },
        ],
      },
      {
        id: 'doc-2038-2',
        name: 'Experience letter',
        file: 'experience_letter.pdf',
        format: 'PDF · Gemini API',
        hash: 'sha256:55be40-exp-sneha',
        size: '345 KB',
        fields: [
          { label: 'Candidate name', value: 'Sneha Kulkarni', confidence: 94, page: 1 },
          { label: 'Tenure', value: '24 months', confidence: 90, page: 1 },
        ],
      },
    ],
    checks: [
      {
        id: 'chk-2038-1',
        name: 'Duplicate upload detection',
        status: 'Passed',
        detail: 'No duplicate files detected.',
      },
      {
        id: 'chk-2038-2',
        name: 'Tenure rule check',
        status: 'Not Verified',
        detail: 'Pending AI verification run.',
      },
    ],
    history: [{ at: '2026-12-18 09:20', actor: 'System', action: 'Queued for MarkItDown & Gemini extraction' }],
  },
  {
    id: 'CDF-2039',
    displayId: 'CDF-2039',
    name: 'Mohammed Faiz',
    email: 'm.faiz@example.edu',
    type: 'Scholarship',
    workflow: 'scholarship',
    date: '2026-12-19',
    reviewer: 'Priya Nair',
    status: 'Needs Information',
    priority: 'High',
    aiVerified: true,
    aiSummary: 'Fee receipt is missing the registrar stamp and total tuition figure differs from admission letter.',
    docs: [
      {
        id: 'doc-2039-1',
        name: 'Tuition fee receipt',
        file: 'fee_receipt_faiz.pdf',
        format: 'PDF · Gemini API',
        hash: 'sha256:11fa02-fee-faiz',
        size: '275 KB',
        fields: [
          { label: 'Applicant name', value: 'Mohammed Faiz', confidence: 97, page: 1 },
          { label: 'Receipt amount', value: '₹42,000', confidence: 88, page: 1 },
          { label: 'Registrar stamp', value: 'Missing', confidence: 84, page: 1 },
        ],
      },
    ],
    checks: [
      {
        id: 'chk-2039-1',
        name: 'Amount cross-check',
        status: 'Failed',
        detail: 'Receipt shows ₹42,000 while fee schedule requires ₹48,500.',
      },
      {
        id: 'chk-2039-2',
        name: 'Authorized stamp presence',
        status: 'Uncertain',
        detail: 'Could not confirm official registrar seal on page 1.',
      },
    ],
    history: [
      { at: '2026-12-19 11:05', actor: 'Gemini AI Agent', action: 'Flagged amount mismatch and missing stamp' },
      { at: '2026-12-19 11:30', actor: 'Priya Nair', action: 'Requested updated signed fee receipt' },
    ],
  },
  {
    id: 'CDF-2040',
    displayId: 'CDF-2040',
    name: 'Ananya Iyer',
    email: 'ananya.iyer@example.edu',
    type: 'Admission',
    workflow: 'admission',
    date: '2026-12-20',
    reviewer: 'Arjun Mehta',
    status: 'Approved',
    priority: 'Normal',
    aiVerified: true,
    aiSummary: 'All academic and identity criteria verified with high confidence.',
    docs: [
      {
        id: 'doc-2040-1',
        name: 'Degree transcript',
        file: 'ananya_transcript.pdf',
        format: 'PDF · Gemini API',
        hash: 'sha256:71cd99-tr-ananya',
        size: '780 KB',
        fields: [
          { label: 'Applicant name', value: 'Ananya Iyer', confidence: 99, page: 1 },
          { label: 'CGPA', value: '9.12 / 10', confidence: 96, page: 1 },
        ],
      },
    ],
    checks: [
      { id: 'chk-2040-1', name: 'Minimum CGPA rule', status: 'Passed', detail: '9.12 meets ≥ 7.50 cutoff.' },
      { id: 'chk-2040-2', name: 'Document completeness', status: 'Passed', detail: 'All required PDFs attached.' },
    ],
    history: [
      { at: '2026-12-20 15:00', actor: 'Gemini AI Agent', action: 'All checks passed' },
      { at: '2026-12-20 16:12', actor: 'Arjun Mehta', action: 'Approved application' },
    ],
  },
  {
    id: 'CDF-2037',
    displayId: 'CDF-2037',
    name: 'Vikram Rathore',
    email: 'vikram.r@example.edu',
    type: 'Admission',
    workflow: 'admission',
    date: '2026-12-17',
    reviewer: 'Arjun Mehta',
    status: 'Rejected',
    priority: 'Normal',
    aiVerified: true,
    aiSummary: 'Repeated duplicate document hash detected against a previously rejected submission.',
    docs: [
      {
        id: 'doc-2037-1',
        name: 'Identity proof',
        file: 'vikram_id_duplicate.pdf',
        format: 'PDF · Gemini API',
        hash: 'sha256:00dd44-dup-vikram',
        size: '310 KB',
        fields: [{ label: 'Applicant name', value: 'Vikram Rathore', confidence: 95, page: 1 }],
      },
    ],
    checks: [
      {
        id: 'chk-2037-1',
        name: 'Duplicate upload detection',
        status: 'Failed',
        detail: 'Exact duplicate of previously flagged file from CDF-2019.',
      },
    ],
    history: [
      { at: '2026-12-17 09:42', actor: 'Gemini AI Agent', action: 'Blocked repeated duplicate PDF upload' },
      { at: '2026-12-17 10:15', actor: 'Arjun Mehta', action: 'Rejected application due to duplicate conflict' },
    ],
  },
]

export const KNOWN_DOCUMENTS = [
  {
    id: 'kd-1',
    title: 'Income Certificate',
    formats: ['PDF', 'JPG', 'PNG'],
    processor: 'Gemini API (Multimodal)',
    requiredFields: ['Applicant name', 'Annual income', 'Issue date', 'Issuing authority'],
    activeRule: 'Income ≤ ₹2,50,000 for Scholarship category',
  },
  {
    id: 'kd-2',
    title: 'Academic Marksheet / Transcript',
    formats: ['PDF', 'JPG', 'PNG'],
    processor: 'Gemini API',
    requiredFields: ['Applicant name', 'Percentage or CGPA', 'Term / Year'],
    activeRule: 'Minimum 75% or 7.5 CGPA for Merit track',
  },
  {
    id: 'kd-3',
    title: 'Identity Proof',
    formats: ['PDF', 'JPG', 'PNG'],
    processor: 'Gemini Vision',
    requiredFields: ['Applicant name', 'Masked ID number', 'Date of birth'],
    activeRule: 'Name must match across all uploaded documents',
  },
]

export const INSTITUTION_RULES = [
  {
    id: 'rule-1',
    name: 'Duplicate File & Hash Guard',
    category: 'All Applications',
    description: 'Blocks identical filename/checksum uploads across active or past submissions.',
    enabled: true,
  },
  {
    id: 'rule-2',
    name: 'Cross-Document Name Match',
    category: 'All Applications',
    description: 'Verifies applicant full name matches across PDFs and images.',
    enabled: true,
  },
  {
    id: 'rule-3',
    name: 'Scholarship Income Ceiling',
    category: 'Scholarship',
    description: 'Flags annual certified income exceeding ₹2,50,000 for human escalation.',
    enabled: true,
  },
  {
    id: 'rule-4',
    name: 'Official Seal & Signature Check',
    category: 'Scholarship & Admission',
    description: 'Marks unverified stamps as Uncertain rather than auto-rejecting.',
    enabled: true,
  },
]
