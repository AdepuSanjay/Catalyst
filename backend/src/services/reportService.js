const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const Activity = require('../models/Activity');
const Evidence = require('../models/Evidence');
const {
  evaluateActivityCompleteness,
  getApplicableCriteria,
} = require('../utils/checklist');

async function loadReportRows(filters = {}) {
  const query = {};
  if (filters.department && filters.department !== 'ALL') {
    query.department = filters.department;
  }
  if (filters.academicYear && filters.academicYear !== 'ALL') {
    query.academicYear = filters.academicYear;
  }
  if (filters.status && filters.status !== 'ALL') {
    query.status = filters.status;
  }

  const activities = await Activity.find(query)
    .populate('activityTypeId')
    .populate('submittedBy', 'name employeeId department whatsappNumber')
    .sort({ department: 1, date: -1 });

  const activityIds = activities.map((a) => a._id);
  const allEvidence = await Evidence.find({ activityId: { $in: activityIds } });
  const evidenceByAct = new Map();
  for (const ev of allEvidence) {
    const key = String(ev.activityId);
    if (!evidenceByAct.has(key)) evidenceByAct.set(key, []);
    evidenceByAct.get(key).push(ev);
  }

  const rows = [];
  for (const act of activities) {
    const evList = evidenceByAct.get(String(act._id)) || [];
    const check = evaluateActivityCompleteness(act, act.activityTypeId, evList);
    const criteria = getApplicableCriteria(act.activityTypeId, act.department);

    const naacStr = criteria.naac.join(', ') || '-';
    const nbaStr =
      criteria.nba.map((c) => `${c.programme}:${c.code}`).join(', ') || '-';
    const nirfStr = criteria.nirf.join(', ') || '-';

    if (filters.framework === 'NAAC' && criteria.naac.length === 0) continue;
    if (filters.framework === 'NBA' && criteria.nba.length === 0) continue;
    if (filters.framework === 'NIRF' && criteria.nirf.length === 0) continue;

    rows.push({
      academicYear: act.academicYear,
      department: act.department,
      type: act.type,
      title: act.title || '(Untitled)',
      date: act.date || '-',
      participants: act.participants ?? '-',
      resourcePerson: act.resourcePerson || '-',
      faculty: act.submittedBy?.name || '-',
      status: act.status,
      uploadedCount: evList.length,
      uploadedDocs: evList.map((e) => e.docType).join(', ') || 'None',
      missingDocs: check.missingDocs.join(', ') || 'None',
      naac: naacStr,
      nba: nbaStr,
      nirf: nirfStr,
    });
  }

  return rows;
}

async function streamExcelReport(res, filters) {
  const rows = await loadReportRows(filters);
  const wb = new ExcelJS.Workbook();
  wb.creator = process.env.INSTITUTION_NAME || 'Accreditation Evidence Agent';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Accreditation Evidence');
  sheet.columns = [
    { header: 'Academic Year', key: 'academicYear', width: 14 },
    { header: 'Department', key: 'department', width: 16 },
    { header: 'Activity Type', key: 'type', width: 18 },
    { header: 'Title', key: 'title', width: 32 },
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Participants', key: 'participants', width: 13 },
    { header: 'Resource Person', key: 'resourcePerson', width: 22 },
    { header: 'Submitted By', key: 'faculty', width: 22 },
    { header: 'Status', key: 'status', width: 20 },
    { header: 'Files', key: 'uploadedCount', width: 8 },
    { header: 'Uploaded Docs', key: 'uploadedDocs', width: 28 },
    { header: 'Missing Docs', key: 'missingDocs', width: 26 },
    { header: 'NAAC Criteria', key: 'naac', width: 16 },
    { header: 'NBA Criteria', key: 'nba', width: 18 },
    { header: 'NIRF', key: 'nirf', width: 14 },
  ];

  // Style header row
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E293B' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  rows.forEach((r) => sheet.addRow(r));
  sheet.autoFilter = 'A1:O1';

  const filename = `accreditation_report_${filters.framework || 'ALL'}_${Date.now()}.xlsx`;
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await wb.xlsx.write(res);
  res.end();
}

async function streamPdfReport(res, filters) {
  const rows = await loadReportRows(filters);
  const institution =
    process.env.INSTITUTION_NAME || 'TKR College of Engineering and Technology';
  const filename = `accreditation_report_${filters.framework || 'ALL'}_${Date.now()}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
  doc.pipe(res);

  doc.fontSize(16).fillColor('#0F172A').text(institution, { align: 'left' });
  doc
    .fontSize(11)
    .fillColor('#475569')
    .text(
      `Accreditation Evidence Summary Report | Framework: ${
        filters.framework || 'ALL'
      } | Department: ${filters.department || 'ALL'} | Year: ${
        filters.academicYear || 'ALL'
      }`
    );
  doc
    .fontSize(9)
    .fillColor('#64748B')
    .text(`Generated: ${new Date().toLocaleString('en-IN')}`);
  doc.moveDown(1);

  const verifiedCount = rows.filter((r) => r.status === 'Verified').length;
  const missingCount = rows.filter((r) => r.status === 'Missing Documents').length;
  const pendingCount = rows.filter((r) => r.status === 'Pending Review').length;

  doc
    .fontSize(10)
    .fillColor('#0F172A')
    .text(
      `Total Records: ${rows.length}   |   Verified: ${verifiedCount}   |   Pending Review: ${pendingCount}   |   Missing Documents: ${missingCount}`
    );
  doc.moveDown(0.8);

  if (rows.length === 0) {
    doc.fontSize(11).fillColor('#64748B').text('No matching accreditation records found.');
    doc.end();
    return;
  }

  rows.forEach((r, idx) => {
    if (doc.y > 500) {
      doc.addPage();
    }
    doc
      .fontSize(10)
      .fillColor('#0F172A')
      .text(`${idx + 1}. [${r.department}] ${r.title} (${r.type}) — ${r.status}`);
    doc
      .fontSize(8.5)
      .fillColor('#334155')
      .text(
        `   Date: ${r.date} | Faculty: ${r.faculty} | Participants: ${r.participants} | Resource Person: ${r.resourcePerson}`
      );
    doc
      .fontSize(8.5)
      .fillColor('#475569')
      .text(
        `   NAAC: ${r.naac} | NBA: ${r.nba} | NIRF: ${r.nirf} | Uploaded (${r.uploadedCount}): ${r.uploadedDocs} | Missing: ${r.missingDocs}`
      );
    doc.moveDown(0.45);
  });

  doc.end();
}

module.exports = { streamExcelReport, streamPdfReport };
