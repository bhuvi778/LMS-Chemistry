import Category from '../models/Category.js';
import Enrollment from '../models/Enrollment.js';
import TestSeriesEnrollment from '../models/TestSeriesEnrollment.js';
import '../models/Course.js';
import '../models/TestSeries.js';

const fail = (statusCode, message) => Object.assign(new Error(message), { statusCode });
const token = value => String(value || '').trim().toLowerCase();

// Category IDs keep saved settings stable when an administrator renames a category.
export const subscriptionSettingKey = (key, category) => category?._id ? `${key}:${category._id}` : key;
export const isNeetSubscriptionCategory = category => String(category?.name || '').split(/[+/,|&]/).some(part => /^NEET(?:\s*\(UG\)|\s+UG)?$/i.test(part.trim()));

export async function subscriptionCategoryContext(user, requested, { required = false, admin = false } = {}) {
  if (requested != null && (typeof requested !== 'string' || requested.length > 120)) throw fail(400, 'Invalid subscription category.');
  const all = await Category.find(admin ? {} : { isActive: { $ne: false } }).sort({ name: 1 }).select('name isActive').lean();
  let categories = all;
  if (user && user.role !== 'admin') {
    const [courses, series] = await Promise.all([
      Enrollment.find({ student: user._id, paymentStatus: 'paid' }).populate('course', 'category categories').lean(),
      TestSeriesEnrollment.find({ student: user._id, paymentStatus: 'paid' }).populate('testSeries', 'category categories').lean(),
    ]);
    const choices = new Set([user.category, ...courses.flatMap(row => [row.course?.category, ...(row.course?.categories || [])]), ...series.flatMap(row => [row.testSeries?.category, ...(row.testSeries?.categories || [])])].map(token).filter(Boolean));
    categories = all.filter(row => choices.has(token(row._id)) || choices.has(token(row.name)));
  }
  const matches = (row, value) => [token(row._id), token(row.name)].includes(token(value));
  let category = requested ? categories.find(row => matches(row, requested)) : categories.find(row => matches(row, user?.category));
  if (requested && !category) throw fail(user?.role === 'student' ? 403 : 400, 'Select an active category from your profile or enrolled courses.');
  if (!category && !requested) category = categories[0] || null;
  if (required && !category) throw fail(400, 'Set your exam category in My Profile or enroll in a category before choosing a subscription.');
  return { category, categories, categoryRequired: !category };
}

export async function adminSubscriptionCategory(req) {
  if (!req.query.category) throw fail(400, 'Select a category before saving subscription settings.');
  return (await subscriptionCategoryContext(req.user, req.query.category, { required: true, admin: true })).category;
}
