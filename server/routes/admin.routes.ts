import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as adminController from '../controllers/admin.controller.ts';
import { requireAdmin } from '../middleware/auth.ts';
import { validateObjectId } from '../middleware/validate.ts';

export const adminRouter = Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait 15 minutes and try again.' },
});

// Auth & profile
adminRouter.get('/bootstrap-status', adminController.getBootstrapStatus);
adminRouter.post('/bootstrap', loginRateLimiter, adminController.bootstrapAdmin);
adminRouter.post('/login', loginRateLimiter, adminController.login);
adminRouter.post('/logout', adminController.logout);
adminRouter.get('/me', requireAdmin, adminController.getMe);
adminRouter.put('/profile', requireAdmin, adminController.updateProfile);

// Overview
adminRouter.get('/overview', requireAdmin, adminController.getOverview);

// Bookings
adminRouter.get('/bookings', requireAdmin, adminController.listBookings);
adminRouter.patch('/bookings/:id', requireAdmin, validateObjectId('id'), adminController.updateBookingStatus);
adminRouter.delete('/bookings/:id', requireAdmin, validateObjectId('id'), adminController.deleteBooking);

// Tours
adminRouter.get('/tours', requireAdmin, adminController.listTours);
adminRouter.post('/tours', requireAdmin, adminController.createTour);
adminRouter.put('/tours/:id', requireAdmin, validateObjectId('id'), adminController.updateTour);
adminRouter.delete('/tours/:id', requireAdmin, validateObjectId('id'), adminController.deleteTour);

// Destinations
adminRouter.get('/destinations', requireAdmin, adminController.listDestinations);
adminRouter.post('/destinations', requireAdmin, adminController.createDestination);
adminRouter.put('/destinations/:id', requireAdmin, validateObjectId('id'), adminController.updateDestination);
adminRouter.delete('/destinations/:id', requireAdmin, validateObjectId('id'), adminController.deleteDestination);

// Enquiries
adminRouter.get('/enquiries', requireAdmin, adminController.listEnquiries);
adminRouter.patch('/enquiries/:id', requireAdmin, validateObjectId('id'), adminController.updateEnquiryStatus);
adminRouter.post('/enquiries/:id/reply', requireAdmin, validateObjectId('id'), adminController.replyToEnquiry);
adminRouter.delete('/enquiries/:id', requireAdmin, validateObjectId('id'), adminController.deleteEnquiry);

// Subscribers
adminRouter.get('/subscribers', requireAdmin, adminController.listSubscribers);
adminRouter.delete('/subscribers/:id', requireAdmin, validateObjectId('id'), adminController.deleteSubscriber);

// Mail Settings
adminRouter.get('/mail-settings', requireAdmin, adminController.getMailSettings);
adminRouter.put('/mail-settings', requireAdmin, adminController.updateMailSettings);
adminRouter.post('/mail-settings/verify', requireAdmin, adminController.verifyMailSettings);
adminRouter.post('/mail-settings/test', requireAdmin, adminController.sendTestEmail);
