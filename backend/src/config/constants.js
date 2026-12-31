const ROLES = {
  ADMIN: 'ADMIN',
  IQAC_COORDINATOR: 'IQAC_COORDINATOR',
  NBA_COORDINATOR: 'NBA_COORDINATOR',
  HOD: 'HOD',
  PRINCIPAL: 'PRINCIPAL',
};

// Per Section 11: Only an authorised coordinator can mark evidence Verified.
const REVIEWER_ROLES = [ROLES.IQAC_COORDINATOR, ROLES.NBA_COORDINATOR, ROLES.ADMIN];

const ACTIVITY_STATUSES = {
  DRAFT: 'Draft',
  MISSING_DOCUMENTS: 'Missing Documents',
  PENDING_REVIEW: 'Pending Review',
  VERIFIED: 'Verified',
  RETURNED: 'Returned for Correction',
};

const DEPARTMENTS = [
  'CSE',
  'CSD',
  'AIML',
  'ECE',
  'EEE',
  'Mechanical',
  'Civil',
  'Physical Education',
  'Training & Placement',
  'Library',
  'Exam Cell',
  'R&D',
  'NSS',
  'Administration',
  'IQAC',
];

const BOT_STATES = {
  IDLE: 'IDLE',
  MENU: 'MENU',
  SELECT_PENDING: 'SELECT_PENDING',
  ACTIVITY_TYPE: 'ACTIVITY_TYPE',
  TITLE: 'TITLE',
  DATE: 'DATE',
  PARTICIPANTS: 'PARTICIPANTS',
  RESOURCE_PERSON: 'RESOURCE_PERSON',
  UPLOAD: 'UPLOAD',
  DOC_TYPE: 'DOC_TYPE',
  CONFIRM: 'CONFIRM',
  MISSING_ACTION: 'MISSING_ACTION',
  NA_DOC_SELECT: 'NA_DOC_SELECT',
  NA_REASON: 'NA_REASON',
};

module.exports = {
  ROLES,
  REVIEWER_ROLES,
  ACTIVITY_STATUSES,
  DEPARTMENTS,
  BOT_STATES,
};
