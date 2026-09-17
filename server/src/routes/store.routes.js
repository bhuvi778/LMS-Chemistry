import { Router } from 'express';
import { adminOnly, protect, softAuth } from '../middleware/auth.js';
import {
  adminAssignStoreBook,
  adminCreateStoreBook,
  adminDeleteStoreBook,
  adminListStoreBooks,
  adminListStoreOrders,
  adminUpdateStoreBook,
  adminUpdateStoreOrder,
  adminListStoreReviews,
  adminUpdateStoreReview,
  adminDeleteStoreReview,
  claimFreeBook,
  createCodStoreOrder,
  createStoreOrder,
  deleteMyStoreReview,
  getStoreDeliveryOptions,
  getMyStoreOrders,
  getStoreBook,
  listStoreReviews,
  listStoreBooks,
  upsertStoreReview,
  verifyStorePayment,
  createStoreCartOrder,
  createCodStoreCartOrder,
  verifyStoreCartPayment,
} from '../controllers/store.controller.js';

const router = Router();

router.get('/', softAuth, listStoreBooks);
router.get('/my-orders', protect, getMyStoreOrders);
router.get('/admin/books', protect, adminOnly, adminListStoreBooks);
router.get('/admin/orders', protect, adminOnly, adminListStoreOrders);
router.get('/admin/reviews', protect, adminOnly, adminListStoreReviews);
router.post('/admin/books', protect, adminOnly, adminCreateStoreBook);
router.put('/admin/books/:id', protect, adminOnly, adminUpdateStoreBook);
router.delete('/admin/books/:id', protect, adminOnly, adminDeleteStoreBook);
router.patch('/admin/orders/:id', protect, adminOnly, adminUpdateStoreOrder);
router.patch('/admin/reviews/:id', protect, adminOnly, adminUpdateStoreReview);
router.delete('/admin/reviews/:id', protect, adminOnly, adminDeleteStoreReview);
router.post('/admin/assign', protect, adminOnly, adminAssignStoreBook);
router.post('/cart/create-order', protect, createStoreCartOrder);
router.post('/cart/create-cod-order', protect, createCodStoreCartOrder);
router.post('/cart/verify', protect, verifyStoreCartPayment);
router.post('/:bookId/claim', protect, claimFreeBook);
router.post('/:bookId/create-order', protect, createStoreOrder);
router.post('/:bookId/create-cod-order', protect, createCodStoreOrder);
router.post('/:bookId/verify', protect, verifyStorePayment);
router.get('/:bookId/delivery-options', getStoreDeliveryOptions);
router.get('/:bookId/reviews', softAuth, listStoreReviews);
router.post('/:bookId/reviews', protect, upsertStoreReview);
router.delete('/:bookId/reviews/:reviewId', protect, deleteMyStoreReview);
router.get('/:identifier', softAuth, getStoreBook);

export default router;
