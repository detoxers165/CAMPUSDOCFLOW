// Overall result describes automated checks only; it never proves authenticity.
export function overallResult(checks) {
  if (checks.some((check) => check.result === 'fail')) return 'fail';
  if (checks.some((check) => check.result === 'uncertain')) return 'uncertain';
  return 'pass';
}

export function isDuplicateAcrossApplications(applications, currentApplicationId, sha256, batchHashes = []) {
  const existsInSavedApplication = applications.some((application) =>
    application.documents?.some((document) => document.sha256 === sha256)
  );
  return existsInSavedApplication || batchHashes.includes(sha256);
}
