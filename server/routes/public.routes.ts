import { Router } from 'express';
import * as publicController from '../controllers/public.controller.ts';

export const publicRouter = Router();

publicRouter.get('/home', publicController.getHome);

publicRouter.get('/destinations', publicController.listDestinations);
publicRouter.get('/destinations/:slug', publicController.getDestinationBySlug);
publicRouter.post('/destinations/:slug/reviews', publicController.addDestinationReview);

publicRouter.get('/tours', publicController.listTours);
publicRouter.get('/tours/:slug', publicController.getTourBySlug);

publicRouter.post('/bookings', publicController.createBooking);

publicRouter.get('/services', publicController.listServices);
publicRouter.get('/services/:slug', publicController.getServiceBySlug);

publicRouter.get('/guides', publicController.listGuides);
publicRouter.get('/guides/:slug', publicController.getGuideBySlug);

publicRouter.get('/blogs', publicController.listBlogs);
publicRouter.get('/blogs/:slug', publicController.getBlogBySlug);
publicRouter.post('/blogs/:slug/comments', publicController.addBlogComment);

publicRouter.get('/testimonials', publicController.listTestimonials);
publicRouter.get('/pricing', publicController.listPricing);
publicRouter.get('/faqs', publicController.listFaqs);
publicRouter.get('/gallery', publicController.listGallery);

publicRouter.post('/contact', publicController.submitContact);
publicRouter.post('/newsletter', publicController.subscribeNewsletter);
