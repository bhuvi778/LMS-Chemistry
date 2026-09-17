import asyncHandler from 'express-async-handler';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import StudentIdentityVerification from '../models/StudentIdentityVerification.js';
import User from '../models/User.js';
import { notifyMany } from './notification.controller.js';
import { publicVerification } from '../services/identityVerification.service.js';

const PRIVATE_ROOT = path.resolve('private', 'identity-documents');
const clean = (value, max = 200) => String(value || '').trim().slice(0, max);
const fileRow = (file) => file ? ({
  filename: file.filename,
  originalName: clean(file.originalname, 180),
  mimeType: file.mimetype,
  size: file.size,
}) : null;

const removePrivateFile = (row) => {
  if (!row?.filename) return;
  const resolved = path.resolve(PRIVATE_ROOT, row.filename);
  if (!resolved.startsWith(`${PRIVATE_ROOT}${path.sep}`)) return;
  fs.promises.unlink(resolved).catch(() => {});
};

export const applyIdentityReviewDecision = (record, { status, reviewNote, reviewedBy, reviewedAt = new Date() }) => {
  record.status = status;
  record.reviewNote = reviewNote;
  record.reviewedAt = reviewedAt;
  record.reviewedBy = reviewedBy;
  record.verificationMethod = status === 'verified' ? 'manual_document' : '';
  // Protected source documents are intentionally retained for future read-only
  // audits/re-verification. Only authorized admin routes can stream these files.
  record.documentsDeletedAt = null;
  return record;
};

export const getMyIdentityVerification = asyncHandler(async (req, res) => {
  const record = await StudentIdentityVerification.findOne({ user: req.user._id }).lean();
  res.json(publicVerification(record));
});

export const submitIdentityVerification = asyncHandler(async (req, res) => {
  const schoolName = clean(req.body.schoolName);
  const schoolCity = clean(req.body.schoolCity);
  const schoolRollNumber = clean(req.body.schoolRollNumber, 100);
  const classLevel = Number(req.body.classLevel);
  if (!schoolName || !schoolCity || !schoolRollNumber || ![6, 7, 8, 9, 10, 11, 12].includes(classLevel)) {
    return res.status(400).json({ message: 'School name, city, class (6–12) and roll number are required' });
  }
  if (String(req.body.consentAccepted) !== 'true') {
    return res.status(400).json({ message: 'Consent is required to submit identity documents for verification' });
  }

  const aadhaarFile = req.files?.aadhaarCard?.[0];
  const schoolIdFile = req.files?.schoolIdCard?.[0];
  let record = await StudentIdentityVerification.findOne({ user: req.user._id });
  const wasVerified = record?.status === 'verified';
  const hasCompleteRetainedRecord = Boolean(
    record?.documents?.aadhaarCard?.filename
    && record?.documents?.schoolIdCard?.filename
    && record?.school?.classLevel,
  );
  if (wasVerified && hasCompleteRetainedRecord) return res.status(409).json({ message: 'Your identity record is already complete' });
  if (!aadhaarFile && !record?.documents?.aadhaarCard?.filename) return res.status(400).json({ message: 'Upload a masked Aadhaar card image or PDF' });
  if (!schoolIdFile && !record?.documents?.schoolIdCard?.filename) return res.status(400).json({ message: 'Upload the current school ID card image or PDF' });

  if (!record) record = new StudentIdentityVerification({ user: req.user._id });
  if (aadhaarFile) {
    removePrivateFile(record.documents?.aadhaarCard);
    record.documents.aadhaarCard = fileRow(aadhaarFile);
  }
  if (schoolIdFile) {
    removePrivateFile(record.documents?.schoolIdCard);
    record.documents.schoolIdCard = fileRow(schoolIdFile);
  }
  record.school = { name: schoolName, city: schoolCity, rollNumber: schoolRollNumber, classLevel };
  record.status = 'pending';
  record.submittedAt = new Date();
  record.consentAcceptedAt = new Date();
  record.reviewedAt = null;
  record.reviewedBy = null;
  record.reviewNote = '';
  record.verificationMethod = '';
  await record.save();
  if (wasVerified) {
    await User.updateOne({ _id: req.user._id }, { $set: { verifiedStudent: false, identityVerificationMethod: '' } });
  }

  const admins = await User.find({ role: 'admin', isActive: { $ne: false } }).select('_id').lean();
  await notifyMany(admins.map((row) => row._id), {
    title: 'Student verification pending',
    message: `${req.user.name || 'A student'} submitted Aadhaar and school documents for manual review.`,
    type: 'system',
    link: '/admin/sales/subscriptions?tab=verification',
    refId: record._id,
  });
  res.status(201).json({ message: 'Verification submitted for admin review', verification: publicVerification(record) });
});

export const adminListIdentityVerifications = asyncHandler(async (req, res) => {
  const filter = ['pending', 'verified', 'rejected'].includes(req.query.status) ? { status: req.query.status } : {};
  const records = await StudentIdentityVerification.find(filter)
    .populate('user', 'name email studentId phone verifiedStudent')
    .populate('reviewedBy', 'name email')
    .sort({ status: 1, submittedAt: -1 })
    .lean();
  res.json(records.map((record) => ({
    _id: record._id,
    user: record.user,
    status: record.status,
    school: record.school,
    submittedAt: record.submittedAt,
    reviewedAt: record.reviewedAt,
    reviewedBy: record.reviewedBy,
    reviewNote: record.reviewNote,
    verificationMethod: record.verificationMethod,
    documents: {
      aadhaarCard: Boolean(record.documents?.aadhaarCard?.filename),
      schoolIdCard: Boolean(record.documents?.schoolIdCard?.filename),
    },
    uidaiApiAvailable: Boolean(process.env.UIDAI_AUTH_ENABLED === 'true'),
  })));
});

export const adminReviewIdentityVerification = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid verification request' });
  const status = ['verified', 'rejected'].includes(req.body.status) ? req.body.status : '';
  const reviewNote = clean(req.body.reviewNote, 1200);
  if (!status) return res.status(400).json({ message: 'Choose verified or rejected' });
  if (status === 'rejected' && !reviewNote) return res.status(400).json({ message: 'Add a rejection reason for admin records' });
  const record = await StudentIdentityVerification.findById(req.params.id).populate('user', 'name');
  if (!record) return res.status(404).json({ message: 'Verification request not found' });

  applyIdentityReviewDecision(record, { status, reviewNote, reviewedBy: req.user._id });
  await record.save();
  await User.updateOne({ _id: record.user._id }, {
    $set: {
      verifiedStudent: status === 'verified',
      identityVerificationMethod: status === 'verified' ? 'manual_document' : '',
    },
  });

  // Per product requirement, the student is notified only after final approval.
  if (status === 'verified') {
    await notifyMany([record.user._id], {
      title: 'Identity verification approved',
      message: 'Your Aadhaar and school verification is complete. You can now enroll in AI Classroom and earn verified certificates.',
      type: 'enrollment',
      link: '/student/ace-skills/ai-classroom',
      refId: record._id,
    });
  }
  res.json({ message: status === 'verified' ? 'Student verified and notified' : 'Verification rejected', verification: publicVerification(record) });
});

export const adminOpenIdentityDocument = asyncHandler(async (req, res) => {
  const record = await StudentIdentityVerification.findById(req.params.id).lean();
  if (!record) return res.status(404).json({ message: 'Verification request not found' });
  const key = req.params.kind === 'aadhaar' ? 'aadhaarCard' : req.params.kind === 'school-id' ? 'schoolIdCard' : '';
  if (!key) return res.status(400).json({ message: 'Invalid document type' });
  const row = record.documents?.[key];
  if (!row?.filename) return res.status(404).json({ message: 'Document not found' });
  const resolved = path.resolve(PRIVATE_ROOT, row.filename);
  if (!resolved.startsWith(`${PRIVATE_ROOT}${path.sep}`) || !fs.existsSync(resolved)) return res.status(404).json({ message: 'Document file is unavailable' });
  res.setHeader('Content-Type', row.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(row.originalName || key)}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  fs.createReadStream(resolved).pipe(res);
});
