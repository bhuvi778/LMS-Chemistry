import crypto from 'crypto';
import Razorpay from 'razorpay';
import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import StoreBook from '../models/StoreBook.js';
import StoreOrder from '../models/StoreOrder.js';
import StoreReview from '../models/StoreReview.js';
import User from '../models/User.js';
import { calculateInternetHandling } from '../utils/pricing.js';
import {
  STORE_FREE_DELIVERY_THRESHOLD,
  qualifiesForFreeStoreDelivery,
  resolveStoreDeliveryCharge,
} from '../utils/storeDelivery.js';
import { notifyMany } from './notification.controller.js';

const STORE_COD_CHARGE = 49;

const makeSlug = (value = '') => String(value)
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)/g, '') || `book-${Date.now()}`;

const uniqueSlug = async (title, requestedSlug, excludeId = null) => {
  const root = makeSlug(requestedSlug || title);
  let slug = root;
  let suffix = 2;
  while (await StoreBook.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) {
    slug = `${root}-${suffix++}`;
  }
  return slug;
};

const makeOrderNumber = () => `ACE-STORE-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

const getRazorpay = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    const error = new Error('Razorpay payment gateway is not configured');
    error.statusCode = 503;
    throw error;
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
};

const normalizeBookPayload = (body = {}) => {
  const productType = ['book', 'merchandise', 'stationery'].includes(body.productType) ? body.productType : 'book';
  const accessType = body.accessType === 'free' ? 'free' : 'paid';
  const requiresShipping = body.requiresShipping !== false;
  const price = accessType === 'free' ? 0 : Math.max(0, Number(body.price) || 0);
  const mrp = Math.max(price, Number(body.mrp) || price);
  const deliveryMinDays = Math.min(30, Math.max(1, Number(body.deliveryMinDays) || 3));
  const deliveryMaxDays = Math.min(45, Math.max(deliveryMinDays, Number(body.deliveryMaxDays) || 7));
  return {
    productType,
    title: String(body.title || '').trim(),
    subtitle: String(body.subtitle || '').trim(),
    description: String(body.description || '').trim(),
    highlights: (Array.isArray(body.highlights) ? body.highlights : [])
      .map((item) => String(item || '').trim()).filter(Boolean).slice(0, 20),
    images: (Array.isArray(body.images) ? body.images : [])
      .map((item) => String(item || '').trim()).filter(Boolean).slice(0, 5),
    category: String(body.category || 'All Books').trim(),
    targetExam: String(body.targetExam || '').trim(),
    subject: String(body.subject || '').trim(),
    author: String(body.author || '').trim(),
    publisher: String(body.publisher || 'Ace2Examz').trim(),
    language: String(body.language || 'English').trim(),
    edition: String(body.edition || '').trim(),
    binding: String(body.binding || 'Paperback').trim(),
    isbn: String(body.isbn || '').trim(),
    pages: Math.max(0, Number(body.pages) || 0),
    accessType,
    price,
    mrp,
    stock: Number.isFinite(Number(body.stock)) ? Math.max(-1, Number(body.stock)) : -1,
    deliveryCharge: requiresShipping ? Math.max(0, Number(body.deliveryCharge) || 0) : 0,
    prepaidFreeDeliveryThreshold: requiresShipping ? STORE_FREE_DELIVERY_THRESHOLD : 0,
    codAvailable: requiresShipping && body.codAvailable !== false,
    codCharge: requiresShipping && body.codAvailable !== false ? STORE_COD_CHARGE : 0,
    deliveryMinDays,
    deliveryMaxDays,
    requiresShipping,
    shippingNote: String(body.shippingNote || '').trim(),
    isPublished: body.isPublished !== false,
    showOnPublicStore: body.showOnPublicStore !== false,
    isFeatured: Boolean(body.isFeatured),
    order: Number(body.order) || 0,
  };
};

const publicBook = (book, purchasedBookIds) => ({
  ...book,
  freeDeliveryThreshold: STORE_FREE_DELIVERY_THRESHOLD,
  codCharge: book.codAvailable !== false && book.requiresShipping ? STORE_COD_CHARGE : 0,
  isPurchased: purchasedBookIds.has(String(book._id)),
  isSoldOut: Number(book.stock) === 0,
});

const getPurchasedBookIds = async (userId) => {
  if (!userId) return new Set();
  const rows = await StoreOrder.find({
    student: userId,
    paymentStatus: { $in: ['paid', 'free', 'cod_pending', 'cod_collected'] },
    fulfillmentStatus: { $ne: 'cancelled' },
  }).select('book').lean();
  return new Set(rows.map((row) => String(row.book)));
};

const validateAddress = (book, input = {}) => {
  const address = {
    fullName: String(input.fullName || '').trim(),
    phone: String(input.phone || '').trim(),
    line1: String(input.line1 || '').trim(),
    line2: String(input.line2 || '').trim(),
    city: String(input.city || '').trim(),
    state: String(input.state || '').trim(),
    pincode: String(input.pincode || '').trim(),
  };
  if (book.requiresShipping) {
    const required = ['fullName', 'phone', 'line1', 'city', 'state', 'pincode'];
    if (required.some((field) => !address[field])) {
      const error = new Error('Complete delivery address is required');
      error.statusCode = 400;
      throw error;
    }
    if (!/^\d{6}$/.test(address.pincode)) {
      const error = new Error('Please enter a valid 6-digit pincode');
      error.statusCode = 400;
      throw error;
    }
  }
  return address;
};

const productLabel = (book) => {
  if (book?.productType === 'merchandise') return 'merchandise product';
  if (book?.productType === 'stationery') return 'stationery product';
  return 'book';
};

const notifyOrderCreated = async (order, book, student) => {
  try {
    const method = order.source === 'cod' ? 'Cash on Delivery' : order.paymentStatus === 'free' ? 'Free' : 'Prepaid';
    await notifyMany([student._id], {
      title: 'Ace E- Store order confirmed',
      message: `${book.title} is confirmed (${method}). Order ${order.orderNumber}.`,
      link: '/student/orders',
      image: book.images?.[0] || '',
      type: 'store_order',
      refId: order._id,
    });
    const admins = await User.find({ role: 'admin', isActive: { $ne: false } }).select('_id');
    if (admins.length) {
      await notifyMany(admins.map((admin) => admin._id), {
        title: 'New Ace E- Store order',
        message: `${student.name || 'A student'} ordered ${book.title} via ${method}. Order: ${order.orderNumber}.`,
        link: '/admin/ace-store?tab=orders',
        image: book.images?.[0] || '',
        type: 'store_order',
        refId: order._id,
      });
    }
  } catch (error) {
    console.error('[Ace E- Store] Order notification failed:', error.message);
  }
};

const notifyOrderStatusChanged = async (order, book, student, statusNote = '') => {
  const statusLabels = {
    assigned: 'confirmed', processing: 'being processed', shipped: 'shipped',
    delivered: 'delivered', cancelled: 'cancelled',
  };
  const tracking = order.trackingId ? ` Tracking ID: ${order.trackingId}.` : '';
  const eta = order.estimatedDeliveryDate
    ? ` Expected delivery: ${new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN')}.`
    : '';
  const payment = order.source === 'cod'
    ? order.paymentStatus === 'cod_collected' ? ' Cash on Delivery payment collected.' : ' Payment is due on delivery.'
    : '';
  try {
    await notifyMany([student._id], {
      title: `Order ${statusLabels[order.fulfillmentStatus] || 'updated'}`,
      message: `${book.title} is ${statusLabels[order.fulfillmentStatus] || order.fulfillmentStatus}.${tracking}${eta}${payment}${statusNote ? ` ${statusNote}` : ''}`,
      link: '/student/orders',
      image: book.images?.[0] || '',
      type: 'store_order',
      refId: order._id,
    });
    const admins = await User.find({ role: 'admin', isActive: { $ne: false } }).select('_id');
    if (admins.length) {
      await notifyMany(admins.map((admin) => admin._id), {
        title: 'Ace E- Store order status updated',
        message: `${order.orderNumber} for ${student.name || 'student'} is now ${order.fulfillmentStatus}.${tracking}`,
        link: '/admin/ace-store?tab=orders',
        image: book.images?.[0] || '',
        type: 'store_order',
        refId: order._id,
      });
    }
  } catch (error) {
    console.error('[Ace E- Store] Status notification failed:', error.message);
  }
};

const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const recalculateBookRating = async (bookId) => {
  const [summary] = await StoreReview.aggregate([
    { $match: { book: new mongoose.Types.ObjectId(bookId), isPublished: true } },
    { $group: { _id: '$book', averageRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
  ]);
  await StoreBook.findByIdAndUpdate(bookId, {
    averageRating: summary ? Math.round(summary.averageRating * 10) / 10 : 0,
    reviewCount: summary?.reviewCount || 0,
  });
};

const findReviewOrder = async (studentId, book) => StoreOrder.findOne({
  student: studentId,
  book: book._id,
  paymentStatus: { $in: ['paid', 'free', 'cod_pending', 'cod_collected'] },
  fulfillmentStatus: book.requiresShipping ? 'delivered' : { $ne: 'cancelled' },
}).sort({ createdAt: -1 });

export const getStoreDeliveryOptions = asyncHandler(async (req, res) => {
  const book = await StoreBook.findOne({ _id: req.params.bookId, isPublished: true }).lean();
  if (!book) { res.status(404); throw new Error('Product not found'); }
  const pincode = String(req.query.pincode || '').trim();
  if (!/^\d{6}$/.test(pincode)) { res.status(400); throw new Error('Enter a valid 6-digit pincode'); }
  const start = new Date();
  const minDays = Math.max(1, Number(book.deliveryMinDays) || 3);
  const maxDays = Math.max(minDays, Number(book.deliveryMaxDays) || 7);
  res.json({
    pincode,
    serviceable: Boolean(book.requiresShipping),
    codAvailable: Boolean(book.requiresShipping && book.codAvailable !== false),
    codCharge: book.requiresShipping && book.codAvailable !== false ? STORE_COD_CHARGE : 0,
    deliveryCharge: resolveStoreDeliveryCharge({
      requiresShipping: book.requiresShipping,
      configuredDeliveryCharge: book.deliveryCharge,
      orderSubtotal: book.accessType === 'free' ? 0 : book.price,
    }),
    prepaidDeliveryCharge: resolveStoreDeliveryCharge({
      requiresShipping: book.requiresShipping,
      configuredDeliveryCharge: book.deliveryCharge,
      orderSubtotal: book.accessType === 'free' ? 0 : book.price,
    }),
    prepaidFreeDeliveryThreshold: STORE_FREE_DELIVERY_THRESHOLD,
    freeDeliveryThreshold: STORE_FREE_DELIVERY_THRESHOLD,
    estimatedFrom: addDays(start, minDays),
    estimatedTo: addDays(start, maxDays),
  });
});

export const listStoreReviews = asyncHandler(async (req, res) => {
  const book = await StoreBook.findOne({ _id: req.params.bookId, isPublished: true }).select('_id requiresShipping averageRating reviewCount');
  if (!book) { res.status(404); throw new Error('Product not found'); }
  const [reviews, myReview, eligibleOrder] = await Promise.all([
    StoreReview.find({ book: book._id, isPublished: true })
      .populate('student', 'name').sort({ createdAt: -1 }).lean(),
    req.user ? StoreReview.findOne({ book: book._id, student: req.user._id }).lean() : null,
    req.user?.role === 'student' ? findReviewOrder(req.user._id, book) : null,
  ]);
  res.json({
    averageRating: Number(book.averageRating || 0),
    reviewCount: Number(book.reviewCount || 0),
    canReview: Boolean(eligibleOrder),
    reviewRequirement: book.requiresShipping ? 'Review becomes available after delivery.' : 'Only verified customers can review.',
    myReview,
    reviews: reviews.map((review) => ({
      _id: review._id,
      rating: review.rating,
      title: review.title,
      comment: review.comment,
      adminReply: review.adminReply,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
      reviewerName: review.student?.name
        ? `${review.student.name.split(' ')[0]}${review.student.name.split(' ')[1] ? ` ${review.student.name.split(' ')[1][0]}.` : ''}`
        : 'Verified customer',
      isMine: String(review.student?._id || review.student) === String(req.user?._id || ''),
    })),
  });
});

export const upsertStoreReview = asyncHandler(async (req, res) => {
  const book = await StoreBook.findOne({ _id: req.params.bookId, isPublished: true });
  if (!book) { res.status(404); throw new Error('Product not found'); }
  const order = await findReviewOrder(req.user._id, book);
  if (!order) {
    res.status(403);
    throw new Error(book.requiresShipping ? 'You can review this product after it is delivered' : 'Only verified customers can review this product');
  }
  const rating = Number(req.body.rating);
  const title = String(req.body.title || '').trim();
  const comment = String(req.body.comment || '').trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) { res.status(400); throw new Error('Choose a rating from 1 to 5'); }
  if (comment.length < 10 || comment.length > 1500) { res.status(400); throw new Error('Review must be between 10 and 1500 characters'); }
  if (title.length > 100) { res.status(400); throw new Error('Review title is too long'); }
  const existing = await StoreReview.findOne({ book: book._id, student: req.user._id });
  const review = await StoreReview.findOneAndUpdate(
    { book: book._id, student: req.user._id },
    { $set: { order: order._id, rating, title, comment, isPublished: true } },
    { new: true, upsert: true, runValidators: true }
  );
  await recalculateBookRating(book._id);
  if (!existing) {
    const admins = await User.find({ role: 'admin', isActive: { $ne: false } }).select('_id');
    if (admins.length) await notifyMany(admins.map((admin) => admin._id), {
      title: 'New Ace E- Store review',
      message: `${req.user.name || 'A student'} rated ${book.title} ${rating}/5.`,
      link: '/admin/ace-store?tab=reviews',
      image: book.images?.[0] || '',
      type: 'store_review',
      refId: review._id,
    });
  }
  res.status(existing ? 200 : 201).json(review);
});

export const deleteMyStoreReview = asyncHandler(async (req, res) => {
  const review = await StoreReview.findOneAndDelete({ _id: req.params.reviewId, student: req.user._id });
  if (!review) { res.status(404); throw new Error('Review not found'); }
  await recalculateBookRating(review.book);
  res.json({ ok: true });
});

export const listStoreBooks = asyncHandler(async (req, res) => {
  const query = { isPublished: true };
  if (req.query.surface === 'public') query.showOnPublicStore = { $ne: false };
  if (req.query.productType && ['book', 'merchandise', 'stationery'].includes(req.query.productType)) {
    query.productType = req.query.productType;
  }
  if (req.query.category && req.query.category !== 'All') query.category = req.query.category;
  if (req.query.search) {
    const search = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = ['title', 'subtitle', 'category', 'targetExam', 'subject', 'author']
      .map((field) => ({ [field]: { $regex: search, $options: 'i' } }));
  }
  const [books, purchasedBookIds] = await Promise.all([
    StoreBook.find(query).sort({ isFeatured: -1, order: 1, createdAt: -1 }).lean(),
    getPurchasedBookIds(req.user?._id),
  ]);
  res.set('Cache-Control', 'private, no-store');
  res.json(books.map((book) => publicBook(book, purchasedBookIds)));
});

export const getStoreBook = asyncHandler(async (req, res) => {
  const identifier = req.params.identifier;
  const lookup = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { slug: identifier.toLowerCase() };
  const book = await StoreBook.findOne({
    ...lookup,
    isPublished: true,
    ...(req.query.surface === 'public' ? { showOnPublicStore: { $ne: false } } : {}),
  }).lean();
  if (!book) { res.status(404); throw new Error('Book not found'); }
  const purchasedBookIds = await getPurchasedBookIds(req.user?._id);
  res.json(publicBook(book, purchasedBookIds));
});

export const getMyStoreOrders = asyncHandler(async (req, res) => {
  const orders = await StoreOrder.find({
    student: req.user._id,
    paymentStatus: { $in: ['paid', 'free', 'cod_pending', 'cod_collected'] },
  }).populate('book').sort({ createdAt: -1 }).lean();
  res.json(orders);
});

export const claimFreeBook = asyncHandler(async (req, res) => {
  const book = await StoreBook.findOne({ _id: req.params.bookId, isPublished: true });
  if (!book) { res.status(404); throw new Error('Book not found'); }
  if (book.accessType !== 'free') { res.status(400); throw new Error('This book requires payment'); }
  if (book.requiresShipping && Number(book.deliveryCharge) > 0) {
    res.status(400); throw new Error('Delivery charges must be paid through secure checkout');
  }
  if (book.stock === 0) { res.status(409); throw new Error('This book is currently out of stock'); }
  const existing = await StoreOrder.findOne({ student: req.user._id, book: book._id });
  if (existing && existing.fulfillmentStatus !== 'cancelled' && ['free', 'paid', 'cod_pending', 'cod_collected'].includes(existing.paymentStatus)) {
    return res.json({ alreadyPurchased: true, order: existing });
  }
  const address = validateAddress(book, req.body.address);
  const now = new Date();
  const order = await StoreOrder.findOneAndUpdate(
    { student: req.user._id, book: book._id },
    {
      $set: {
        source: 'free', paymentStatus: 'free', fulfillmentStatus: 'assigned', address,
        amount: 0, baseAmount: 0, handlingFee: 0, deliveryCharge: 0, codCharge: 0, assignedAt: now, paidAt: now,
      },
      $setOnInsert: { orderNumber: makeOrderNumber() },
      $push: { statusHistory: { status: 'assigned', note: 'Free order confirmed', changedAt: now } },
    },
    { new: true, upsert: true, runValidators: true }
  );
  await StoreBook.findByIdAndUpdate(book._id, {
    $inc: { purchasedCount: 1, ...(book.stock > 0 ? { stock: -1 } : {}) },
  });
  await notifyOrderCreated(order, book, req.user);
  res.status(201).json({ free: true, order });
});

export const createStoreOrder = asyncHandler(async (req, res) => {
  const book = await StoreBook.findOne({ _id: req.params.bookId, isPublished: true });
  if (!book) { res.status(404); throw new Error('Book not found'); }
  const productPrice = book.accessType === 'free' ? 0 : Number(book.price) || 0;
  const deliveryCharge = resolveStoreDeliveryCharge({
    requiresShipping: book.requiresShipping,
    configuredDeliveryCharge: book.deliveryCharge,
    orderSubtotal: productPrice,
  });
  if (book.accessType === 'paid' && productPrice <= 0) { res.status(400); throw new Error('A valid product price is required'); }
  if (productPrice + deliveryCharge <= 0) { res.status(400); throw new Error('Use the free claim option for this product'); }
  if (book.stock === 0) { res.status(409); throw new Error('This book is currently out of stock'); }
  const existing = await StoreOrder.findOne({ student: req.user._id, book: book._id });
  if (existing && existing.fulfillmentStatus !== 'cancelled' && ['free', 'paid', 'cod_pending', 'cod_collected'].includes(existing.paymentStatus)) {
    return res.json({ alreadyPurchased: true, order: existing });
  }
  const address = validateAddress(book, req.body.address);
  const pricing = calculateInternetHandling(productPrice);
  const totalAmount = Math.round((pricing.totalAmount + deliveryCharge) * 100) / 100;
  const razorpay = getRazorpay();
  const gatewayOrder = await razorpay.orders.create({
    amount: Math.round(totalAmount * 100),
    currency: 'INR',
    receipt: `store_${String(req.user._id).slice(-8)}_${Date.now()}`.slice(0, 40),
    notes: {
      studentId: String(req.user._id),
      bookId: String(book._id),
      bookTitle: book.title.slice(0, 100),
      baseAmount: String(pricing.baseAmount),
      handlingFee: String(pricing.handlingFee),
      marketplaceFee: String(pricing.marketplaceFee),
      deliveryCharge: String(deliveryCharge),
    },
  });
  const order = await StoreOrder.findOneAndUpdate(
    { student: req.user._id, book: book._id },
    {
      $set: {
        source: 'razorpay', paymentStatus: 'pending', fulfillmentStatus: 'assigned',
        amount: totalAmount, baseAmount: pricing.baseAmount, handlingFee: pricing.handlingFee, deliveryCharge, codCharge: 0,
        razorpayOrderId: gatewayOrder.id, razorpayPaymentId: '', razorpaySignature: '', address,
      },
      $setOnInsert: { orderNumber: makeOrderNumber() },
    },
    { new: true, upsert: true, runValidators: true }
  );
  res.status(201).json({
    orderId: gatewayOrder.id,
    storeOrderId: order._id,
    keyId: process.env.RAZORPAY_KEY_ID,
    amount: gatewayOrder.amount,
    currency: gatewayOrder.currency,
    itemName: book.title,
    itemImage: book.images?.[0] || '',
    baseAmount: pricing.baseAmount,
    handlingFee: pricing.handlingFee,
    marketplaceFee: pricing.marketplaceFee,
    deliveryCharge,
    totalAmount,
    prefill: { name: req.user.name, email: req.user.email, contact: req.user.phone || '' },
  });
});

export const createCodStoreOrder = asyncHandler(async (req, res) => {
  const book = await StoreBook.findOne({ _id: req.params.bookId, isPublished: true });
  if (!book) { res.status(404); throw new Error('Product not found'); }
  if (!book.requiresShipping || book.codAvailable === false) { res.status(400); throw new Error('Cash on Delivery is not available for this product'); }
  if (book.stock === 0) { res.status(409); throw new Error('This product is currently out of stock'); }
  const existing = await StoreOrder.findOne({ student: req.user._id, book: book._id });
  if (existing && existing.fulfillmentStatus !== 'cancelled' && ['free', 'paid', 'cod_pending', 'cod_collected'].includes(existing.paymentStatus)) {
    return res.json({ alreadyPurchased: true, order: existing });
  }
  const address = validateAddress(book, req.body.address);
  const baseAmount = book.accessType === 'free' ? 0 : Math.max(0, Number(book.price) || 0);
  const deliveryCharge = resolveStoreDeliveryCharge({
    requiresShipping: book.requiresShipping,
    configuredDeliveryCharge: book.deliveryCharge,
    orderSubtotal: baseAmount,
  });
  const codCharge = STORE_COD_CHARGE;
  const pricing = calculateInternetHandling(baseAmount);
  const totalAmount = Math.round((pricing.totalAmount + deliveryCharge + codCharge) * 100) / 100;
  if (totalAmount <= 0) { res.status(400); throw new Error('Use the free claim option for this product'); }
  const now = new Date();
  const order = await StoreOrder.findOneAndUpdate(
    { student: req.user._id, book: book._id },
    {
      $set: {
        source: 'cod', paymentStatus: 'cod_pending', fulfillmentStatus: 'assigned',
        amount: totalAmount, baseAmount: pricing.baseAmount, handlingFee: pricing.marketplaceFee, deliveryCharge, codCharge,
        razorpayOrderId: '', razorpayPaymentId: '', razorpaySignature: '', address,
        assignedAt: now, paidAt: null, codCollectedAt: null,
      },
      $setOnInsert: { orderNumber: makeOrderNumber() },
      $push: { statusHistory: { status: 'assigned', note: 'Cash on Delivery order confirmed', changedAt: now } },
    },
    { new: true, upsert: true, runValidators: true }
  );
  await StoreBook.findByIdAndUpdate(book._id, {
    $inc: { purchasedCount: 1, ...(book.stock > 0 ? { stock: -1 } : {}) },
  });
  await notifyOrderCreated(order, book, req.user);
  res.status(201).json({ cod: true, marketplaceFee: pricing.marketplaceFee, codCharge, totalAmount, order });
});

export const verifyStorePayment = asyncHandler(async (req, res) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    res.status(400); throw new Error('Complete Razorpay payment details are required');
  }
  const order = await StoreOrder.findOne({
    student: req.user._id,
    book: req.params.bookId,
    razorpayOrderId,
  });
  if (!order) { res.status(404); throw new Error('Store payment order not found'); }
  if (order.paymentStatus === 'paid') return res.json({ verified: true, order });
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) { res.status(503); throw new Error('Razorpay payment gateway is not configured'); }
  const expected = crypto.createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
  const left = Buffer.from(expected);
  const right = Buffer.from(String(razorpaySignature));
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    order.paymentStatus = 'failed';
    await order.save();
    res.status(400); throw new Error('Payment signature verification failed');
  }
  const now = new Date();
  order.paymentStatus = 'paid';
  order.fulfillmentStatus = 'assigned';
  order.razorpayPaymentId = razorpayPaymentId;
  order.razorpaySignature = razorpaySignature;
  order.assignedAt = now;
  order.paidAt = now;
  order.statusHistory.push({ status: 'assigned', note: 'Payment verified and order confirmed', changedAt: now });
  await order.save();
  const book = await StoreBook.findById(order.book);
  if (book) {
    await StoreBook.findByIdAndUpdate(book._id, {
      $inc: { purchasedCount: 1, ...(book.stock > 0 ? { stock: -1 } : {}) },
    });
    await notifyOrderCreated(order, book, req.user);
  }
  res.json({ verified: true, order });
});

const resolveCart = async (studentId, inputIds, paymentMethod = 'prepaid') => {
  const bookIds = [...new Set((Array.isArray(inputIds) ? inputIds : []).map(String).filter(mongoose.isValidObjectId))];
  if (bookIds.length < 2) throw Object.assign(new Error('Add at least two products for multi-product checkout'), { statusCode: 400 });
  if (bookIds.length > 20) throw Object.assign(new Error('A cart can contain at most 20 products'), { statusCode: 400 });
  const books = await StoreBook.find({ _id: { $in: bookIds }, isPublished: true });
  if (books.length !== bookIds.length) throw Object.assign(new Error('One or more cart products are unavailable'), { statusCode: 404 });
  const byId = new Map(books.map((book) => [String(book._id), book]));
  const orderedBooks = bookIds.map((id) => byId.get(id));
  const unavailable = orderedBooks.find((book) => book.stock === 0);
  if (unavailable) throw Object.assign(new Error(`${unavailable.title} is currently out of stock`), { statusCode: 409 });
  if (paymentMethod === 'cod') {
    const noCod = orderedBooks.find((book) => book.requiresShipping && book.codAvailable === false);
    if (noCod) throw Object.assign(new Error(`Cash on Delivery is not available for ${noCod.title}`), { statusCode: 400 });
  }
  const existing = await StoreOrder.find({
    student: studentId,
    book: { $in: bookIds },
    paymentStatus: { $in: ['paid', 'free', 'cod_pending', 'cod_collected'] },
    fulfillmentStatus: { $ne: 'cancelled' },
  }).populate('book', 'title');
  if (existing.length) throw Object.assign(new Error(`${existing[0].book?.title || 'A cart product'} is already assigned to you`), { statusCode: 409 });
  return orderedBooks;
};

const cartLinePricing = (book, orderSubtotal) => {
  const baseAmount = book.accessType === 'free' ? 0 : Math.max(0, Number(book.price) || 0);
  const pricing = calculateInternetHandling(baseAmount);
  return {
    baseAmount: pricing.baseAmount,
    handlingFee: pricing.handlingFee,
    deliveryCharge: resolveStoreDeliveryCharge({
      requiresShipping: book.requiresShipping,
      configuredDeliveryCharge: book.deliveryCharge,
      orderSubtotal,
    }),
  };
};

export const createStoreCartOrder = asyncHandler(async (req, res) => {
  const books = await resolveCart(req.user._id, req.body.bookIds, 'prepaid');
  const address = validateAddress({ requiresShipping: books.some((book) => book.requiresShipping) }, req.body.address);
  const orderSubtotal = books.reduce((sum, book) => sum + (book.accessType === 'free' ? 0 : Math.max(0, Number(book.price) || 0)), 0);
  const lines = books.map((book) => ({ book, ...cartLinePricing(book, orderSubtotal) }));
  const totalAmount = Math.round(lines.reduce((sum, line) => sum + line.baseAmount + line.handlingFee + line.deliveryCharge, 0) * 100) / 100;
  if (totalAmount <= 0) { res.status(400); throw new Error('Use the free claim option for these products'); }
  const checkoutGroupId = `CART-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const razorpay = getRazorpay();
  const gatewayOrder = await razorpay.orders.create({
    amount: Math.round(totalAmount * 100),
    currency: 'INR',
    receipt: `cart_${String(req.user._id).slice(-8)}_${Date.now()}`.slice(0, 40),
    notes: { studentId: String(req.user._id), checkoutGroupId, itemCount: String(lines.length) },
  });
  const orders = [];
  for (const line of lines) {
    const lineAmount = Math.round((line.baseAmount + line.handlingFee + line.deliveryCharge) * 100) / 100;
    const order = await StoreOrder.findOneAndUpdate(
      { student: req.user._id, book: line.book._id },
      { $set: { source: 'razorpay', paymentStatus: 'pending', fulfillmentStatus: 'assigned', amount: lineAmount, baseAmount: line.baseAmount, handlingFee: line.handlingFee, deliveryCharge: line.deliveryCharge, codCharge: 0, razorpayOrderId: gatewayOrder.id, checkoutGroupId, razorpayPaymentId: '', razorpaySignature: '', address }, $setOnInsert: { orderNumber: makeOrderNumber() } },
      { new: true, upsert: true, runValidators: true }
    );
    orders.push(order);
  }
  res.status(201).json({ orderId: gatewayOrder.id, checkoutGroupId, keyId: process.env.RAZORPAY_KEY_ID, amount: gatewayOrder.amount, currency: gatewayOrder.currency, itemCount: orders.length, itemName: `${orders.length} Ace E- Store products`, orderSubtotal, freeDelivery: qualifiesForFreeStoreDelivery(orderSubtotal), freeDeliveryThreshold: STORE_FREE_DELIVERY_THRESHOLD, totalAmount, prefill: { name: req.user.name, email: req.user.email, contact: req.user.phone || '' } });
});

export const verifyStoreCartPayment = asyncHandler(async (req, res) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) { res.status(400); throw new Error('Complete Razorpay payment details are required'); }
  const orders = await StoreOrder.find({ student: req.user._id, razorpayOrderId });
  if (orders.length < 2) { res.status(404); throw new Error('Cart payment order not found'); }
  if (orders.every((order) => order.paymentStatus === 'paid')) return res.json({ verified: true, orders });
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) { res.status(503); throw new Error('Razorpay payment gateway is not configured'); }
  const expected = crypto.createHmac('sha256', secret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
  const left = Buffer.from(expected);
  const right = Buffer.from(String(razorpaySignature));
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    await StoreOrder.updateMany({ _id: { $in: orders.map((order) => order._id) } }, { $set: { paymentStatus: 'failed' } });
    res.status(400); throw new Error('Payment signature verification failed');
  }
  const now = new Date();
  for (const order of orders) {
    if (order.paymentStatus === 'paid') continue;
    order.paymentStatus = 'paid';
    order.fulfillmentStatus = 'assigned';
    order.razorpayPaymentId = razorpayPaymentId;
    order.razorpaySignature = razorpaySignature;
    order.assignedAt = now;
    order.paidAt = now;
    order.statusHistory.push({ status: 'assigned', note: `Multi-product checkout ${order.checkoutGroupId} verified`, changedAt: now });
    await order.save();
    const book = await StoreBook.findById(order.book);
    if (book) {
      await StoreBook.findByIdAndUpdate(book._id, { $inc: { purchasedCount: 1, ...(book.stock > 0 ? { stock: -1 } : {}) } });
      await notifyOrderCreated(order, book, req.user);
    }
  }
  res.json({ verified: true, orders });
});

export const createCodStoreCartOrder = asyncHandler(async (req, res) => {
  const books = await resolveCart(req.user._id, req.body.bookIds, 'cod');
  if (!books.some((book) => book.requiresShipping)) { res.status(400); throw new Error('Cash on Delivery requires at least one shippable product'); }
  const address = validateAddress({ requiresShipping: true }, req.body.address);
  const orderSubtotal = books.reduce((sum, book) => sum + (book.accessType === 'free' ? 0 : Math.max(0, Number(book.price) || 0)), 0);
  const lines = books.map((book) => ({ book, ...cartLinePricing(book, orderSubtotal) }));
  const checkoutGroupId = `CART-COD-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const now = new Date();
  const orders = [];
  for (const [index, line] of lines.entries()) {
    const codCharge = index === 0 ? STORE_COD_CHARGE : 0;
    const amount = Math.round((line.baseAmount + line.handlingFee + line.deliveryCharge + codCharge) * 100) / 100;
    const order = await StoreOrder.findOneAndUpdate(
      { student: req.user._id, book: line.book._id },
      { $set: { source: 'cod', paymentStatus: 'cod_pending', fulfillmentStatus: 'assigned', amount, baseAmount: line.baseAmount, handlingFee: line.handlingFee, deliveryCharge: line.deliveryCharge, codCharge, checkoutGroupId, razorpayOrderId: '', razorpayPaymentId: '', razorpaySignature: '', address, assignedAt: now, paidAt: null, codCollectedAt: null }, $setOnInsert: { orderNumber: makeOrderNumber() }, $push: { statusHistory: { status: 'assigned', note: `Multi-product Cash on Delivery checkout ${checkoutGroupId}`, changedAt: now } } },
      { new: true, upsert: true, runValidators: true }
    );
    await StoreBook.findByIdAndUpdate(line.book._id, { $inc: { purchasedCount: 1, ...(line.book.stock > 0 ? { stock: -1 } : {}) } });
    await notifyOrderCreated(order, line.book, req.user);
    orders.push(order);
  }
  const totalAmount = Math.round(orders.reduce((sum, order) => sum + order.amount, 0) * 100) / 100;
  res.status(201).json({ cod: true, checkoutGroupId, itemCount: orders.length, orderSubtotal, freeDelivery: qualifiesForFreeStoreDelivery(orderSubtotal), freeDeliveryThreshold: STORE_FREE_DELIVERY_THRESHOLD, totalAmount, orders });
});

export const adminListStoreBooks = asyncHandler(async (_req, res) => {
  const books = await StoreBook.find().sort({ order: 1, createdAt: -1 }).lean();
  res.set('Cache-Control', 'private, no-store');
  res.json(books);
});

export const adminCreateStoreBook = asyncHandler(async (req, res) => {
  const payload = normalizeBookPayload(req.body);
  if (!payload.title) { res.status(400); throw new Error('Product title is required'); }
  if (!payload.images.length) { res.status(400); throw new Error('Upload at least one product image'); }
  if (payload.accessType === 'paid' && payload.price <= 0) {
    res.status(400); throw new Error('Enter a valid selling price for a paid book');
  }
  payload.slug = await uniqueSlug(payload.title, req.body.slug);
  const book = await StoreBook.create(payload);
  res.status(201).json(book);
});

export const adminUpdateStoreBook = asyncHandler(async (req, res) => {
  const existing = await StoreBook.findById(req.params.id);
  if (!existing) { res.status(404); throw new Error('Book not found'); }
  const payload = normalizeBookPayload({ ...existing.toObject(), ...req.body });
  if (!payload.title) { res.status(400); throw new Error('Product title is required'); }
  if (!payload.images.length) { res.status(400); throw new Error('Upload at least one product image'); }
  if (payload.accessType === 'paid' && payload.price <= 0) {
    res.status(400); throw new Error('Enter a valid selling price for a paid book');
  }
  payload.slug = await uniqueSlug(payload.title, req.body.slug || existing.slug, existing._id);
  Object.assign(existing, payload);
  await existing.save();
  res.json(existing);
});

export const adminDeleteStoreBook = asyncHandler(async (req, res) => {
  const assigned = await StoreOrder.exists({
    book: req.params.id,
    paymentStatus: { $in: ['paid', 'free', 'cod_pending', 'cod_collected'] },
  });
  if (assigned) {
    res.status(409);
    throw new Error('This book has student orders. Unpublish it instead of deleting it.');
  }
  const book = await StoreBook.findByIdAndDelete(req.params.id);
  if (!book) { res.status(404); throw new Error('Book not found'); }
  await Promise.all([
    StoreOrder.deleteMany({ book: req.params.id, paymentStatus: { $in: ['pending', 'failed'] } }),
    StoreReview.deleteMany({ book: req.params.id }),
  ]);
  res.json({ ok: true });
});

export const adminListStoreOrders = asyncHandler(async (_req, res) => {
  const orders = await StoreOrder.find({ paymentStatus: { $in: ['paid', 'free', 'cod_pending', 'cod_collected'] } })
    .populate('student', 'name email phone studentId')
    .populate('book', 'title slug images accessType productType requiresShipping deliveryCharge')
    .sort({ createdAt: -1 }).lean();
  res.json(orders);
});

export const adminUpdateStoreOrder = asyncHandler(async (req, res) => {
  const allowed = new Set(['assigned', 'processing', 'shipped', 'delivered', 'cancelled']);
  if (!allowed.has(req.body.fulfillmentStatus)) {
    res.status(400); throw new Error('Invalid fulfillment status');
  }
  let order = await StoreOrder.findById(req.params.id);
  if (!order) { res.status(404); throw new Error('Store order not found'); }
  const previousStatus = order.fulfillmentStatus;
  const previousPaymentStatus = order.paymentStatus;
  const previousTracking = `${order.courierName}|${order.trackingId}|${order.trackingUrl}|${order.estimatedDeliveryDate || ''}`;
  order.fulfillmentStatus = req.body.fulfillmentStatus;
  order.courierName = String(req.body.courierName || '').trim();
  order.trackingId = String(req.body.trackingId || '').trim();
  const trackingUrl = String(req.body.trackingUrl || '').trim();
  if (trackingUrl && !/^https?:\/\//i.test(trackingUrl)) {
    res.status(400); throw new Error('Tracking URL must start with http:// or https://');
  }
  order.trackingUrl = trackingUrl;
  if (req.body.estimatedDeliveryDate) {
    const estimatedDeliveryDate = new Date(req.body.estimatedDeliveryDate);
    if (Number.isNaN(estimatedDeliveryDate.getTime())) {
      res.status(400); throw new Error('Estimated delivery date is invalid');
    }
    order.estimatedDeliveryDate = estimatedDeliveryDate;
  } else {
    order.estimatedDeliveryDate = null;
  }
  if (order.fulfillmentStatus === 'shipped' && !order.trackingId) {
    res.status(400); throw new Error('Tracking ID is required when marking an order as shipped');
  }
  const now = new Date();
  const trackingChanged = previousTracking !== `${order.courierName}|${order.trackingId}|${order.trackingUrl}|${order.estimatedDeliveryDate || ''}`;
  if (previousStatus !== order.fulfillmentStatus) {
    order.statusHistory.push({
      status: order.fulfillmentStatus,
      note: String(req.body.statusNote || '').trim(),
      changedAt: now,
    });
  } else if (trackingChanged) {
    order.statusHistory.push({
      status: order.fulfillmentStatus,
      note: String(req.body.statusNote || 'Shipment tracking updated').trim(),
      changedAt: now,
    });
  }
  if (order.fulfillmentStatus === 'shipped' && !order.shippedAt) order.shippedAt = now;
  if (order.fulfillmentStatus === 'delivered' && !order.deliveredAt) order.deliveredAt = now;
  if (order.source === 'cod') {
    const collected = req.body.codPaymentCollected === true;
    order.paymentStatus = collected ? 'cod_collected' : 'cod_pending';
    order.codCollectedAt = collected ? (order.codCollectedAt || now) : null;
    if (previousPaymentStatus !== order.paymentStatus && previousStatus === order.fulfillmentStatus && !trackingChanged) {
      order.statusHistory.push({
        status: order.fulfillmentStatus,
        note: collected ? 'Cash on Delivery payment collected' : 'Cash on Delivery payment marked pending',
        changedAt: now,
      });
    }
  }
  await order.save();
  if (previousStatus !== 'cancelled' && order.fulfillmentStatus === 'cancelled') {
    const book = await StoreBook.findById(order.book).select('stock');
    if (book) await StoreBook.findByIdAndUpdate(book._id, { $inc: { purchasedCount: -1, ...(book.stock >= 0 ? { stock: 1 } : {}) } });
  } else if (previousStatus === 'cancelled' && order.fulfillmentStatus !== 'cancelled') {
    const book = await StoreBook.findById(order.book).select('stock');
    if (book) await StoreBook.findByIdAndUpdate(book._id, { $inc: { purchasedCount: 1, ...(book.stock > 0 ? { stock: -1 } : {}) } });
  }
  const [book, student] = await Promise.all([
    StoreBook.findById(order.book),
    User.findById(order.student).select('name email phone'),
  ]);
  const nextTracking = `${order.courierName}|${order.trackingId}|${order.trackingUrl}|${order.estimatedDeliveryDate || ''}`;
  if (book && student && (previousStatus !== order.fulfillmentStatus || previousTracking !== nextTracking || previousPaymentStatus !== order.paymentStatus)) {
    await notifyOrderStatusChanged(order, book, student, String(req.body.statusNote || '').trim());
  }
  order = await StoreOrder.findById(order._id)
    .populate('student', 'name email phone studentId')
    .populate('book', 'title slug images accessType productType requiresShipping deliveryCharge');
  res.json(order);
});

export const adminAssignStoreBook = asyncHandler(async (req, res) => {
  const [book, student] = await Promise.all([
    StoreBook.findById(req.body.bookId),
    User.findOne({ _id: req.body.studentId, role: 'student' }),
  ]);
  if (!book || !student) { res.status(404); throw new Error('Book or student not found'); }
  const existing = await StoreOrder.findOne({ student: student._id, book: book._id });
  const wasAssigned = existing
    && existing.fulfillmentStatus !== 'cancelled'
    && ['paid', 'free', 'cod_pending', 'cod_collected'].includes(existing.paymentStatus);
  const now = new Date();
  const order = await StoreOrder.findOneAndUpdate(
    { student: student._id, book: book._id },
    {
      $set: {
        source: 'admin', paymentStatus: 'free', fulfillmentStatus: 'assigned',
        amount: 0, baseAmount: 0, handlingFee: 0, deliveryCharge: 0, codCharge: 0, assignedAt: now, paidAt: now,
      },
      $setOnInsert: { orderNumber: makeOrderNumber() },
      $push: { statusHistory: { status: 'assigned', note: 'Assigned by admin', changedAt: now } },
    },
    { new: true, upsert: true, runValidators: true }
  );
  if (!wasAssigned) {
    await StoreBook.findByIdAndUpdate(book._id, {
      $inc: { purchasedCount: 1, ...(book.stock > 0 ? { stock: -1 } : {}) },
    });
    await notifyOrderCreated(order, book, student);
  }
  res.status(201).json(order);
});

export const adminListStoreReviews = asyncHandler(async (_req, res) => {
  const reviews = await StoreReview.find()
    .populate('student', 'name email studentId')
    .populate('book', 'title slug images productType averageRating reviewCount')
    .sort({ createdAt: -1 }).lean();
  res.json(reviews);
});

export const adminUpdateStoreReview = asyncHandler(async (req, res) => {
  const review = await StoreReview.findById(req.params.id);
  if (!review) { res.status(404); throw new Error('Review not found'); }
  if (typeof req.body.isPublished === 'boolean') review.isPublished = req.body.isPublished;
  if (req.body.adminReply !== undefined) {
    const reply = String(req.body.adminReply || '').trim();
    if (reply.length > 1000) { res.status(400); throw new Error('Reply is too long'); }
    review.adminReply = reply;
    review.repliedAt = reply ? new Date() : null;
  }
  await review.save();
  await recalculateBookRating(review.book);
  const updated = await StoreReview.findById(review._id)
    .populate('student', 'name email studentId')
    .populate('book', 'title slug images productType averageRating reviewCount');
  res.json(updated);
});

export const adminDeleteStoreReview = asyncHandler(async (req, res) => {
  const review = await StoreReview.findByIdAndDelete(req.params.id);
  if (!review) { res.status(404); throw new Error('Review not found'); }
  await recalculateBookRating(review.book);
  res.json({ ok: true });
});
