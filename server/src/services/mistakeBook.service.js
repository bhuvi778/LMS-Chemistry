import MistakeBookEntry from '../models/MistakeBookEntry.js';
import Category from '../models/Category.js';
import { getLmsPlans } from './lmsSubscription.service.js';
import { courseIncludesMistakeBook } from '../utils/mistakeBook.js';
import { activeCourseEnrollments } from './courseEntitlements.service.js';
import { getLmsAccess } from './lmsAccess.service.js';
import MistakeBookGrant from '../models/MistakeBookGrant.js';
import MistakeBookManualGrant from '../models/MistakeBookManualGrant.js';
import MistakeBookTrial from '../models/MistakeBookTrial.js';
import { getMistakeBookPlans } from './mistakeBookBilling.service.js';
import { subscriptionCategoryContext } from './subscriptionCategory.service.js';

const sameCategory = (a, b) => Boolean(a && b && String(a._id || a) === String(b._id || b));
const findCategory = (categories, id, name) => id
  ? categories.find(row => sameCategory(row, id)) || null
  : categories.find(row => row.name.toLowerCase() === String(name || '').trim().toLowerCase()) || null;

// Old packs did not store their category. Recover the purchase snapshot first,
// then historical usage, and finally bind an unused legacy allowance once to
// the current profile/enrollment category. Later profile edits cannot move it.
async function captureLegacyCategory(Model, row, categories, fallback) {
  if (!row || row.subscriptionCategory) return row;
  let category = findCategory(categories, row.payment?.subscriptionCategory, row.payment?.subscriptionCategoryName || row.subscriptionCategoryName);
  if (!category && !row.payment?.subscriptionCategory) {
    const quota = Model === MistakeBookTrial ? { $or: [{ quotaKey: 'free' }, { quotaKey: { $exists: false } }] } : { quotaKey: String(row._id) };
    const first = await MistakeBookEntry.findOne({ student: row.student, ...quota, exam: { $exists: true } }).sort({ createdAt: 1, _id: 1 }).select('exam').lean();
    category = findCategory(categories, null, first?.exam) || fallback;
  }
  if (!category) return row;
  const snapshot = { subscriptionCategory: category._id, subscriptionCategoryName: category.name };
  const saved = await Model.findOneAndUpdate({ _id: row._id, subscriptionCategory: null }, { $set: snapshot }, { new: true }).select('subscriptionCategory subscriptionCategoryName').lean()
    || await Model.findById(row._id).select('subscriptionCategory subscriptionCategoryName').lean();
  return { ...row, ...saved };
}

export async function getMistakeBookAccess(user, now = new Date()) {
  const [context, premiumAccess, courses, rawPaidGrants, counts, rawTrial, rawManualGrants, allCategories] = await Promise.all([
    subscriptionCategoryContext(user), getLmsAccess(user, now), activeCourseEnrollments(user._id, now),
    MistakeBookGrant.find({ student: user._id }).populate('payment', 'subscriptionCategory subscriptionCategoryName').sort({ endsAt: 1, _id: 1 }).lean(),
    MistakeBookEntry.aggregate([{ $match: { student: user._id } }, { $group: { _id: { $ifNull: ['$quotaKey', 'legacy'] }, used: { $sum: 1 } } }]),
    MistakeBookTrial.findOne({ student: user._id }).lean(), MistakeBookManualGrant.find({ student: user._id }).lean(),
    Category.find().select('name isActive').lean(),
  ]);
  const profileCategory = context.category;
  const [paidGrants, manualGrants, trialRecord] = await Promise.all([
    Promise.all(rawPaidGrants.map(row => captureLegacyCategory(MistakeBookGrant, row, allCategories, profileCategory))),
    Promise.all(rawManualGrants.map(row => captureLegacyCategory(MistakeBookManualGrant, row, allCategories, profileCategory))),
    captureLegacyCategory(MistakeBookTrial, rawTrial, allCategories, profileCategory),
  ]);
  const categories = allCategories.filter(row => row.isActive !== false);
  const categoryOf = row => findCategory(categories, row?.subscriptionCategory, row?.subscriptionCategoryName);
  const usage = Object.fromEntries(counts.map(row => [row._id, row.used]));
  const legacyUsed = usage.legacy || 0;
  const grants = [...paidGrants, ...manualGrants].sort((a, b) => new Date(a.endsAt) - new Date(b.endsAt) || String(a._id).localeCompare(String(b._id)));
  const subscriptions = grants.map(row => {
    const used = usage[String(row._id)] || 0; const remaining = Math.max(0, row.limit - used);
    return { _id: row._id, planKey: row.planKey, planName: row.planName, limit: row.limit, used, remaining, endsAt: row.endsAt,
      category: categoryOf(row), subscriptionCategory: row.subscriptionCategory || null, subscriptionCategoryName: categoryOf(row)?.name || row.subscriptionCategoryName || '',
      source: row.requestId ? 'manual' : 'online',
      status: row.revokedAt ? 'revoked' : new Date(row.endsAt) <= now ? 'expired' : remaining === 0 ? 'exhausted' : 'active' };
  });
  const activeSubscriptions = subscriptions.filter(row => row.status === 'active' && row.category);
  const trialCategory = categoryOf(trialRecord);
  const trialExpired = Boolean(trialRecord?.endsAt && new Date(trialRecord.endsAt) <= now);
  const trialUsed = trialRecord ? Math.min(trialRecord.limit, legacyUsed + (usage.free || 0)) : 0;
  const trialRemaining = trialRecord && !trialExpired && trialCategory ? Math.max(0, trialRecord.limit - trialUsed) : 0;
  const preferProfile = choices => choices.filter(Boolean).find(row => sameCategory(row, profileCategory)) || choices.find(Boolean) || null;
  const courseCategory = course => preferProfile(categories.filter(row => [course.category, ...(course.categories || [])].some(value => String(value || '').trim().toLowerCase() === row.name.toLowerCase() || sameCategory(row, value))));
  const included = courses.filter(row => courseIncludesMistakeBook(row.course, row.planType));
  const premiumCategory = premiumAccess.subscriptionCategory
    ? findCategory(categories, premiumAccess.subscriptionCategory)
    : premiumAccess.source === 'course'
      ? courseCategory(courses.find(row => row.course.acePremium?.enabled && (row.course.acePremium.plans || []).includes(row.planType || 'batch'))?.course || {})
      : profileCategory;
  const premiumPlans = await getLmsPlans(premiumCategory);
  const premiumEnabled = premiumPlans.mistakeBook.premiumEnabled && premiumAccess.accessActive && Boolean(premiumCategory);
  // Retain the purchased category after exhaustion/expiry rather than silently
  // moving the Add Mistake form to an unrelated free trial.
  const category = preferProfile([...activeSubscriptions.map(row => row.category), ...subscriptions.filter(row => row.status !== 'revoked').map(row => row.category)])
    || preferProfile([premiumEnabled && premiumCategory, ...included.map(row => courseCategory(row.course))])
    || trialCategory || profileCategory;
  const [plans, config] = await Promise.all([getLmsPlans(category), getMistakeBookPlans(category || { name: '' })]);
  const premium = premiumEnabled && sameCategory(category, premiumCategory);
  const includedCourses = included.filter(row => sameCategory(courseCategory(row.course), category));
  const unlimited = user.role === 'admin' || premium || includedCourses.length > 0;
  const freeLimit = trialRecord?.limit ?? config.trial.limit;
  const freeUsed = Math.min(freeLimit, legacyUsed + (usage.free || 0));
  const freeRemaining = sameCategory(trialCategory, category) ? trialRemaining : 0;
  const paidRemaining = activeSubscriptions.filter(row => sameCategory(row.category, category)).reduce((sum, row) => sum + row.remaining, 0);
  const trial = {
    status: trialRecord ? trialExpired || !trialCategory ? 'expired' : trialRemaining > 0 ? 'active' : 'exhausted' : config.trial.enabled ? 'not_started' : 'disabled',
    eligible: !trialRecord && config.trial.enabled, category: trialCategory,
    limit: freeLimit, days: trialRecord?.days ?? config.trial.days,
    startedAt: trialRecord?.startedAt || null, endsAt: trialRecord?.endsAt || null,
  };
  return {
    category, categoryLocked: user.role !== 'admin', unlimited, used: freeUsed, freeUsed, legacyUsed, freeRemaining, paidRemaining, subscriptions,
    freeLimit, trial, remaining: unlimited ? null : freeRemaining + paidRemaining,
    canCreate: unlimited || freeRemaining + paidRemaining > 0,
    source: user.role === 'admin' ? 'admin' : premium ? 'premium' : includedCourses.length ? 'course' : paidRemaining > 0 ? 'subscription' : 'free',
    premiumAvailable: plans.mistakeBook.premiumEnabled,
    courses: courses.filter(row => user.role === 'admin' || sameCategory(courseCategory(row.course), category)).map(row => ({ _id: row.course._id, title: row.course.title, exam: category?.name || '', included: courseIncludesMistakeBook(row.course, row.planType) })),
  };
}
