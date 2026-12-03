import asyncHandler from 'express-async-handler';
import Popup from '../models/Popup.js';

const editableFields = ['title', 'description', 'image', 'video', 'videoRatio', 'link', 'buttonText', 'type', 'isActive'];
const popupFields = (body) => Object.fromEntries(editableFields.filter((key) => Object.hasOwn(body, key)).map((key) => [key, body[key]]));

function validatePopup(popup) {
  const error = popup.validateSync();
  if (error) throw Object.assign(new Error(Object.values(error.errors).map((item) => item.message).join(' ')), { statusCode: 400 });
  if (popup.link && !/^(\/(?!\/|\\)|https?:\/\/)/i.test(popup.link)) {
    throw Object.assign(new Error('Use a relative page link starting with / or a full https:// URL.'), { statusCode: 400 });
  }
  if (popup.video && !/^(\/(?!\/|\\)|https?:\/\/)/i.test(popup.video)) {
    throw Object.assign(new Error('Use an uploaded video or a direct https:// video URL.'), { statusCode: 400 });
  }
}

// @desc    Get the active popup (there should be only one)
// @route   GET /api/popups/active
// @access  Authenticated
export const getActivePopup = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const popup = await Popup.findOne({ isActive: true }).sort({ updatedAt: -1, _id: -1 });
  res.json(popup || null);
});

// @desc    Get all popups for admin panel
// @route   GET /api/popups
// @access  Admin only
export const listPopups = asyncHandler(async (req, res) => {
  const popups = await Popup.find().sort({ createdAt: -1 });
  res.json(popups);
});

// @desc    Create a new popup
// @route   POST /api/popups
// @access  Admin only
export const createPopup = asyncHandler(async (req, res) => {
  const popup = new Popup(popupFields(req.body));
  validatePopup(popup);
  await popup.save();
  if (popup.isActive) await Popup.updateMany({ _id: { $ne: popup._id } }, { isActive: false });
  res.status(201).json(popup);
});

// @desc    Update a popup
// @route   PUT /api/popups/:id
// @access  Admin only
export const updatePopup = asyncHandler(async (req, res) => {
  const popup = await Popup.findById(req.params.id);
  if (!popup) {
    res.status(404);
    throw new Error('Popup not found');
  }
  popup.set(popupFields(req.body));
  validatePopup(popup);
  await popup.save();
  if (popup.isActive) await Popup.updateMany({ _id: { $ne: popup._id } }, { isActive: false });
  res.json(popup);
});

// @desc    Delete a popup
// @route   DELETE /api/popups/:id
// @access  Admin only
export const deletePopup = asyncHandler(async (req, res) => {
  const popup = await Popup.findByIdAndDelete(req.params.id);
  if (!popup) {
    res.status(404);
    throw new Error('Popup not found');
  }
  res.json({ message: 'Popup deleted successfully' });
});
