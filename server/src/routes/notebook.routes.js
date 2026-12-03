import { Router } from 'express';
import asyncHandler from 'express-async-handler';
import { protect } from '../middleware/auth.js';
import Notebook from '../models/Notebook.js';
import NotebookPage from '../models/NotebookPage.js';
import { fail, notebookFields, pageFields } from '../utils/notebook.js';

const router = Router();
const summary = 'pageNumber title bookmarked version updatedAt questions.id questions.completed';
const present = document => {
  const row = document.toObject ? document.toObject() : { ...document };
  delete row.student; delete row.deletedAt; delete row.__v; delete row.text;
  return row;
};

router.use(protect, (_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
for (const name of ['notebookId', 'pageId']) router.param(name, (_req, _res, next, value) => next(/^[a-f\d]{24}$/i.test(value) ? undefined : fail(400, 'Invalid notebook or page ID.')));

router.get('/', asyncHandler(async (req, res) => {
  const notebooks = await Notebook.find({ student: req.user._id, deletedAt: null }).sort({ pinned: -1, updatedAt: -1 }).lean();
  const counts = await NotebookPage.aggregate([
    { $match: { student: req.user._id, notebook: { $in: notebooks.map(row => row._id) } } },
    { $group: { _id: '$notebook', pageCount: { $sum: 1 }, questionCount: { $sum: { $size: '$questions' } } } },
  ]);
  const map = new Map(counts.map(row => [String(row._id), row]));
  res.json({ notebooks: notebooks.map(row => ({ ...present(row), pageCount: map.get(String(row._id))?.pageCount || 0, questionCount: map.get(String(row._id))?.questionCount || 0 })) });
}));

router.post('/', asyncHandler(async (req, res) => {
  const fields = notebookFields(req.body);
  const notebook = await Notebook.create({ ...fields, student: req.user._id, nextPageNumber: 1 });
  try {
    const page = await NotebookPage.create({ notebook: notebook._id, student: req.user._id, pageNumber: 1, title: 'My first page' });
    res.status(201).json({ notebook: present(notebook), page: present(page) });
  } catch (error) { await Notebook.deleteOne({ _id: notebook._id }); throw error; }
}));

router.use('/:notebookId', asyncHandler(async (req, _res, next) => {
  const notebook = await Notebook.findOne({ _id: req.params.notebookId, student: req.user._id, deletedAt: null });
  if (!notebook) throw fail(404, 'Notebook not found.');
  req.notebook = notebook;
  next();
}));

router.get('/:notebookId', asyncHandler(async (req, res) => {
  const pages = await NotebookPage.find({ notebook: req.notebook._id, student: req.user._id }).select(summary).sort({ pageNumber: 1 }).lean();
  res.json({ notebook: present(req.notebook), pages: pages.map(page => ({ ...present(page), questionCount: page.questions.length, completedCount: page.questions.filter(question => question.completed).length, questions: undefined })) });
}));

router.patch('/:notebookId', asyncHandler(async (req, res) => {
  const fields = notebookFields(req.body, true);
  const notebook = await Notebook.findOneAndUpdate({ _id: req.notebook._id, student: req.user._id, deletedAt: null }, { $set: fields }, { new: true });
  if (!notebook) throw fail(404, 'Notebook not found.');
  res.json(present(notebook));
}));

router.delete('/:notebookId', asyncHandler(async (req, res) => {
  await Notebook.updateOne({ _id: req.notebook._id, student: req.user._id }, { $set: { deletedAt: new Date() } });
  await NotebookPage.deleteMany({ notebook: req.notebook._id, student: req.user._id });
  res.status(204).end();
}));

router.post('/:notebookId/pages', asyncHandler(async (req, res) => {
  const notebook = await Notebook.findOneAndUpdate({ _id: req.notebook._id, student: req.user._id, deletedAt: null }, { $inc: { nextPageNumber: 1 } }, { new: true });
  if (!notebook) throw fail(404, 'Notebook not found.');
  const page = await NotebookPage.create({ notebook: notebook._id, student: req.user._id, pageNumber: notebook.nextPageNumber, title: `Page ${notebook.nextPageNumber}` });
  if (!await Notebook.exists({ _id: notebook._id, deletedAt: null })) {
    await NotebookPage.deleteOne({ _id: page._id });
    throw fail(404, 'Notebook was deleted.');
  }
  res.status(201).json(present(page));
}));

const pageFilter = req => ({ _id: req.params.pageId, notebook: req.notebook._id, student: req.user._id });
router.get('/:notebookId/pages/:pageId', asyncHandler(async (req, res) => {
  const page = await NotebookPage.findOne(pageFilter(req));
  if (!page) throw fail(404, 'Page not found.');
  res.json(present(page));
}));

router.put('/:notebookId/pages/:pageId', asyncHandler(async (req, res) => {
  const fields = pageFields(req.body);
  const page = await NotebookPage.findOneAndUpdate({ ...pageFilter(req), version: req.body.version }, { $set: fields, $inc: { version: 1 } }, { new: true });
  if (!page) {
    if (!await NotebookPage.exists(pageFilter(req))) throw fail(404, 'Page not found.');
    throw fail(409, 'This page changed in another tab. Download your draft, then reload the latest page.');
  }
  await Notebook.updateOne({ _id: req.notebook._id, deletedAt: null }, { $set: { updatedAt: new Date() } });
  res.json(present(page));
}));

router.delete('/:notebookId/pages/:pageId', asyncHandler(async (req, res) => {
  if (!Number.isSafeInteger(req.body?.version) || req.body.version < 0) throw fail(400, 'A valid page version is required.');
  const result = await NotebookPage.deleteOne({ ...pageFilter(req), version: req.body.version });
  if (!result.deletedCount) {
    if (!await NotebookPage.exists(pageFilter(req))) throw fail(404, 'Page not found.');
    throw fail(409, 'This page changed in another tab. Reload before deleting it.');
  }
  res.status(204).end();
}));

export default router;
