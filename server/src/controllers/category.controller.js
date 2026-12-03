import asyncHandler from 'express-async-handler';
import Category from '../models/Category.js';

const DEFAULT_CATEGORIES = [
  { name: 'CBSE', subcategories: ['Class 11', 'Class 12'] },
  { name: 'NEET', subcategories: ['Physics', 'Chemistry', 'Biology', 'Full Syllabus'] },
  { name: 'JEE', subcategories: ['JEE Main', 'JEE Advanced', 'Full Syllabus'] },
];

const getCategories = async (includeInactive = false) => {
  // Existing categories without a status remain active. Never seed replacements
  // just because all existing categories have been deactivated.
  let cats = await Category.find(includeInactive ? {} : { isActive: { $ne: false } }).sort({ name: 1 });
  if (cats.length === 0 && !(await Category.exists({}))) {
    cats = await Category.insertMany(DEFAULT_CATEGORIES);
  }
  return cats;
};

export const listCategories = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const cats = await getCategories();
  res.json(cats);
});

export const listAdminCategories = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const cats = await getCategories(true);
  res.json(cats);
});

const categoryFields = (body) => {
  if (Object.hasOwn(body, 'isActive') && typeof body.isActive !== 'boolean') {
    throw Object.assign(new Error('Category status must be true or false'), { statusCode: 400 });
  }
  return Object.fromEntries(['name', 'subcategories', 'icon', 'color', 'isActive']
    .filter((key) => Object.hasOwn(body, key)).map((key) => [key, body[key]]));
};

export const createCategory = asyncHandler(async (req, res) => {
  const cat = await Category.create(categoryFields(req.body));
  res.status(201).json(cat);
});

export const updateCategory = asyncHandler(async (req, res) => {
  const cat = await Category.findByIdAndUpdate(req.params.id, { $set: categoryFields(req.body) }, {
    new: true,
    runValidators: true,
  });
  if (!cat) {
    res.status(404);
    throw new Error('Category not found');
  }
  res.json(cat);
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const cat = await Category.findByIdAndDelete(req.params.id);
  if (!cat) {
    res.status(404);
    throw new Error('Category not found');
  }
  res.json({ message: 'Category deleted' });
});
