const { ACTIVITY_STATUSES } = require('../config/constants');

/**
 * Normalize a phone number to E.164 digits only (no leading '+', spaces, or dashes).
 * Defaults 10-digit Indian mobile numbers to '91' prefix.
 */
function normalizeWhatsappNumber(input) {
  const digits = String(input || '').replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

/**
 * Deterministic rule engine for missing-document detection (no AI).
 * - Compares uploaded Evidence docTypes + faculty N/A exclusions against requiredDocs.
 * - Enforces Section 11: "A photograph alone does not prove that a criterion is met."
 */
function evaluateActivityCompleteness(activity, activityType, evidenceList) {
  const requiredDocs = (activityType?.requiredDocs || []).map((d) => d.trim());
  const uploadedSet = new Set(
    (evidenceList || []).map((e) => String(e.docType || '').trim().toLowerCase())
  );
  const naMap = new Map(
    (activity?.naExclusions || []).map((x) => [
      String(x.docType || '').trim().toLowerCase(),
      x.reason,
    ])
  );

  const missingDocs = [];
  const satisfiedDocs = [];

  for (const reqDoc of requiredDocs) {
    const key = reqDoc.toLowerCase();
    if (uploadedSet.has(key)) {
      satisfiedDocs.push({ docType: reqDoc, status: 'UPLOADED' });
    } else if (naMap.has(key)) {
      satisfiedDocs.push({
        docType: reqDoc,
        status: 'NOT_APPLICABLE',
        reason: naMap.get(key),
      });
    } else {
      missingDocs.push(reqDoc);
    }
  }

  // Section 11 guard: A photograph alone does not prove that a criterion is met.
  const uploadedTypes = Array.from(uploadedSet);
  const onlyPhotosUploaded =
    uploadedTypes.length > 0 &&
    uploadedTypes.every((t) => t.includes('photo') || t.includes('image'));

  const hasNonPhotoProof = uploadedTypes.some(
    (t) => !t.includes('photo') && !t.includes('image')
  );

  const photoOnlyWarning =
    onlyPhotosUploaded && !hasNonPhotoProof
      ? 'A photograph alone does not prove that a criterion is met. Upload at least one supporting document (circular, report, attendance, or official record).'
      : null;

  const isComplete = missingDocs.length === 0 && !photoOnlyWarning;

  return {
    requiredDocs,
    missingDocs,
    satisfiedDocs,
    uploadedCount: (evidenceList || []).length,
    photoOnlyWarning,
    isComplete,
    recommendedStatus: isComplete
      ? ACTIVITY_STATUSES.PENDING_REVIEW
      : ACTIVITY_STATUSES.MISSING_DOCUMENTS,
  };
}

/**
 * Filter criteria applicable to a specific activity's department/programme.
 * Keeps NAAC and programme-specific NBA mappings strictly separate.
 */
function getApplicableCriteria(activityType, department) {
  if (!activityType || !activityType.criteria) {
    return { naac: [], nba: [], nirf: [] };
  }
  const deptUpper = String(department || '').toUpperCase();
  const nbaMatches = (activityType.criteria.nba || []).filter((item) => {
    const prog = String(item.programme || '').toUpperCase();
    return prog === 'ALL' || prog === deptUpper;
  });

  return {
    naac: activityType.criteria.naac || [],
    nba: nbaMatches,
    nirf: activityType.criteria.nirf || [],
  };
}

module.exports = {
  normalizeWhatsappNumber,
  evaluateActivityCompleteness,
  getApplicableCriteria,
};
