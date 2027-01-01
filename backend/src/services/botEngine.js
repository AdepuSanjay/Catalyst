const Faculty = require('../models/Faculty');
const ActivityType = require('../models/ActivityType');
const Activity = require('../models/Activity');
const Evidence = require('../models/Evidence');
const Session = require('../models/Session');
const UnknownNumber = require('../models/UnknownNumber');
const ProcessedMessage = require('../models/ProcessedMessage');
const { BOT_STATES, ACTIVITY_STATUSES } = require('../config/constants');
const { uploadPrivateBuffer } = require('../config/cloudinary');
const { evaluateActivityCompleteness } = require('../utils/checklist');
const wa = require('./whatsappApi');

const PAGE_SIZE = 9; // Leaves 1 slot for "Next Page" inside WhatsApp's 10-row list limit

function extractIncomingInput(msg) {
  if (msg.type === 'text') {
    return { kind: 'text', text: (msg.text?.body || '').trim() };
  }
  if (msg.type === 'interactive') {
    if (msg.interactive?.type === 'button_reply') {
      return {
        kind: 'interactive',
        id: msg.interactive.button_reply.id,
        title: msg.interactive.button_reply.title,
      };
    }
    if (msg.interactive?.type === 'list_reply') {
      return {
        kind: 'interactive',
        id: msg.interactive.list_reply.id,
        title: msg.interactive.list_reply.title,
      };
    }
  }
  if (msg.type === 'image') {
    return {
      kind: 'media',
      mediaId: msg.image.id,
      mimeType: msg.image.mime_type || 'image/jpeg',
      fileName: `photo_${msg.id.slice(-6)}.jpg`,
      caption: msg.image.caption || '',
    };
  }
  if (msg.type === 'document') {
    return {
      kind: 'media',
      mediaId: msg.document.id,
      mimeType: msg.document.mime_type || 'application/pdf',
      fileName: msg.document.filename || `document_${msg.id.slice(-6)}.pdf`,
      caption: msg.document.caption || '',
    };
  }
  return { kind: 'unsupported', rawType: msg.type };
}

async function sendFacultyStatusReport(to, faculty, { onlyPending = false } = {}) {
  const query = { submittedBy: faculty._id };
  if (onlyPending) {
    query.status = {
      $in: [
        ACTIVITY_STATUSES.DRAFT,
        ACTIVITY_STATUSES.MISSING_DOCUMENTS,
        ACTIVITY_STATUSES.RETURNED,
      ],
    };
  }

  const activities = await Activity.find(query)
    .populate('activityTypeId')
    .sort({ updatedAt: -1 })
    .limit(6)
    .lean();

  if (activities.length === 0) {
    await wa.sendReplyButtons(
      to,
      onlyPending
        ? 'You have no pending or returned activities right now. Great job!'
        : 'You have not submitted any activities yet. Tap *New Activity* to start your first submission.',
      [{ id: 'MENU_NEW', title: 'New Activity' }]
    );
    return;
  }

  const actIds = activities.map((a) => a._id);
  const evidenceList = await Evidence.find({ activityId: { $in: actIds } }).lean();
  const evMap = new Map();
  for (const ev of evidenceList) {
    const k = String(ev.activityId);
    if (!evMap.has(k)) evMap.set(k, []);
    evMap.get(k).push(ev);
  }

  let hasActionable = false;
  const lines = [
    onlyPending
      ? `*Pending / Action Needed (${activities.length})*`
      : `*Your Recent Submissions (${activities.length})*`,
  ];

  for (let i = 0; i < activities.length; i += 1) {
    const act = activities[i];
    const evs = evMap.get(String(act._id)) || [];
    const check = evaluateActivityCompleteness(act, act.activityTypeId, evs);

    const needsAction = [
      ACTIVITY_STATUSES.DRAFT,
      ACTIVITY_STATUSES.MISSING_DOCUMENTS,
      ACTIVITY_STATUSES.RETURNED,
    ].includes(act.status);
    if (needsAction) hasActionable = true;

    lines.push(
      `\n${i + 1}. *${act.title || act.type}* (${act.date || 'No date'})`
    );
    lines.push(`   Status: ${act.status} • Files: ${evs.length}`);
    if (check.missingDocs.length > 0) {
      lines.push(`   Missing: ${check.missingDocs.join(', ')}`);
    }
    if (act.status === ACTIVITY_STATUSES.RETURNED && act.latestReviewComment) {
      lines.push(`   Remark: ${act.latestReviewComment}`);
    }
  }

  const buttons = hasActionable
    ? [
        { id: 'MENU_PENDING', title: 'Upload Missing Docs' },
        { id: 'MENU_NEW', title: 'New Activity' },
      ]
    : [
        { id: 'MENU_NEW', title: 'New Activity' },
        { id: 'MENU_HELP', title: 'Help' },
      ];

  await wa.sendReplyButtons(to, lines.join('\n').slice(0, 1000), buttons);
}

async function sendMainMenu(to, faculty) {
  await wa.sendReplyButtons(
    to,
    `Welcome, ${faculty.name} (${faculty.department}).\nChoose an option to submit or update accreditation evidence:`,
    [
      { id: 'MENU_NEW', title: 'New Activity' },
      { id: 'MENU_PENDING', title: 'My Pending List' },
      { id: 'MENU_HELP', title: 'Help' },
    ]
  );
}

async function sendActivityTypeList(to, pageOffset = 0) {
  const types = await ActivityType.find({ active: true }).sort({ name: 1 });
  if (types.length === 0) {
    await wa.sendText(
      to,
      'No activity checklists are configured yet. Please contact the Admin or IQAC Coordinator.'
    );
    return false;
  }

  const slice = types.slice(pageOffset, pageOffset + PAGE_SIZE);
  const rows = slice.map((t) => ({
    id: `TYPE_${t._id}`,
    title: t.name,
    description: `Required: ${t.requiredDocs.slice(0, 3).join(', ')}`,
  }));

  if (pageOffset + PAGE_SIZE < types.length) {
    rows.push({
      id: `TYPE_PAGE_${pageOffset + PAGE_SIZE}`,
      title: 'More Activity Types',
      description: 'View remaining options',
    });
  }

  await wa.sendListMenu(
    to,
    'Select the activity type to file evidence under the right NAAC / NBA / NIRF checklist:',
    'Select Activity',
    'Activity Types',
    rows
  );
  return true;
}

async function sendDocTypeList(to, activityType, pageOffset = 0) {
  const allDocs = [
    ...(activityType?.requiredDocs || []).map((d) => ({ name: d, req: true })),
    ...(activityType?.optionalDocs || []).map((d) => ({ name: d, req: false })),
  ];

  const slice = allDocs.slice(pageOffset, pageOffset + PAGE_SIZE);
  const rows = slice.map((d, idx) => ({
    id: `DOC_${pageOffset + idx}`,
    title: d.name,
    description: d.req ? 'Required document' : 'Optional document',
  }));

  if (pageOffset + PAGE_SIZE < allDocs.length) {
    rows.push({
      id: `DOC_PAGE_${pageOffset + PAGE_SIZE}`,
      title: 'More Doc Types',
      description: 'View remaining document types',
    });
  }

  await wa.sendListMenu(
    to,
    'File saved! Now tap the document type for the file you just sent:',
    'Select Doc Type',
    'Document Types',
    rows
  );
}

async function sendActivitySummary(to, activity, evidenceList) {
  const docSummary =
    evidenceList.length > 0
      ? evidenceList.map((e, i) => `${i + 1}. ${e.docType} (${e.fileName})`).join('\n')
      : 'None uploaded yet';

  const summaryText = [
    `*Activity Summary*`,
    `Type: ${activity.type}`,
    `Title: ${activity.title || '-'}`,
    `Date: ${activity.date || '-'}`,
    `Participants: ${activity.participants ?? '-'}`,
    `Resource Person: ${activity.resourcePerson || '-'}`,
    `Department: ${activity.department} (${activity.academicYear})`,
    `\n*Uploaded Files (${evidenceList.length}):*\n${docSummary}`,
  ].join('\n');

  await wa.sendReplyButtons(to, summaryText, [
    { id: 'CONFIRM_SUBMIT', title: 'Confirm & Submit' },
    { id: 'CONFIRM_MORE', title: 'Add More Files' },
    { id: 'CONFIRM_CANCEL', title: 'Cancel Draft' },
  ]);
}

async function finalizeAndCheckMissing(to, session, activity) {
  const activityType = await ActivityType.findById(activity.activityTypeId);
  const evidenceList = await Evidence.find({ activityId: activity._id });
  const check = evaluateActivityCompleteness(activity, activityType, evidenceList);

  activity.status = check.recommendedStatus;
  await activity.save();

  if (check.isComplete) {
    session.state = BOT_STATES.IDLE;
    session.draftActivityId = null;
    session.pendingMedia = {};
    await session.save();

    await wa.sendText(
      to,
      `Submitted! "${activity.title}" is complete and has been sent to the coordinator's Review Queue (Status: Pending Review).`
    );
    return;
  }

  // Missing documents or photo-only warning
  const missingLines = [];
  if (check.missingDocs.length > 0) {
    missingLines.push(`Missing required items:\n- ${check.missingDocs.join('\n- ')}`);
  }
  if (check.photoOnlyWarning) {
    missingLines.push(check.photoOnlyWarning);
  }

  session.state = BOT_STATES.MISSING_ACTION;
  await session.save();

  await wa.sendReplyButtons(
    to,
    `"${activity.title}" saved as *Missing Documents*.\n\n${missingLines.join('\n\n')}\n\nWhat would you like to do?`,
    [
      { id: 'MISS_UPLOAD', title: 'Send Missing Now' },
      { id: 'MISS_REMIND', title: 'Remind Me Later' },
      { id: 'MISS_NA', title: 'Mark N/A (Reason)' },
    ]
  );
}

/**
 * Main entry point for every incoming WhatsApp message from Meta webhook.
 */
async function handleIncomingMessage(msg, contactProfileName = '') {
  const messageId = msg.id;
  const from = msg.from;

  // 1. Idempotency check (Section 8: skip repeated message IDs)
  try {
    await ProcessedMessage.create({ messageId });
  } catch (err) {
    if (err.code === 11000) {
      return; // Duplicate webhook delivery — ignore
    }
    throw err;
  }

  const input = extractIncomingInput(msg);

  // 2. Identify faculty by WhatsApp number (Section 4 & 11)
  const faculty = await Faculty.findOne({ whatsappNumber: from, active: true });
  if (!faculty) {
    const preview =
      input.kind === 'text'
        ? input.text.slice(0, 120)
        : `[${input.kind}]`;

    await UnknownNumber.findOneAndUpdate(
      { whatsappNumber: from },
      {
        $set: {
          profileName: contactProfileName || '',
          lastMessagePreview: preview,
          lastSeenAt: new Date(),
        },
        $inc: { messageCount: 1 },
      },
      { upsert: true, new: true }
    );

    await wa.sendText(
      from,
      'Your WhatsApp number is not registered in the college faculty master list yet. Your request has been forwarded to the Admin for identity verification.'
    );
    return;
  }

  // 3. Load or initialize persistent MongoDB session
  let session = await Session.findOne({ whatsappNumber: from });
  if (!session) {
    session = await Session.create({
      whatsappNumber: from,
      facultyId: faculty._id,
      state: BOT_STATES.IDLE,
      lastMessageAt: new Date(),
    });
  } else {
    session.lastMessageAt = new Date();
    await session.save();
  }

  // Global reset commands
  if (
    input.kind === 'text' &&
    ['hi', 'hello', 'menu', 'start', 'reset', 'cancel'].includes(
      input.text.toLowerCase()
    )
  ) {
    session.state = BOT_STATES.MENU;
    session.pendingMedia = {};
    session.pendingNaDocType = null;
    session.pageOffset = 0;
    await session.save();
    await sendMainMenu(from, faculty);
    return;
  }

  // Global quick commands: Status / Pending / History (works from any state)
  if (
    (input.kind === 'text' &&
      ['status', 'my status', 'history', 'check', 'pending', 'missing'].includes(
        input.text.toLowerCase()
      )) ||
    (input.kind === 'interactive' && input.id === 'CMD_STATUS')
  ) {
    const onlyPending =
      input.kind === 'text' &&
      ['pending', 'missing'].includes(input.text.toLowerCase());
    session.state = BOT_STATES.MENU;
    session.pendingMedia = {};
    session.pendingNaDocType = null;
    await session.save();
    await sendFacultyStatusReport(from, faculty, { onlyPending });
    return;
  }

  // Global one-tap Re-upload button from coordinator Review notifications
  if (input.kind === 'interactive' && input.id.startsWith('REUPLOAD_')) {
    const actId = input.id.replace('REUPLOAD_', '');
    const activity = await Activity.findOne({
      _id: actId,
      submittedBy: faculty._id,
    });
    if (!activity) {
      await wa.sendText(
        from,
        'Could not find that activity. Send "Status" to view your submissions.'
      );
      session.state = BOT_STATES.MENU;
      await session.save();
      return;
    }

    const activityType = await ActivityType.findById(activity.activityTypeId);
    const evidenceList = await Evidence.find({ activityId: activity._id });
    const check = evaluateActivityCompleteness(activity, activityType, evidenceList);

    session.draftActivityId = activity._id;
    session.state = BOT_STATES.UPLOAD;
    session.pendingMedia = {};
    session.pendingNaDocType = null;
    await session.save();

    const details = [
      `Re-uploading files for *${activity.title || activity.type}* (${activity.status}).`,
      activity.latestReviewComment
        ? `Coordinator remark: ${activity.latestReviewComment}`
        : null,
      check.missingDocs.length > 0
        ? `Missing: ${check.missingDocs.join(', ')}`
        : null,
      `\nSend your updated photo or PDF now, or tap *Done Uploading* when finished.`,
    ]
      .filter(Boolean)
      .join('\n');

    await wa.sendReplyButtons(from, details, [
      { id: 'UPLOAD_DONE', title: 'Done Uploading' },
    ]);
    return;
  }

  // Route by current conversation state
  switch (session.state) {
    case BOT_STATES.IDLE:
    case BOT_STATES.MENU: {
      if (input.kind === 'interactive') {
        if (input.id === 'MENU_NEW') {
          session.state = BOT_STATES.ACTIVITY_TYPE;
          session.pageOffset = 0;
          await session.save();
          await sendActivityTypeList(from, 0);
          return;
        }
        if (input.id === 'MENU_PENDING') {
          const pending = await Activity.find({
            submittedBy: faculty._id,
            status: {
              $in: [
                ACTIVITY_STATUSES.DRAFT,
                ACTIVITY_STATUSES.MISSING_DOCUMENTS,
                ACTIVITY_STATUSES.RETURNED,
              ],
            },
          })
            .sort({ updatedAt: -1 })
            .limit(10);

          if (pending.length === 0) {
            await wa.sendText(
              from,
              'You have no pending or returned activities right now. Send "Hi" anytime to start a new submission.'
            );
            session.state = BOT_STATES.IDLE;
            await session.save();
            return;
          }

          session.state = BOT_STATES.SELECT_PENDING;
          await session.save();
          await wa.sendListMenu(
            from,
            'Select a pending activity to upload missing files or resubmit:',
            'My Pending',
            'Pending Activities',
            pending.map((a) => ({
              id: `PEND_${a._id}`,
              title: a.title || a.type,
              description: `${a.status} • ${a.date || 'No date'}`,
            }))
          );
          return;
        }
        if (input.id === 'MENU_HELP') {
          await wa.sendText(
            from,
            'Zero-Login Accreditation Bot:\n1. Send "Hi" to open the menu.\n2. Tap "New Activity" to log a workshop, industrial visit, publication, placement, or MoU.\n3. Upload photos/PDFs and tap each document type.\n4. Send "Status" or "Pending" anytime to check review status, remarks, and missing documents.\nSend "Menu" anytime to restart.'
          );
          return;
        }
      }

      session.state = BOT_STATES.MENU;
      await session.save();
      await sendMainMenu(from, faculty);
      return;
    }

    case BOT_STATES.SELECT_PENDING: {
      if (input.kind === 'interactive' && input.id.startsWith('PEND_')) {
        const actId = input.id.replace('PEND_', '');
        const activity = await Activity.findOne({
          _id: actId,
          submittedBy: faculty._id,
        });
        if (!activity) {
          await wa.sendText(from, 'Activity not found. Send "Hi" to open the menu.');
          session.state = BOT_STATES.IDLE;
          await session.save();
          return;
        }
        const activityType = await ActivityType.findById(activity.activityTypeId);
        const evidenceList = await Evidence.find({ activityId: activity._id });
        const check = evaluateActivityCompleteness(activity, activityType, evidenceList);

        session.draftActivityId = activity._id;
        session.state = BOT_STATES.UPLOAD;
        await session.save();

        const missingInfo =
          check.missingDocs.length > 0
            ? `Missing: ${check.missingDocs.join(', ')}`
            : 'All required docs uploaded.';
        await wa.sendReplyButtons(
          from,
          `Resuming "${activity.title}" (${activity.status}).\n${missingInfo}\n\nSend your files (photos/PDFs) now, or tap Done when finished.`,
          [{ id: 'UPLOAD_DONE', title: 'Done Uploading' }]
        );
        return;
      }
      await wa.sendText(from, 'Please pick an activity from the list, or send "Menu" to go back.');
      return;
    }

    case BOT_STATES.ACTIVITY_TYPE: {
      if (input.kind === 'interactive' && input.id.startsWith('TYPE_PAGE_')) {
        const nextOffset = parseInt(input.id.replace('TYPE_PAGE_', ''), 10) || 0;
        session.pageOffset = nextOffset;
        await session.save();
        await sendActivityTypeList(from, nextOffset);
        return;
      }
      if (input.kind === 'interactive' && input.id.startsWith('TYPE_')) {
        const typeId = input.id.replace('TYPE_', '');
        const actType = await ActivityType.findById(typeId);
        if (!actType) {
          await wa.sendText(from, 'Invalid activity type. Please select again.');
          await sendActivityTypeList(from, 0);
          return;
        }

        const draft = await Activity.create({
          activityTypeId: actType._id,
          type: actType.name,
          department: faculty.department,
          academicYear: process.env.DEFAULT_ACADEMIC_YEAR || '2026-27',
          status: ACTIVITY_STATUSES.DRAFT,
          submittedBy: faculty._id,
        });

        session.draftActivityId = draft._id;
        session.state = BOT_STATES.TITLE;
        session.pageOffset = 0;
        await session.save();

        await wa.sendText(
          from,
          `Selected *${actType.name}*.\nRequired documents: ${actType.requiredDocs.join(', ')}.\n\nStep 1/4: Enter the *title* of the activity:`
        );
        return;
      }
      await sendActivityTypeList(from, session.pageOffset || 0);
      return;
    }

    case BOT_STATES.TITLE: {
      if (input.kind !== 'text' || input.text.length < 3) {
        await wa.sendText(from, 'Please type a valid activity title (at least 3 characters).');
        return;
      }
      await Activity.findByIdAndUpdate(session.draftActivityId, { title: input.text });
      session.state = BOT_STATES.DATE;
      await session.save();
      await wa.sendText(from, 'Step 2/4: Enter the *date* of the activity (e.g. 2026-11-18 or 18 Nov 2026):');
      return;
    }

    case BOT_STATES.DATE: {
      if (input.kind !== 'text' || input.text.length < 4) {
        await wa.sendText(from, 'Please enter a valid date (e.g. 2026-11-18).');
        return;
      }
      await Activity.findByIdAndUpdate(session.draftActivityId, { date: input.text });
      session.state = BOT_STATES.PARTICIPANTS;
      await session.save();
      await wa.sendText(from, 'Step 3/4: Enter the *number of participants* (digits only, or type 0 if not applicable):');
      return;
    }

    case BOT_STATES.PARTICIPANTS: {
      if (input.kind !== 'text') {
        await wa.sendText(from, 'Please type the participant count as a number (e.g. 85).');
        return;
      }
      const parsed = parseInt(input.text.replace(/[^\d]/g, ''), 10);
      if (Number.isNaN(parsed)) {
        await wa.sendText(from, 'Could not read a number. Please enter digits only (e.g. 60 or 0).');
        return;
      }
      await Activity.findByIdAndUpdate(session.draftActivityId, { participants: parsed });
      session.state = BOT_STATES.RESOURCE_PERSON;
      await session.save();
      await wa.sendText(from, 'Step 4/4: Enter the *resource person / organisation name* (or type "N/A"):');
      return;
    }

    case BOT_STATES.RESOURCE_PERSON: {
      if (input.kind !== 'text' || !input.text) {
        await wa.sendText(from, 'Please type the resource person or organisation name (or "N/A").');
        return;
      }
      await Activity.findByIdAndUpdate(session.draftActivityId, {
        resourcePerson: input.text,
      });
      session.state = BOT_STATES.UPLOAD;
      await session.save();

      await wa.sendReplyButtons(
        from,
        'Details saved! Now send each evidence file (photo or PDF document) one by one. After each file, tap its document type. Tap *Done Uploading* when finished.',
        [{ id: 'UPLOAD_DONE', title: 'Done Uploading' }]
      );
      return;
    }

    case BOT_STATES.UPLOAD: {
      const activity = await Activity.findById(session.draftActivityId);
      if (!activity) {
        session.state = BOT_STATES.IDLE;
        await session.save();
        await wa.sendText(from, 'Draft session expired. Send "Hi" to start again.');
        return;
      }

      if (input.kind === 'interactive' && input.id === 'UPLOAD_DONE') {
        const evidenceList = await Evidence.find({ activityId: activity._id });
        session.state = BOT_STATES.CONFIRM;
        await session.save();
        await sendActivitySummary(from, activity, evidenceList);
        return;
      }

      if (input.kind === 'media') {
        try {
          const downloaded = await wa.downloadMedia(input.mediaId);
          const safeDept = activity.department.replace(/[^a-zA-Z0-9_-]/g, '_');
          const folder = `${activity.academicYear}/${safeDept}/${activity._id}`;
          const uploaded = await uploadPrivateBuffer({
            buffer: downloaded.buffer,
            folder,
            fileName: input.fileName,
            mimeType: downloaded.mimeType,
          });

          session.pendingMedia = {
            cloudinaryId: uploaded.cloudinaryId,
            resourceType: uploaded.resourceType,
            format: uploaded.format,
            fileName: input.fileName,
            mimeType: downloaded.mimeType,
            fileSize: uploaded.bytes,
            messageId,
          };
          session.state = BOT_STATES.DOC_TYPE;
          session.pageOffset = 0;
          await session.save();

          const activityType = await ActivityType.findById(activity.activityTypeId);
          await sendDocTypeList(from, activityType, 0);
        } catch (err) {
          console.error('[BotEngine] Media upload failed:', err.message);
          await wa.sendText(
            from,
            `Could not save that file (${err.message}). Please try sending it again.`
          );
        }
        return;
      }

      await wa.sendReplyButtons(
        from,
        'Please attach a photo or PDF document, or tap *Done Uploading* to review your summary.',
        [{ id: 'UPLOAD_DONE', title: 'Done Uploading' }]
      );
      return;
    }

    case BOT_STATES.DOC_TYPE: {
      const activity = await Activity.findById(session.draftActivityId);
      const activityType = activity
        ? await ActivityType.findById(activity.activityTypeId)
        : null;

      if (input.kind === 'interactive' && input.id.startsWith('DOC_PAGE_')) {
        const nextOffset = parseInt(input.id.replace('DOC_PAGE_', ''), 10) || 0;
        session.pageOffset = nextOffset;
        await session.save();
        await sendDocTypeList(from, activityType, nextOffset);
        return;
      }

      if (input.kind === 'interactive' && input.id.startsWith('DOC_')) {
        const idx = parseInt(input.id.replace('DOC_', ''), 10);
        const allDocs = [
          ...(activityType?.requiredDocs || []),
          ...(activityType?.optionalDocs || []),
        ];
        const chosenDocType = allDocs[idx] || input.title || 'Supporting Document';

        await Evidence.create({
          activityId: activity._id,
          docType: chosenDocType,
          cloudinaryId: session.pendingMedia.cloudinaryId,
          resourceType: session.pendingMedia.resourceType || 'image',
          format: session.pendingMedia.format || '',
          fileName: session.pendingMedia.fileName || 'evidence',
          mimeType: session.pendingMedia.mimeType || '',
          fileSize: session.pendingMedia.fileSize || 0,
          messageId: session.pendingMedia.messageId,
          uploadedBy: faculty._id,
          uploadedAt: new Date(),
        });

        session.pendingMedia = {};
        session.state = BOT_STATES.UPLOAD;
        session.pageOffset = 0;
        await session.save();

        await wa.sendReplyButtons(
          from,
          `Tagged as *${chosenDocType}*. Send the next file, or tap *Done Uploading*.`,
          [{ id: 'UPLOAD_DONE', title: 'Done Uploading' }]
        );
        return;
      }

      await sendDocTypeList(from, activityType, session.pageOffset || 0);
      return;
    }

    case BOT_STATES.CONFIRM: {
      const activity = await Activity.findById(session.draftActivityId);
      if (!activity) {
        session.state = BOT_STATES.IDLE;
        await session.save();
        await wa.sendText(from, 'Draft not found. Send "Hi" to start again.');
        return;
      }

      if (input.kind === 'interactive') {
        if (input.id === 'CONFIRM_SUBMIT') {
          await finalizeAndCheckMissing(from, session, activity);
          return;
        }
        if (input.id === 'CONFIRM_MORE') {
          session.state = BOT_STATES.UPLOAD;
          await session.save();
          await wa.sendReplyButtons(
            from,
            'Send your additional files now, then tap *Done Uploading*.',
            [{ id: 'UPLOAD_DONE', title: 'Done Uploading' }]
          );
          return;
        }
        if (input.id === 'CONFIRM_CANCEL') {
          session.state = BOT_STATES.IDLE;
          session.draftActivityId = null;
          await session.save();
          await wa.sendText(
            from,
            'Draft kept in your pending list. Send "Hi" whenever you want to resume.'
          );
          return;
        }
      }

      const evidenceList = await Evidence.find({ activityId: activity._id });
      await sendActivitySummary(from, activity, evidenceList);
      return;
    }

    case BOT_STATES.MISSING_ACTION: {
      const activity = await Activity.findById(session.draftActivityId);
      if (!activity) {
        session.state = BOT_STATES.IDLE;
        await session.save();
        await wa.sendText(from, 'Activity not found. Send "Hi" to open the menu.');
        return;
      }

      if (input.kind === 'interactive') {
        if (input.id === 'MISS_UPLOAD') {
          session.state = BOT_STATES.UPLOAD;
          await session.save();
          await wa.sendReplyButtons(
            from,
            'Send the missing file(s) now, then tap *Done Uploading*.',
            [{ id: 'UPLOAD_DONE', title: 'Done Uploading' }]
          );
          return;
        }
        if (input.id === 'MISS_REMIND') {
          activity.reminderRequested = true;
          await activity.save();
          session.state = BOT_STATES.IDLE;
          session.draftActivityId = null;
          await session.save();
          await wa.sendText(
            from,
            `Got it! We'll send you a scheduled reminder for "${activity.title}". You can also send "Hi" → "My Pending List" anytime to upload the remaining files.`
          );
          return;
        }
        if (input.id === 'MISS_NA') {
          const activityType = await ActivityType.findById(activity.activityTypeId);
          const evidenceList = await Evidence.find({ activityId: activity._id });
          const check = evaluateActivityCompleteness(activity, activityType, evidenceList);

          if (check.missingDocs.length === 0) {
            await wa.sendText(
              from,
              'No missing checklist items can be marked N/A right now (at least one non-photo document is required).'
            );
            session.state = BOT_STATES.UPLOAD;
            await session.save();
            return;
          }

          session.state = BOT_STATES.NA_DOC_SELECT;
          await session.save();
          await wa.sendListMenu(
            from,
            'Select which missing document is Not Applicable:',
            'Select Item',
            'Missing Items',
            check.missingDocs.slice(0, 10).map((doc, idx) => ({
              id: `NA_IDX_${idx}`,
              title: doc,
              description: 'Mark as Not Applicable with reason',
            }))
          );
          return;
        }
      }

      await finalizeAndCheckMissing(from, session, activity);
      return;
    }

    case BOT_STATES.NA_DOC_SELECT: {
      const activity = await Activity.findById(session.draftActivityId);
      const activityType = activity
        ? await ActivityType.findById(activity.activityTypeId)
        : null;
      const evidenceList = activity
        ? await Evidence.find({ activityId: activity._id })
        : [];
      const check = evaluateActivityCompleteness(activity, activityType, evidenceList);

      if (input.kind === 'interactive' && input.id.startsWith('NA_IDX_')) {
        const idx = parseInt(input.id.replace('NA_IDX_', ''), 10);
        const docName = check.missingDocs[idx];
        if (docName) {
          session.pendingNaDocType = docName;
          session.state = BOT_STATES.NA_REASON;
          await session.save();
          await wa.sendText(
            from,
            `Please type a short reason why *${docName}* is Not Applicable for "${activity.title}":`
          );
          return;
        }
      }
      await wa.sendText(from, 'Please select a missing item from the list, or send "Menu" to cancel.');
      return;
    }

    case BOT_STATES.NA_REASON: {
      if (input.kind !== 'text' || input.text.length < 3) {
        await wa.sendText(from, 'Please type a brief reason (at least 3 characters).');
        return;
      }
      const activity = await Activity.findById(session.draftActivityId);
      if (activity && session.pendingNaDocType) {
        activity.naExclusions.push({
          docType: session.pendingNaDocType,
          reason: input.text,
          markedAt: new Date(),
        });
        await activity.save();
      }
      session.pendingNaDocType = null;
      await session.save();
      await finalizeAndCheckMissing(from, session, activity);
      return;
    }

    default: {
      session.state = BOT_STATES.MENU;
      await session.save();
      await sendMainMenu(from, faculty);
    }
  }
}

module.exports = { handleIncomingMessage };
