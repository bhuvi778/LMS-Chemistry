import asyncHandler from 'express-async-handler';
import Course from '../models/Course.js';
import Category from '../models/Category.js';
import Enrollment from '../models/Enrollment.js';
import { validateEmi } from '../utils/courseEmi.js';
import { isEnrollmentActive } from '../utils/vodSubscriptionAccess.js';

const COURSE_LIST_FIELDS = 'title slug category categories subCategories subject language thumbnail shortDescription description price mrp plans validity vodSubscription courseType isFree mistakeBook acePremium totalLessons instructor rating studentsEnrolled highlights batchInformation createdAt isPowerCourse isVodCourse powerCourseType powerCourseDuration isAdmissionClosed';

const applyCourseKindFilter = (filter, { isPowerCourse, isVodCourse }) => {
  if (isVodCourse === 'true') {
    filter.isVodCourse = true;
    filter.isPowerCourse = { $ne: true };
  } else if (isPowerCourse === 'true') {
    filter.isPowerCourse = true;
    filter.isVodCourse = { $ne: true };
  } else {
    filter.isPowerCourse = { $ne: true };
    filter.isVodCourse = { $ne: true };
  }
};

const normalizeCourseKind = (body = {}) => {
  for (const key of ['batch', 'pro', 'infinity']) if (body.plans?.[key]?.emi) {
    try { body.plans[key].emi = validateEmi(body.plans[key].emi); } catch (error) { throw Object.assign(error, { statusCode: 400 }); }
  }
  if (body.isVodCourse === true) {
    const isFree = body.isFree === true;
    const sourceSubscription = body.vodSubscription || {};
    const monthlyPrice = isFree ? 0 : Math.max(0, Number(sourceSubscription.monthly?.price ?? body.price) || 0);
    const quarterlyPrice = isFree ? 0 : Math.max(0, Number(sourceSubscription.quarterly?.price) || 0);
    const normalizeBillingOption = (source, price) => {
      const storedPlanAmount = Math.max(0, Number(source?.razorpayPlanAmount) || 0);
      const keepExistingPlan = storedPlanAmount === price && !!source?.razorpayPlanId;
      return {
        enabled: !isFree,
        price,
        razorpayPlanId: keepExistingPlan ? source.razorpayPlanId : '',
        razorpayPlanAmount: keepExistingPlan ? storedPlanAmount : 0,
      };
    };
    const price = monthlyPrice;
    const mrp = isFree ? 0 : Math.max(price, Number(body.mrp) || price);
    const trialDays = Math.max(0, Math.min(30, Number(sourceSubscription.trial?.days) || 3));
    const trialPrice = Math.max(0, Number(sourceSubscription.trial?.price) || 1);
    return {
      ...body,
      price,
      mrp,
      isVodCourse: true,
      isPowerCourse: false,
      courseType: 'recorded',
      dailyPlan: [],
      vodSubscription: {
        enabled: !isFree,
        trial: {
          enabled: !isFree && sourceSubscription.trial?.enabled !== false,
          days: trialDays,
          price: trialPrice,
        },
        monthly: normalizeBillingOption(sourceSubscription.monthly, monthlyPrice),
        quarterly: normalizeBillingOption(sourceSubscription.quarterly, quarterlyPrice),
      },
      plans: {
        batch: { name: 'VOD Subscription', enabled: true, price, mrp },
        pro: { name: 'Pro Plan', enabled: false, price: 0, mrp: 0 },
        infinity: { name: 'Infinity Plan', enabled: false, price: 0, mrp: 0, seatsLimit: 0, seatsReserved: 0, courses: [], powerCourses: [], vodCourses: [], testSeries: [] },
      },
    };
  }
  if (body.isPowerCourse === true) return { ...body, isPowerCourse: true, isVodCourse: false };
  return body;
};

export const listCourses = asyncHandler(async (req, res) => {
  const { category, q, featured, includeUnpublished, isPowerCourse, isVodCourse } = req.query;
  const filter = {};
  // Only admins can see unpublished courses
  const isAdmin = req.user?.role === 'admin';
  if (!(isAdmin && includeUnpublished === 'true')) {
    filter.isPublished = true;
  }
  if (category && category !== 'ALL') {
    filter.$or = [{ category }, { categories: category }];
  }
  if (featured === 'true') filter.isFeatured = true;
  if (q) filter.title = { $regex: q, $options: 'i' };
  
  applyCourseKindFilter(filter, { isPowerCourse, isVodCourse });

  const query = Course.find(filter).sort({ createdAt: -1 });
  // Student catalog cards never need embedded lessons, day plans, reviews or
  // editor data. Keeping those fields out prevents multi-hundred-KB responses.
  if (!isAdmin) query.select(COURSE_LIST_FIELDS);
  const courses = await query.lean();
  res.json(courses);
});

export const listPublicCourses = asyncHandler(async (req, res) => {
  const { category, q, featured, isPowerCourse, isVodCourse } = req.query;
  const filter = { isPublished: true };

  if (category && category !== 'ALL') {
    filter.$or = [{ category }, { categories: category }];
  }
  if (featured === 'true') filter.isFeatured = true;
  if (q) filter.title = { $regex: q, $options: 'i' };

  applyCourseKindFilter(filter, { isPowerCourse, isVodCourse });

  const courses = await Course.find(filter)
    .select(COURSE_LIST_FIELDS)
    .sort({ createdAt: -1 });

  res.json(courses);
});

// Homepage batches come from the LMS catalog, including Power and VOD batches.
// Prefer featured items; fill remaining places with the latest published batches.
export const listFeaturedBatches = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const courses = await Course.find({ isPublished: true }).select(`${COURSE_LIST_FIELDS} isFeatured`).sort({ isFeatured: -1, createdAt: -1, _id: -1 }).limit(6).lean();
  res.json(courses);
});

export const getCategories = asyncHandler(async (_req, res) => {
  const cats = await Category.find().sort({ name: 1 }).lean();
  // Return array of category names for backward compat
  res.json(cats.map((c) => c.name));
});

export const getCourse = asyncHandler(async (req, res) => {
  const param = req.params.id;
  // Support lookup by MongoDB ObjectId OR slug
  const isObjectId = /^[a-f\d]{24}$/i.test(param);
  const query = isObjectId
    ? Course.findById(param)
    : Course.findOne({ slug: param });
  const course = await query
    .populate('comboCourses', 'title slug thumbnail price mrp plans isFree courseType isPowerCourse powerCourseType powerCourseDuration startDate endDate')
    .populate('comboVodCourses', 'title slug thumbnail price mrp plans isFree courseType isVodCourse vodSubscription category categories subCategories')
    .populate('comboTestSeries', 'title slug thumbnail price mrp isFree')
    .populate('plans.infinity.courses', 'title slug thumbnail price mrp plans isFree courseType')
    .populate('plans.infinity.powerCourses', 'title slug thumbnail price mrp plans isFree courseType isPowerCourse powerCourseType powerCourseDuration startDate endDate')
    .populate('plans.infinity.vodCourses', 'title slug thumbnail price mrp plans isFree courseType isVodCourse vodSubscription category categories subCategories')
    .populate('plans.infinity.testSeries', 'title slug thumbnail price mrp isFree')
    .populate('reviews.student', 'name');
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }
  const enrolledInfinityCount = await Enrollment.countDocuments({
    course: course._id,
    planType: 'infinity',
  });
  const data = course.toObject();
  const hasAccess = req.user?.role === 'admin' || course.isFree || (req.user && isEnrollmentActive(await Enrollment.findOne({ student: req.user._id, course: course._id })));
  if (!hasAccess) {
    data.lessons = (data.lessons || []).map((row) => row.isFree ? row : { ...row, videoUrl: '', notes: '' });
    data.ytLectures = (data.ytLectures || []).map((row) => ({ ...row, youtubeUrl: '', notesPdfUrl: '' }));
    data.courseNotes = (data.courseNotes || []).map((row) => row.isFree ? row : { ...row, pdfUrl: '', content: '' });
    data.dailyPlan = (data.dailyPlan || []).map((row) => ({ ...row, videoUrl: '', notesUrl: '', assignmentUrl: '' }));
  }
  res.json({ ...data, enrolledInfinityCount });
});

export const createCourse = asyncHandler(async (req, res) => {
  console.log('createCourse payload:', req.body);
  const course = await Course.create(normalizeCourseKind(req.body));
  res.status(201).json(course);
});

export const updateCourse = asyncHandler(async (req, res) => {
  console.log('updateCourse payload:', req.body);
  const course = await Course.findByIdAndUpdate(req.params.id, normalizeCourseKind(req.body), {
    new: true,
    runValidators: true,
  });
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }
  res.json(course);
});

export const deleteCourse = asyncHandler(async (req, res) => {
  const course = await Course.findByIdAndDelete(req.params.id);
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }

  const [
    enrollmentCleanup,
    coursePdfCleanup,
    courseTestCleanup,
    courseSubjectCleanup,
    powerProgressCleanup,
    vodSubscriptionCleanup,
  ] = await Promise.all([
    Enrollment.deleteMany({ course: course._id }),
    import('../models/CoursePdf.js').then(({ default: CoursePdf }) => CoursePdf.deleteMany({ course: course._id })),
    import('../models/CourseTest.js').then(({ default: CourseTest }) => CourseTest.deleteMany({ course: course._id })),
    import('../models/CourseSubject.js').then(({ default: CourseSubject }) => CourseSubject.deleteMany({ course: course._id })),
    import('../models/PowerCourseProgress.js').then(({ default: PowerCourseProgress }) => PowerCourseProgress.deleteMany({ course: course._id })),
    import('../models/VodSubscription.js').then(({ default: VodSubscription }) => VodSubscription.deleteMany({ course: course._id })),
  ]);

  res.json({
    message: 'Course deleted',
    removedEnrollments: enrollmentCleanup.deletedCount || 0,
    removedCoursePdfs: coursePdfCleanup.deletedCount || 0,
    removedCourseTests: courseTestCleanup.deletedCount || 0,
    removedCourseSubjects: courseSubjectCleanup.deletedCount || 0,
    removedPowerProgress: powerProgressCleanup.deletedCount || 0,
    removedVodSubscriptions: vodSubscriptionCleanup.deletedCount || 0,
  });
});

// ─── POST /api/courses/:id/review ────────────────────────────────────────────
export const addReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;
  const ratingNum = Number(rating);
  if (!ratingNum || ratingNum < 1 || ratingNum > 5) {
    res.status(400);
    throw new Error('Rating must be between 1 and 5');
  }
  const course = await Course.findById(req.params.id);
  if (!course) { res.status(404); throw new Error('Course not found'); }

  if (req.user.role !== 'admin') {
    const enrolled = await Enrollment.exists({
      student: req.user._id,
      course: course._id,
      paymentStatus: 'paid',
    });
    if (!enrolled) {
      res.status(403);
      throw new Error('You can review this course after enrollment.');
    }
  }

  // Prevent duplicate reviews
  const already = (course.reviews || []).find(
    (r) => r.student?.toString() === req.user._id.toString()
  );
  if (already) {
    res.status(400);
    throw new Error('You have already reviewed this course');
  }

  course.reviews = course.reviews || [];
  course.reviews.push({
    student: req.user._id,
    studentName: req.user.name || 'Student',
    rating: ratingNum,
    comment: (comment || '').trim(),
  });

  // Recalculate average rating
  const total = course.reviews.reduce((sum, r) => sum + r.rating, 0);
  course.rating = Math.round((total / course.reviews.length) * 10) / 10;
  await course.save();

  res.status(201).json({ message: 'Review submitted', rating: course.rating });
});

export const duplicateCourse = asyncHandler(async (req, res) => {
  const original = await Course.findById(req.params.id);
  if (!original) {
    res.status(404);
    throw new Error('Course not found');
  }

  const courseData = original.toObject();
  delete courseData._id;
  delete courseData.slug;
  delete courseData.createdAt;
  delete courseData.updatedAt;

  // Reset ratings/reviews count if desired or copy them. We copy them but clear reviews for fresh start.
  courseData.reviews = [];
  courseData.rating = 4.8;
  courseData.studentsEnrolled = 0;

  courseData.title = `Copy of ${courseData.title}`;
  courseData.isPublished = false;

  const duplicated = await Course.create(courseData);
  res.status(201).json(duplicated);
});

