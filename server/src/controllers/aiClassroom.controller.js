import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import sanitizeHtml from 'sanitize-html';
import AIClassroomCourse from '../models/AIClassroomCourse.js';
import AIClassroomEnrollment from '../models/AIClassroomEnrollment.js';
import { generateSkillCertificate } from '../services/skillCertificate.js';
import StudentIdentityVerification from '../models/StudentIdentityVerification.js';
import { isIdentityVerified, publicVerification, requireIdentityVerified } from '../services/identityVerification.service.js';

const cleanText = (value = '', max = 8000) => String(value ?? '').trim().slice(0, max);
const safeUrl = (value = '') => {
  const text = cleanText(value, 1200);
  if (!text) return '';
  try {
    const url = new URL(text);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch { return ''; }
};
const safeVideoUrl = (value = '') => {
  const text = cleanText(value, 1200);
  if (!text) return '';
  if (/^\/uploads\/videos\/[a-zA-Z0-9._-]+$/.test(text)) return text;
  let url;
  try {
    url = new URL(text);
  } catch {
    throw Object.assign(new Error('Video URL must be a valid YouTube or Bunny URL'), { statusCode: 400 });
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const isYoutube = host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be'
    || host === 'youtube-nocookie.com' || host.endsWith('.youtube-nocookie.com');
  const isBunny = host === 'mediadelivery.net' || host.endsWith('.mediadelivery.net')
    || host === 'bunny.net' || host.endsWith('.bunny.net');
  if (!['http:', 'https:'].includes(url.protocol) || (!isYoutube && !isBunny)) {
    throw Object.assign(new Error('Only YouTube and Bunny Stream video URLs are allowed'), { statusCode: 400 });
  }
  return url.toString();
};
const safeNotes = (value = '') => sanitizeHtml(String(value || ''), {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'sup', 'sub', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre'],
  allowedAttributes: {},
});

const slugify = (value = '') => cleanText(value, 120)
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

const clamp = (value, min, max, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};

const normalizeQuestion = (question = {}) => {
  const options = (Array.isArray(question.options) ? question.options : [])
    .map((option) => cleanText(option, 1000))
    .filter(Boolean)
    .slice(0, 8);
  if (!cleanText(question.question, 3000) || options.length < 2) return null;
  const output = {
    question: cleanText(question.question, 3000),
    options,
    correctIndex: clamp(question.correctIndex, 0, options.length - 1, 0),
    explanation: cleanText(question.explanation, 3000),
  };
  if (mongoose.isValidObjectId(question._id)) output._id = question._id;
  return output;
};

const normalizeAssessment = (assessment = {}, defaults = {}) => ({
  title: cleanText(assessment.title || defaults.title || 'Knowledge Check', 200),
  passPercentage: clamp(assessment.passPercentage, 0, 100, defaults.passPercentage ?? 60),
  questions: (Array.isArray(assessment.questions) ? assessment.questions : [])
    .map(normalizeQuestion)
    .filter(Boolean),
});

const normalizeProject = (project = {}) => ({
  title: cleanText(project.title, 250),
  brief: cleanText(project.brief, 5000),
  deliverables: (Array.isArray(project.deliverables) ? project.deliverables : [])
    .map((item) => cleanText(item, 500))
    .filter(Boolean)
    .slice(0, 20),
  rubric: (Array.isArray(project.rubric) ? project.rubric : [])
    .map((item) => ({
      criterion: cleanText(item.criterion, 500),
      points: clamp(item.points, 0, 100, 0),
    }))
    .filter((item) => item.criterion)
    .slice(0, 20),
});

const normalizeModule = (module = {}, index = 0) => {
  const output = {
    title: cleanText(module.title, 250),
    description: cleanText(module.description, 3000),
    duration: cleanText(module.duration || '30 min', 100),
    videoUrl: safeVideoUrl(module.videoUrl),
    notesHtml: safeNotes(module.notesHtml),
    learningGoals: (Array.isArray(module.learningGoals) ? module.learningGoals : [])
      .map((item) => cleanText(item, 500))
      .filter(Boolean)
      .slice(0, 20),
    quiz: normalizeAssessment(module.quiz, { title: 'Knowledge Check', passPercentage: 60 }),
    project: normalizeProject(module.project),
    order: clamp(module.order, 0, 10000, index),
    isPublished: module.isPublished !== false,
  };
  if (mongoose.isValidObjectId(module._id)) output._id = module._id;
  return output;
};

const normalizeCoursePayload = (body = {}, existing = null) => {
  const title = cleanText(body.title, 250);
  const slug = slugify(body.slug || title);
  const classes = [...new Set((Array.isArray(body.classes) ? body.classes : [])
    .map(Number)
    .filter((value) => Number.isInteger(value) && value >= 6 && value <= 12))]
    .sort((a, b) => a - b);
  if (!title) throw Object.assign(new Error('Course title is required'), { statusCode: 400 });
  if (!slug) throw Object.assign(new Error('A valid course slug is required'), { statusCode: 400 });
  if (!classes.length) throw Object.assign(new Error('Select at least one class from 6 to 12'), { statusCode: 400 });

  return {
    slug,
    title,
    eyebrow: cleanText(body.eyebrow || 'AI Learning Path', 180),
    shortDescription: cleanText(body.shortDescription, 1000),
    description: cleanText(body.description, 8000),
    coverImage: /^\/uploads\/images\/[a-zA-Z0-9._-]+$/.test(String(body.coverImage || '')) ? String(body.coverImage) : safeUrl(body.coverImage),
    classes,
    level: ['Explorer', 'Builder', 'Innovator'].includes(body.level) ? body.level : 'Explorer',
    duration: cleanText(body.duration || '4 weeks', 100),
    accent: ['cyan', 'violet', 'pink', 'amber', 'emerald', 'blue'].includes(body.accent) ? body.accent : 'cyan',
    icon: cleanText(body.icon || 'sparkles', 80),
    skills: (Array.isArray(body.skills) ? body.skills : [])
      .map((item) => cleanText(item, 180))
      .filter(Boolean)
      .slice(0, 30),
    instructor: cleanText(body.instructor || 'Ace AI Faculty', 180),
    certificateEnabled: body.certificateEnabled !== false,
    certificateTitle: cleanText(body.certificateTitle || 'Ace AI Classroom Certificate', 250),
    certificateTemplate: ['classic', 'modern', 'academic'].includes(body.certificateTemplate)
      ? body.certificateTemplate
      : existing?.certificateTemplate || 'classic',
    certificateSubtitle: cleanText(body.certificateSubtitle || 'For successfully completing all AI Classroom learning missions and the final evaluation', 400),
    certificateSignatoryName: cleanText(body.certificateSignatoryName || body.instructor || 'Ace AI Faculty', 180),
    certificateSignatoryRole: cleanText(body.certificateSignatoryRole || 'Course Director', 120),
    modules: (Array.isArray(body.modules) ? body.modules : [])
      .map(normalizeModule)
      .filter((module) => module.title),
    finalEvaluation: normalizeAssessment(body.finalEvaluation, { title: 'Final Evaluation', passPercentage: 70 }),
    isPublished: body.isPublished === true,
    order: clamp(body.order, 0, 10000, existing?.order || 0),
  };
};

const assertCoursePublishable = (course) => {
  const publishedModules = (course.modules || []).filter((module) => module.isPublished !== false);
  if (!publishedModules.length) throw Object.assign(new Error('Add at least one published module before publishing the course'), { statusCode: 400 });
  if (course.certificateEnabled !== false && !course.finalEvaluation?.questions?.length) {
    throw Object.assign(new Error('Add final evaluation questions before publishing a certificate course'), { statusCode: 400 });
  }
};

const findCourse = async (slug) => {
  const course = await AIClassroomCourse.findOne({ slug, isPublished: true });
  if (!course) {
    const error = new Error('AI Classroom course not found');
    error.statusCode = 404;
    throw error;
  }
  return course;
};

const findEnrollment = async (userId, courseId) => {
  const enrollment = await AIClassroomEnrollment.findOne({ user: userId, course: courseId });
  if (!enrollment) {
    const error = new Error('Enroll to start this course');
    error.statusCode = 403;
    throw error;
  }
  return enrollment;
};

const moduleRow = (enrollment, moduleId) => {
  let row = enrollment.modules.find((item) => String(item.moduleId) === String(moduleId));
  if (!row) {
    enrollment.modules.push({ moduleId });
    row = enrollment.modules[enrollment.modules.length - 1];
  }
  return row;
};

const requiredTasks = (module) => [
  ...(module.videoUrl ? ['videoCompleted'] : []),
  ...(module.notesHtml ? ['notesCompleted'] : []),
  ...(module.quiz?.questions?.length ? ['quizPassed'] : []),
  ...(module.project?.title ? ['projectApproved'] : []),
];

const taskDone = (task, progress) => task === 'projectApproved'
  ? progress?.project?.status === 'approved'
  : progress?.[task] === true;

const moduleComplete = (module, progress) => {
  const tasks = requiredTasks(module);
  return tasks.length > 0 && tasks.every((task) => taskDone(task, progress));
};

const buildSummary = (course, enrollment) => {
  const modules = course.modules.filter((module) => module.isPublished !== false);
  let totalTasks = 0;
  let completedTasks = 0;
  let approvedProjects = 0;
  let submittedProjects = 0;
  let completedModules = 0;
  modules.forEach((module) => {
    const progress = enrollment?.modules?.find((row) => String(row.moduleId) === String(module._id));
    const tasks = requiredTasks(module);
    totalTasks += tasks.length;
    completedTasks += tasks.filter((task) => taskDone(task, progress)).length;
    if (progress?.project?.submittedAt) submittedProjects += 1;
    if (progress?.project?.status === 'approved') approvedProjects += 1;
    if (moduleComplete(module, progress)) completedModules += 1;
  });
  const modulesReady = modules.length > 0 && completedModules === modules.length;
  return {
    enrolled: Boolean(enrollment),
    totalModules: modules.length,
    completedModules,
    totalTasks,
    completedTasks,
    progressPercentage: totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0,
    submittedProjects,
    approvedProjects,
    finalEvaluationUnlocked: modulesReady,
    finalEvaluationPassed: Boolean(enrollment?.finalEvaluation?.passed),
    certificateAvailable: Boolean(enrollment?.certificate?.number),
    certificateNumber: enrollment?.certificate?.number || '',
    certificateIssuedAt: enrollment?.certificate?.issuedAt || null,
    completedAt: enrollment?.completedAt || null,
    finalEvaluationPercentage: enrollment?.finalEvaluation?.percentage || 0,
  };
};

const stripAnswers = (assessment = {}) => ({
  title: assessment.title,
  passPercentage: assessment.passPercentage,
  questions: (assessment.questions || []).map((question) => ({
    _id: question._id,
    question: question.question,
    options: question.options,
  })),
});

const studentCourse = (course, enrolled) => {
  const output = course.toObject();
  output.modules = output.modules
    .filter((module) => module.isPublished !== false)
    .sort((a, b) => a.order - b.order)
    .map((module) => ({
      ...module,
      videoUrl: enrolled ? module.videoUrl : '',
      notesHtml: enrolled ? safeNotes(module.notesHtml) : '',
      quiz: enrolled ? stripAnswers(module.quiz) : { title: module.quiz?.title, passPercentage: module.quiz?.passPercentage, questions: [] },
    }));
  output.finalEvaluation = enrolled ? stripAnswers(output.finalEvaluation) : { title: output.finalEvaluation?.title, passPercentage: output.finalEvaluation?.passPercentage, questions: [] };
  return output;
};

const grade = (assessment, answers = []) => {
  const questions = assessment?.questions || [];
  let score = 0;
  const review = questions.map((question, index) => {
    const selected = Number(answers[index]);
    const correct = selected === question.correctIndex;
    if (correct) score += 1;
    return { selected, correct, correctIndex: question.correctIndex, explanation: question.explanation };
  });
  const percentage = questions.length ? Math.round((score / questions.length) * 10000) / 100 : 0;
  return { score, total: questions.length, percentage, passed: percentage >= Number(assessment.passPercentage || 60), review };
};

const maybeCompleteModule = (module, row) => {
  if (moduleComplete(module, row) && !row.completedAt) row.completedAt = new Date();
};

const maybeIssueCertificate = async (course, enrollment) => {
  if (course.certificateEnabled === false) return false;
  const summary = buildSummary(course, enrollment);
  if (!summary.finalEvaluationPassed || !summary.finalEvaluationUnlocked || enrollment.certificate.number) return false;
  if (!(await isIdentityVerified(enrollment.user))) return false;
  const completedAt = enrollment.completedAt || new Date();
  enrollment.completedAt = completedAt;
  const initials = course.slug.split('-').map((part) => part[0]).join('').slice(0, 4).toUpperCase();
  enrollment.certificate.number = `ACE-AI-${new Date().getFullYear()}-${initials}-${String(enrollment.user).slice(-6).toUpperCase()}-${String(enrollment._id).slice(-5).toUpperCase()}`;
  enrollment.certificate.issuedAt = completedAt;
  return true;
};

export const getAIClassroomCatalog = asyncHandler(async (req, res) => {
  const [courses, enrollments, verification] = await Promise.all([
    AIClassroomCourse.find({ isPublished: true }).sort({ order: 1, createdAt: 1 }).lean(),
    AIClassroomEnrollment.find({ user: req.user._id }).lean(),
    StudentIdentityVerification.findOne({ user: req.user._id }).lean(),
  ]);
  const enrollmentByCourse = new Map(enrollments.map((item) => [String(item.course), item]));
  const rows = courses.map((course) => {
    const enrollment = enrollmentByCourse.get(String(course._id));
    return {
      _id: course._id,
      slug: course.slug,
      title: course.title,
      eyebrow: course.eyebrow,
      shortDescription: course.shortDescription,
      coverImage: course.coverImage,
      classes: course.classes,
      level: course.level,
      duration: course.duration,
      accent: course.accent,
      icon: course.icon,
      skills: course.skills,
      moduleCount: course.modules.filter((module) => module.isPublished !== false).length,
      summary: buildSummary(course, enrollment),
    };
  });
  res.json({ courses: rows, verification: publicVerification(verification) });
});

export const adminListAIClassroomCourses = asyncHandler(async (_req, res) => {
  const [courses, enrollmentCounts] = await Promise.all([
    AIClassroomCourse.find().sort({ order: 1, createdAt: 1 }).lean(),
    AIClassroomEnrollment.aggregate([{ $group: { _id: '$course', count: { $sum: 1 } } }]),
  ]);
  const countMap = new Map(enrollmentCounts.map((row) => [String(row._id), row.count]));
  res.json(courses.map((course) => ({ ...course, enrollmentCount: countMap.get(String(course._id)) || 0 })));
});

export const adminGetAIClassroomCourse = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid course reference' });
  const course = await AIClassroomCourse.findById(req.params.id);
  if (!course) return res.status(404).json({ message: 'AI Classroom course not found' });
  res.json(course);
});

export const adminCreateAIClassroomCourse = asyncHandler(async (req, res) => {
  const payload = normalizeCoursePayload(req.body);
  if (payload.isPublished) assertCoursePublishable(payload);
  const duplicate = await AIClassroomCourse.exists({ slug: payload.slug });
  if (duplicate) return res.status(409).json({ message: 'This course slug is already in use' });
  const course = await AIClassroomCourse.create(payload);
  res.status(201).json(course);
});

export const adminUpdateAIClassroomCourse = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid course reference' });
  const course = await AIClassroomCourse.findById(req.params.id);
  if (!course) return res.status(404).json({ message: 'AI Classroom course not found' });
  const payload = normalizeCoursePayload(req.body, course);
  if (payload.isPublished) assertCoursePublishable(payload);
  const duplicate = await AIClassroomCourse.exists({ slug: payload.slug, _id: { $ne: course._id } });
  if (duplicate) return res.status(409).json({ message: 'This course slug is already in use' });
  Object.assign(course, payload);
  await course.save();
  res.json(course);
});

export const adminSetAIClassroomPublished = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid course reference' });
  const course = await AIClassroomCourse.findById(req.params.id);
  if (!course) return res.status(404).json({ message: 'AI Classroom course not found' });
  const isPublished = req.body.isPublished === true;
  if (isPublished) assertCoursePublishable(course);
  course.isPublished = isPublished;
  await course.save();
  res.json(course);
});

export const adminDeleteAIClassroomCourse = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid course reference' });
  const enrollmentCount = await AIClassroomEnrollment.countDocuments({ course: req.params.id });
  if (enrollmentCount) return res.status(409).json({ message: 'This course has student progress. Unpublish it instead of deleting it.' });
  const course = await AIClassroomCourse.findByIdAndDelete(req.params.id);
  if (!course) return res.status(404).json({ message: 'AI Classroom course not found' });
  res.json({ message: 'AI Classroom course deleted' });
});

export const getAIClassroomCourse = asyncHandler(async (req, res) => {
  const course = await findCourse(req.params.slug);
  const [enrollment, verification] = await Promise.all([
    AIClassroomEnrollment.findOne({ user: req.user._id, course: course._id }),
    StudentIdentityVerification.findOne({ user: req.user._id }).lean(),
  ]);
  res.json({
    course: studentCourse(course, Boolean(enrollment)),
    enrollment: enrollment?.toObject() || null,
    summary: buildSummary(course, enrollment),
    verification: publicVerification(verification),
  });
});

export const enrollAIClassroomCourse = asyncHandler(async (req, res) => {
  const course = await findCourse(req.params.slug);
  await requireIdentityVerified(req.user._id);
  const enrollment = await AIClassroomEnrollment.findOneAndUpdate(
    { user: req.user._id, course: course._id },
    { $setOnInsert: { user: req.user._id, course: course._id } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  res.status(201).json({ enrollment, summary: buildSummary(course, enrollment) });
});

export const completeAIClassroomTask = asyncHandler(async (req, res) => {
  const course = await findCourse(req.params.slug);
  const module = course.modules.id(req.params.moduleId);
  if (!module || module.isPublished === false) return res.status(404).json({ message: 'Lesson not found' });
  const task = cleanText(req.body.task, 40);
  if (!['videoCompleted', 'notesCompleted'].includes(task)) return res.status(400).json({ message: 'Invalid lesson task' });
  if (task === 'videoCompleted' && !module.videoUrl) return res.status(400).json({ message: 'This lesson has no recorded video yet' });
  if (task === 'notesCompleted' && !module.notesHtml) return res.status(400).json({ message: 'This lesson has no notes yet' });
  const enrollment = await findEnrollment(req.user._id, course._id);
  const row = moduleRow(enrollment, module._id);
  row[task] = true;
  maybeCompleteModule(module, row);
  await enrollment.save();
  res.json({ enrollment, summary: buildSummary(course, enrollment) });
});

export const submitAIClassroomQuiz = asyncHandler(async (req, res) => {
  const course = await findCourse(req.params.slug);
  const module = course.modules.id(req.params.moduleId);
  if (!module || module.isPublished === false) return res.status(404).json({ message: 'Lesson not found' });
  if (!module.quiz?.questions?.length) return res.status(400).json({ message: 'This lesson has no quiz' });
  const enrollment = await findEnrollment(req.user._id, course._id);
  const result = grade(module.quiz, req.body.answers);
  const row = moduleRow(enrollment, module._id);
  row.quizScore = result.score;
  row.quizTotal = result.total;
  row.quizPercentage = result.percentage;
  row.quizPassed = result.passed;
  row.quizAttempts += 1;
  maybeCompleteModule(module, row);
  await enrollment.save();
  res.json({ result, enrollment, summary: buildSummary(course, enrollment) });
});

export const submitAIClassroomProject = asyncHandler(async (req, res) => {
  const course = await findCourse(req.params.slug);
  const module = course.modules.id(req.params.moduleId);
  if (!module || module.isPublished === false) return res.status(404).json({ message: 'Lesson not found' });
  if (!module.project?.title) return res.status(400).json({ message: 'This lesson has no project' });
  const submissionText = cleanText(req.body.submissionText, 12000);
  const submissionUrl = safeUrl(req.body.submissionUrl);
  if (submissionText.length < 40 && !submissionUrl) return res.status(400).json({ message: 'Add a project explanation (at least 40 characters) or a valid output link' });
  const enrollment = await findEnrollment(req.user._id, course._id);
  const row = moduleRow(enrollment, module._id);
  row.project.submissionText = submissionText;
  row.project.submissionUrl = submissionUrl;
  row.project.submittedAt = new Date();
  row.project.status = 'pending';
  row.project.score = 0;
  row.project.feedback = '';
  row.project.reviewedAt = null;
  row.project.reviewedBy = null;
  row.completedAt = null;
  await enrollment.save();
  res.json({ enrollment, summary: buildSummary(course, enrollment) });
});

export const submitAIClassroomFinal = asyncHandler(async (req, res) => {
  const course = await findCourse(req.params.slug);
  const enrollment = await findEnrollment(req.user._id, course._id);
  const summary = buildSummary(course, enrollment);
  if (!summary.finalEvaluationUnlocked) return res.status(403).json({ message: 'Complete every lesson and get all projects approved first' });
  if (!course.finalEvaluation?.questions?.length) return res.status(400).json({ message: 'Final evaluation is not available yet' });
  const result = grade(course.finalEvaluation, req.body.answers);
  enrollment.finalEvaluation.score = result.score;
  enrollment.finalEvaluation.total = result.total;
  enrollment.finalEvaluation.percentage = result.percentage;
  enrollment.finalEvaluation.passed = result.passed;
  enrollment.finalEvaluation.attempts += 1;
  enrollment.finalEvaluation.submittedAt = new Date();
  await maybeIssueCertificate(course, enrollment);
  await enrollment.save();
  res.json({ result, enrollment, summary: buildSummary(course, enrollment) });
});

export const downloadAIClassroomCertificate = asyncHandler(async (req, res) => {
  const course = await findCourse(req.params.slug);
  await requireIdentityVerified(req.user._id);
  const enrollment = await AIClassroomEnrollment.findOne({ user: req.user._id, course: course._id });
  if (enrollment && !enrollment.certificate?.number) {
    await maybeIssueCertificate(course, enrollment);
    await enrollment.save();
  }
  await enrollment?.populate('user', 'name');
  if (!enrollment?.certificate?.number) return res.status(403).json({ message: 'Certificate is not available yet' });
  const pdf = await generateSkillCertificate({ student: enrollment.user, course, progress: enrollment });
  res.setHeader('Content-Type', 'application/pdf');
  const disposition = req.query.mode === 'view' ? 'inline' : 'attachment';
  res.setHeader('Content-Disposition', `${disposition}; filename="${enrollment.certificate.number}.pdf"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(pdf);
});

export const verifyAIClassroomCertificate = asyncHandler(async (req, res) => {
  const certificateNumber = cleanText(req.params.certificateNumber, 100).toUpperCase();
  const enrollment = await AIClassroomEnrollment.findOne({ 'certificate.number': certificateNumber })
    .populate('user', 'name')
    .populate('course', 'title certificateTitle slug classes');
  if (!enrollment || !enrollment.course) return res.status(404).json({ valid: false, message: 'No certificate was found with this number' });
  res.json({
    valid: true,
    certificateNumber: enrollment.certificate.number,
    studentName: enrollment.user?.name || 'Student',
    courseTitle: enrollment.course.certificateTitle || enrollment.course.title,
    courseSlug: enrollment.course.slug,
    classes: enrollment.course.classes,
    issuedAt: enrollment.certificate.issuedAt,
    finalScore: enrollment.finalEvaluation.percentage,
    issuer: 'Ace2Examz — Ace AI Classroom',
  });
});

export const adminAIProjectQueue = asyncHandler(async (_req, res) => {
  const enrollments = await AIClassroomEnrollment.find({ 'modules.project.status': { $in: ['pending', 'revision'] } })
    .populate('user', 'name email')
    .populate('course', 'title slug modules')
    .sort({ updatedAt: -1 });
  const queue = [];
  enrollments.forEach((enrollment) => {
    enrollment.modules.forEach((row) => {
      if (!['pending', 'revision'].includes(row.project?.status)) return;
      const module = enrollment.course?.modules?.id(row.moduleId);
      if (!module) return;
      queue.push({
        enrollmentId: enrollment._id,
        moduleId: row.moduleId,
        student: enrollment.user,
        course: { title: enrollment.course.title, slug: enrollment.course.slug },
        module: { title: module.title, project: module.project },
        submission: row.project,
      });
    });
  });
  res.json(queue);
});

export const adminReviewAIProject = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.enrollmentId) || !mongoose.isValidObjectId(req.params.moduleId)) {
    return res.status(400).json({ message: 'Invalid submission reference' });
  }
  const status = ['approved', 'revision'].includes(req.body.status) ? req.body.status : '';
  const score = Math.min(100, Math.max(0, Number(req.body.score) || 0));
  const feedback = cleanText(req.body.feedback, 5000);
  if (!status) return res.status(400).json({ message: 'Choose Approved or Needs revision' });
  if (status === 'approved' && score < 60) return res.status(400).json({ message: 'Approved projects need a score of at least 60' });
  if (!feedback) return res.status(400).json({ message: 'Add constructive feedback for the student' });
  const enrollment = await AIClassroomEnrollment.findById(req.params.enrollmentId);
  if (!enrollment) return res.status(404).json({ message: 'Enrollment not found' });
  const course = await AIClassroomCourse.findById(enrollment.course);
  const module = course?.modules?.id(req.params.moduleId);
  const row = enrollment.modules.find((item) => String(item.moduleId) === String(req.params.moduleId));
  if (!module || !row?.project?.submittedAt) return res.status(404).json({ message: 'Project submission not found' });
  row.project.status = status;
  row.project.score = score;
  row.project.feedback = feedback;
  row.project.reviewedAt = new Date();
  row.project.reviewedBy = req.user._id;
  maybeCompleteModule(module, row);
  await maybeIssueCertificate(course, enrollment);
  await enrollment.save();
  res.json({ message: status === 'approved' ? 'Project approved' : 'Revision requested', enrollment, summary: buildSummary(course, enrollment) });
});
