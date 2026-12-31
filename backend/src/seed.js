require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const { ROLES, ACTIVITY_STATUSES } = require('./config/constants');

const User = require('./models/User');
const Faculty = require('./models/Faculty');
const ActivityType = require('./models/ActivityType');
const Activity = require('./models/Activity');
const Evidence = require('./models/Evidence');
const Review = require('./models/Review');
const UnknownNumber = require('./models/UnknownNumber');

async function seed() {
  await connectDB();
  console.log('[Seed] Clearing existing collections...');

  await Promise.all([
    User.deleteMany({}),
    Faculty.deleteMany({}),
    ActivityType.deleteMany({}),
    Activity.deleteMany({}),
    Evidence.deleteMany({}),
    Review.deleteMany({}),
    UnknownNumber.deleteMany({}),
  ]);

  const defaultPassHash = await bcrypt.hash('Admin@123', 10);

  // 1. Seed Dashboard Users (all 5 roles from Section 5)
  const users = await User.insertMany([
    {
      name: 'System Admin',
      email: 'admin@tkrcet.ac.in',
      passwordHash: defaultPassHash,
      role: ROLES.ADMIN,
      department: 'ALL',
    },
    {
      name: 'Dr. Kavitha Rao (IQAC)',
      email: 'iqac@tkrcet.ac.in',
      passwordHash: defaultPassHash,
      role: ROLES.IQAC_COORDINATOR,
      department: 'ALL',
    },
    {
      name: 'Dr. Srinivas Reddy (NBA)',
      email: 'nba.cse@tkrcet.ac.in',
      passwordHash: defaultPassHash,
      role: ROLES.NBA_COORDINATOR,
      department: 'CSE',
    },
    {
      name: 'Dr. Ramesh Babu (HOD CSD)',
      email: 'hod.csd@tkrcet.ac.in',
      passwordHash: defaultPassHash,
      role: ROLES.HOD,
      department: 'CSD',
    },
    {
      name: 'Dr. Principal TKRCET',
      email: 'principal@tkrcet.ac.in',
      passwordHash: defaultPassHash,
      role: ROLES.PRINCIPAL,
      department: 'ALL',
    },
  ]);

  const iqacUser = users.find((u) => u.role === ROLES.IQAC_COORDINATOR);

  // 2. Seed Faculty Master List (Zero-Login WhatsApp submitters)
  const facultyList = await Faculty.insertMany([
    {
      name: 'Adepu Sanjay (Test Faculty)',
      employeeId: 'TKR-CSD-100',
      department: 'CSD',
      role: 'Faculty Coordinator',
      whatsappNumber: '918897714968',
      active: true,
      optIn: true,
    },
    {
      name: 'Prof. Anitha Sharma',
      employeeId: 'TKR-CSD-101',
      department: 'CSD',
      role: 'Assistant Professor',
      whatsappNumber: '919848011101',
      active: true,
      optIn: true,
    },
    {
      name: 'Prof. Kiran Kumar',
      employeeId: 'TKR-CSE-104',
      department: 'CSE',
      role: 'Associate Professor',
      whatsappNumber: '919848011102',
      active: true,
      optIn: true,
    },
    {
      name: 'Prof. Madhavi Latha',
      employeeId: 'TKR-ECE-205',
      department: 'ECE',
      role: 'Assistant Professor',
      whatsappNumber: '919848011103',
      active: true,
      optIn: true,
    },
    {
      name: 'Prof. Rajesh Verma',
      employeeId: 'TKR-MECH-302',
      department: 'Mechanical',
      role: 'Assistant Professor',
      whatsappNumber: '919848011104',
      active: true,
      optIn: true,
    },
    {
      name: 'Prof. Sneha Patel',
      employeeId: 'TKR-TP-401',
      department: 'Training & Placement',
      role: 'Placement Coordinator',
      whatsappNumber: '919848011105',
      active: true,
      optIn: true,
    },
  ]);

  // 3. Seed Activity Types & Checklists (Section 4 sample rules; Admin-editable criteria)
  const activityTypes = await ActivityType.insertMany([
    {
      name: 'Technical Workshop',
      description: 'Hands-on technical workshops, bootcamps, and seminars',
      requiredDocs: ['Circular', 'Report', 'Photos', 'Attendance', 'Resource Person Details'],
      optionalDocs: ['Feedback', 'Certificates'],
      criteria: {
        naac: ['Criterion 3.2', 'Criterion 5.1'],
        nba: [
          { programme: 'CSE', code: 'C2.2', label: 'Teaching-Learning Beyond Syllabus' },
          { programme: 'CSD', code: 'C2.2', label: 'Teaching-Learning Beyond Syllabus' },
          { programme: 'ECE', code: 'C2.2', label: 'Industry Interaction Workshop' },
        ],
        nirf: ['TLR'],
      },
    },
    {
      name: 'Industrial Visit',
      description: 'Student industrial tours and plant/site visits',
      requiredDocs: ['Permission Letter', 'Report', 'Photos', 'Student List'],
      optionalDocs: ['Feedback'],
      criteria: {
        naac: ['Criterion 1.3', 'Criterion 3.5'],
        nba: [
          { programme: 'ALL', code: 'C2.2.4', label: 'Industrial Exposure' },
        ],
        nirf: ['TLR'],
      },
    },
    {
      name: 'Publication',
      description: 'Faculty or student journal papers and conference publications',
      requiredDocs: ['Paper or Publication Proof', 'Journal Details'],
      optionalDocs: ['Indexing Proof'],
      criteria: {
        naac: ['Criterion 3.3'],
        nba: [
          { programme: 'ALL', code: 'C5.8', label: 'Research & Publications' },
        ],
        nirf: ['RP'],
      },
    },
    {
      name: 'Placement',
      description: 'Campus recruitment drives and offer records',
      requiredDocs: ['Placement List', 'Offer or Employer Letters'],
      optionalDocs: ['Summary Sheet'],
      criteria: {
        naac: ['Criterion 5.2'],
        nba: [
          { programme: 'ALL', code: 'C4.5', label: 'Placement & Higher Studies' },
        ],
        nirf: ['GO'],
      },
    },
    {
      name: 'MoU',
      description: 'Memoranda of Understanding with industry or academic partners',
      requiredDocs: ['Signed MoU'],
      optionalDocs: ['Activity Report'],
      criteria: {
        naac: ['Criterion 3.5'],
        nba: [
          { programme: 'ALL', code: 'C2.2.5', label: 'Industry Linkages' },
        ],
        nirf: ['OI'],
      },
    },
  ]);

  const [workshopType, visitType, pubType, placementType, mouType] = activityTypes;

  // 4. Seed Sample Activities across all workflow statuses
  const act1 = await Activity.create({
    activityTypeId: workshopType._id,
    type: workshopType.name,
    title: 'Full-Stack Cloud & DevOps Bootcamp',
    date: '2026-10-14',
    department: 'CSD',
    participants: 92,
    resourcePerson: 'Mr. Vikram Deshmukh, Principal Engineer, TCS',
    academicYear: '2026-27',
    status: ACTIVITY_STATUSES.VERIFIED,
    submittedBy: facultyList[0]._id,
    latestReviewComment: 'All 5 required proofs verified cleanly.',
  });

  await Evidence.insertMany([
    {
      activityId: act1._id,
      docType: 'Circular',
      cloudinaryId: 'sample/2026-27/CSD/circular_devops.pdf',
      resourceType: 'raw',
      fileName: 'circular_devops.pdf',
      mimeType: 'application/pdf',
      uploadedBy: facultyList[0]._id,
    },
    {
      activityId: act1._id,
      docType: 'Report',
      cloudinaryId: 'sample/2026-27/CSD/report_devops.pdf',
      resourceType: 'raw',
      fileName: 'report_devops.pdf',
      mimeType: 'application/pdf',
      uploadedBy: facultyList[0]._id,
    },
    {
      activityId: act1._id,
      docType: 'Photos',
      cloudinaryId: 'sample/2026-27/CSD/workshop_photo_1.jpg',
      resourceType: 'image',
      fileName: 'workshop_photo_1.jpg',
      mimeType: 'image/jpeg',
      uploadedBy: facultyList[0]._id,
    },
    {
      activityId: act1._id,
      docType: 'Attendance',
      cloudinaryId: 'sample/2026-27/CSD/attendance_sheet.pdf',
      resourceType: 'raw',
      fileName: 'attendance_sheet.pdf',
      mimeType: 'application/pdf',
      uploadedBy: facultyList[0]._id,
    },
    {
      activityId: act1._id,
      docType: 'Resource Person Details',
      cloudinaryId: 'sample/2026-27/CSD/speaker_profile.pdf',
      resourceType: 'raw',
      fileName: 'speaker_profile.pdf',
      mimeType: 'application/pdf',
      uploadedBy: facultyList[0]._id,
    },
  ]);

  await Review.create({
    activityId: act1._id,
    reviewerId: iqacUser._id,
    action: 'APPROVE',
    comment: 'All 5 required proofs verified cleanly.',
  });

  const act2 = await Activity.create({
    activityTypeId: workshopType._id,
    type: workshopType.name,
    title: 'Applied Generative AI & Data Engineering Workshop',
    date: '2026-11-05',
    department: 'CSE',
    participants: 110,
    resourcePerson: 'Dr. Aravind Nair, IIIT Hyderabad',
    academicYear: '2026-27',
    status: ACTIVITY_STATUSES.MISSING_DOCUMENTS,
    submittedBy: facultyList[1]._id,
    reminderRequested: true,
  });

  await Evidence.insertMany([
    {
      activityId: act2._id,
      docType: 'Circular',
      cloudinaryId: 'sample/2026-27/CSE/ai_circular.pdf',
      resourceType: 'raw',
      fileName: 'ai_circular.pdf',
      mimeType: 'application/pdf',
      uploadedBy: facultyList[1]._id,
    },
    {
      activityId: act2._id,
      docType: 'Photos',
      cloudinaryId: 'sample/2026-27/CSE/ai_photo.jpg',
      resourceType: 'image',
      fileName: 'ai_photo.jpg',
      mimeType: 'image/jpeg',
      uploadedBy: facultyList[1]._id,
    },
  ]);

  const act3 = await Activity.create({
    activityTypeId: visitType._id,
    type: visitType.name,
    title: 'Industrial Visit to BHEL R&D Division',
    date: '2026-11-19',
    department: 'Mechanical',
    participants: 64,
    resourcePerson: 'BHEL Training Division, Hyderabad',
    academicYear: '2026-27',
    status: ACTIVITY_STATUSES.PENDING_REVIEW,
    submittedBy: facultyList[3]._id,
  });

  await Evidence.insertMany([
    {
      activityId: act3._id,
      docType: 'Permission Letter',
      cloudinaryId: 'sample/2026-27/Mechanical/bhel_permission.pdf',
      resourceType: 'raw',
      fileName: 'bhel_permission.pdf',
      mimeType: 'application/pdf',
      uploadedBy: facultyList[3]._id,
    },
    {
      activityId: act3._id,
      docType: 'Report',
      cloudinaryId: 'sample/2026-27/Mechanical/bhel_report.pdf',
      resourceType: 'raw',
      fileName: 'bhel_report.pdf',
      mimeType: 'application/pdf',
      uploadedBy: facultyList[3]._id,
    },
    {
      activityId: act3._id,
      docType: 'Photos',
      cloudinaryId: 'sample/2026-27/Mechanical/bhel_group.jpg',
      resourceType: 'image',
      fileName: 'bhel_group.jpg',
      mimeType: 'image/jpeg',
      uploadedBy: facultyList[3]._id,
    },
    {
      activityId: act3._id,
      docType: 'Student List',
      cloudinaryId: 'sample/2026-27/Mechanical/bhel_students.pdf',
      resourceType: 'raw',
      fileName: 'bhel_students.pdf',
      mimeType: 'application/pdf',
      uploadedBy: facultyList[3]._id,
    },
  ]);

  const act4 = await Activity.create({
    activityTypeId: pubType._id,
    type: pubType.name,
    title: 'Low-Power VLSI Architecture for Edge Signal Processing',
    date: '2026-09-28',
    department: 'ECE',
    participants: 3,
    resourcePerson: 'IEEE Access (Scopus Q1)',
    academicYear: '2026-27',
    status: ACTIVITY_STATUSES.RETURNED,
    submittedBy: facultyList[2]._id,
    latestReviewComment: 'Please upload the official DOI / journal indexing proof page.',
  });

  await Evidence.insertMany([
    {
      activityId: act4._id,
      docType: 'Paper or Publication Proof',
      cloudinaryId: 'sample/2026-27/ECE/vlsi_paper.pdf',
      resourceType: 'raw',
      fileName: 'vlsi_paper.pdf',
      mimeType: 'application/pdf',
      uploadedBy: facultyList[2]._id,
    },
  ]);

  await Review.create({
    activityId: act4._id,
    reviewerId: iqacUser._id,
    action: 'RETURN',
    comment: 'Please upload the official DOI / journal indexing proof page.',
  });

  const act5 = await Activity.create({
    activityTypeId: placementType._id,
    type: placementType.name,
    title: 'Infosys & Cognizant Campus Placement Drive 2026-27',
    date: '2026-12-04',
    department: 'Training & Placement',
    participants: 148,
    resourcePerson: 'Infosys & Cognizant Talent Acquisition',
    academicYear: '2026-27',
    status: ACTIVITY_STATUSES.PENDING_REVIEW,
    submittedBy: facultyList[4]._id,
  });

  await Evidence.insertMany([
    {
      activityId: act5._id,
      docType: 'Placement List',
      cloudinaryId: 'sample/2026-27/TP/selected_students_2026.pdf',
      resourceType: 'raw',
      fileName: 'selected_students_2026.pdf',
      mimeType: 'application/pdf',
      uploadedBy: facultyList[4]._id,
    },
    {
      activityId: act5._id,
      docType: 'Offer or Employer Letters',
      cloudinaryId: 'sample/2026-27/TP/offer_letters_bundle.pdf',
      resourceType: 'raw',
      fileName: 'offer_letters_bundle.pdf',
      mimeType: 'application/pdf',
      uploadedBy: facultyList[4]._id,
    },
  ]);

  // 5. Seed 1 Unknown WhatsApp Number awaiting Admin verification (Section 11)
  await UnknownNumber.create({
    whatsappNumber: '919900112233',
    profileName: 'Prof. Deepak (AIML)',
    lastMessagePreview: 'Hi, I want to submit hackathon attendance sheet',
    messageCount: 2,
    status: 'PENDING',
  });

  console.log('[Seed] Seed complete! Default dashboard logins (Password: Admin@123):');
  console.log('  - Admin:            admin@tkrcet.ac.in');
  console.log('  - IQAC Coordinator: iqac@tkrcet.ac.in');
  console.log('  - NBA Coordinator:  nba.cse@tkrcet.ac.in');
  console.log('  - HOD (CSD):        hod.csd@tkrcet.ac.in');
  console.log('  - Principal:        principal@tkrcet.ac.in');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
