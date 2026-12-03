import type { NextFunction, Request, Response } from 'express';
import { escapeRegex, getQueryString } from '../middleware/validate.ts';
import {
  BlogPostModel,
  BookingModel,
  DestinationModel,
  EnquiryModel,
  FaqItemModel,
  GalleryItemModel,
  NewsletterSubscriberModel,
  PricingPlanModel,
  ServiceModel,
  TestimonialModel,
  TourGuideModel,
  TourModel,
} from '../models/index.ts';
import {
  sendBookingNotifications,
  sendEnquiryNotifications,
  sendNewsletterNotifications,
} from '../services/mailer.service.ts';

function buildLocationPattern(raw: string): string {
  const cleaned = raw.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  const tokens = cleaned.split(' ').filter(Boolean).map(escapeRegex);
  return tokens.join('[\\s,]*');
}

export async function getHome(_req: Request, res: Response, next: NextFunction) {
  try {
    const [destinations, tours, pricing, guides, blogs, gallery, testimonials] = await Promise.all([
      DestinationModel.find().lean(),
      TourModel.find().lean(),
      PricingPlanModel.find().lean(),
      TourGuideModel.find().lean(),
      BlogPostModel.find().lean(),
      GalleryItemModel.find().lean(),
      TestimonialModel.find().lean(),
    ]);
    return res.json({ destinations, tours, pricing, guides, blogs, gallery, testimonials });
  } catch (err) {
    return next(err);
  }
}

export async function listDestinations(req: Request, res: Response, next: NextFunction) {
  try {
    const q = getQueryString(req.query.q).trim();
    const tag = getQueryString(req.query.tag).trim();
    const continent = getQueryString(req.query.continent).trim();

    const filter: Record<string, unknown> = {};
    if (continent && continent !== 'All') {
      filter.continent = continent;
    }
    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { name: { $regex: safeQ, $options: 'i' } },
        { country: { $regex: safeQ, $options: 'i' } },
        { summary: { $regex: safeQ, $options: 'i' } },
      ];
    }
    if (tag) {
      filter.summary = { $regex: escapeRegex(tag), $options: 'i' };
    }
    const items = await DestinationModel.find(filter).lean();
    return res.json({ destinations: items });
  } catch (err) {
    return next(err);
  }
}

export async function getDestinationBySlug(req: Request, res: Response, next: NextFunction) {
  try {
    const slug = String(req.params.slug || '');
    const item = await DestinationModel.findOne({ slug }).lean();
    if (!item) {
      return res.status(404).json({ error: 'Destination not found' });
    }
    const [relatedTours, pricing] = await Promise.all([
      TourModel.find().limit(6).lean(),
      PricingPlanModel.find().limit(2).lean(),
    ]);
    return res.json({ destination: item, relatedTours, pricing });
  } catch (err) {
    return next(err);
  }
}

export async function addDestinationReview(req: Request, res: Response, next: NextFunction) {
  try {
    const slug = String(req.params.slug || '');
    const { name, comment } = req.body as { name?: string; comment?: string };
    if (!String(name || '').trim() || !String(comment || '').trim()) {
      return res.status(400).json({ error: 'Name and message are required' });
    }
    const dest = await DestinationModel.findOne({ slug });
    if (!dest) {
      return res.status(404).json({ error: 'Destination not found' });
    }
    const today = new Date();
    const formatted = `${String(today.getDate()).padStart(2, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${today.getFullYear()}`;
    dest.reviews.unshift({
      author: String(name).trim(),
      date: formatted,
      avatar: dest.image,
      comment: String(comment).trim(),
      replies: [],
    });
    await dest.save();
    return res.status(201).json({ reviews: dest.reviews });
  } catch (err) {
    return next(err);
  }
}

export async function listTours(req: Request, res: Response, next: NextFunction) {
  try {
    const location = getQueryString(req.query.location).trim();
    const city = getQueryString(req.query.city).trim();
    const activityType = getQueryString(req.query.activityType).trim();
    const theme = getQueryString(req.query.theme).trim();
    const minNights = getQueryString(req.query.minNights).trim();
    const maxNights = getQueryString(req.query.maxNights).trim();
    const hotelRating = getQueryString(req.query.hotelRating).trim();
    const amenities = getQueryString(req.query.amenities).trim();
    const sort = getQueryString(req.query.sort).trim();
    const search = getQueryString(req.query.search).trim();

    const filter: Record<string, unknown> = {};
    const andConditions: Array<Record<string, unknown>> = [];

    if (location && location !== 'All') {
      const locPattern = buildLocationPattern(location);
      const firstToken = escapeRegex(location.split(',')[0].trim());
      andConditions.push({
        $or: [
          { location: { $regex: locPattern, $options: 'i' } },
          { city: { $regex: locPattern, $options: 'i' } },
          { title: { $regex: locPattern, $options: 'i' } },
          ...(firstToken
            ? [{ location: { $regex: firstToken, $options: 'i' } }, { title: { $regex: firstToken, $options: 'i' } }]
            : []),
        ],
      });
    }
    if (search) {
      const safeSearch = escapeRegex(search);
      andConditions.push({
        $or: [
          { location: { $regex: safeSearch, $options: 'i' } },
          { city: { $regex: safeSearch, $options: 'i' } },
          { title: { $regex: safeSearch, $options: 'i' } },
          { shortDesc: { $regex: safeSearch, $options: 'i' } },
        ],
      });
    }
    if (andConditions.length > 0) {
      filter.$and = andConditions;
    }
    if (city) {
      const cities = city.split(',').map((c) => c.trim()).filter(Boolean);
      if (cities.length > 0) {
        filter.city = { $in: cities };
      }
    }
    if (activityType && activityType !== 'All') {
      filter.activityType = activityType;
    }
    if (theme) {
      const themes = theme.split(',').map((t) => t.trim()).filter(Boolean);
      if (themes.length > 0) {
        filter.theme = { $in: themes };
      }
    }
    if (minNights || maxNights) {
      const nightsRange: Record<string, number> = {};
      if (minNights && !Number.isNaN(Number(minNights))) nightsRange.$gte = Number(minNights);
      if (maxNights && !Number.isNaN(Number(maxNights))) nightsRange.$lte = Number(maxNights);
      if (Object.keys(nightsRange).length > 0) {
        filter.durationNights = nightsRange;
      }
    }
    if (hotelRating) {
      const ratings = hotelRating.split(',').map(Number).filter((n) => !Number.isNaN(n));
      if (ratings.length > 0) {
        filter.hotelRating = { $in: ratings };
      }
    }
    if (amenities) {
      const ams = amenities.split(',').map((a) => a.trim()).filter(Boolean);
      if (ams.length > 0) {
        filter.amenities = { $all: ams };
      }
    }

    let sortSpec: Record<string, 1 | -1> = { featured: -1 };
    if (sort === 'price-asc') sortSpec = { pricePerDay: 1 };
    else if (sort === 'price-desc') sortSpec = { pricePerDay: -1 };
    else if (sort === 'rating') sortSpec = { rating: -1 };

    const tours = await TourModel.find(filter).sort(sortSpec).lean();
    return res.json({ tours, total: tours.length });
  } catch (err) {
    return next(err);
  }
}

export async function getTourBySlug(req: Request, res: Response, next: NextFunction) {
  try {
    const slug = String(req.params.slug || '');
    const tour = await TourModel.findOne({ slug }).lean();
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }
    return res.json({ tour });
  } catch (err) {
    return next(err);
  }
}

export async function createBooking(req: Request, res: Response, next: NextFunction) {
  try {
    const {
      tourSlug,
      tourTitle,
      location,
      activityType,
      travelDate,
      travelers,
      customerName,
      customerEmail,
      customerPhone,
      specialRequests,
      pricePerDay,
    } = req.body as Record<string, string | number | undefined>;

    if (!String(customerName || '').trim() || !String(customerEmail || '').trim() || !String(customerPhone || '').trim()) {
      return res.status(400).json({ error: 'Customer name, email, and phone are required' });
    }
    const normalizedEmail = String(customerEmail).trim();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
    if (!emailOk) {
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }

    const numTravelers = Math.max(1, Number(travelers) || 1);
    const rate = Math.max(1, Number(pricePerDay) || 59);
    const totalEstimate = rate * numTravelers;
    const bookingRef = `TN-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    const booking = await BookingModel.create({
      bookingRef,
      tourSlug: String(tourSlug || 'bali-indonesia'),
      tourTitle: String(tourTitle || 'Bali, Indonesia Adventure'),
      location: String(location || 'Bali, Indonesia'),
      activityType: String(activityType || 'Adventure'),
      travelDate: String(travelDate || '5 Sep 2025'),
      travelers: numTravelers,
      customerName: String(customerName).trim(),
      customerEmail: normalizedEmail,
      customerPhone: String(customerPhone).trim(),
      specialRequests: String(specialRequests || '').trim(),
      pricePerDay: rate,
      totalEstimate,
      status: 'Confirmed',
    });

    sendBookingNotifications({
      bookingRef: booking.bookingRef,
      tourTitle: booking.tourTitle,
      location: booking.location,
      activityType: booking.activityType,
      travelDate: booking.travelDate,
      travelers: booking.travelers,
      customerName: booking.customerName,
      customerEmail: booking.customerEmail,
      customerPhone: booking.customerPhone,
      specialRequests: booking.specialRequests,
      totalEstimate: booking.totalEstimate,
    }).catch((err) => console.error('Booking email error:', err));

    return res.status(201).json({ booking });
  } catch (err) {
    return next(err);
  }
}

export async function listServices(_req: Request, res: Response, next: NextFunction) {
  try {
    const services = await ServiceModel.find().lean();
    return res.json({ services });
  } catch (err) {
    return next(err);
  }
}

export async function getServiceBySlug(req: Request, res: Response, next: NextFunction) {
  try {
    const slug = String(req.params.slug || '');
    const service = await ServiceModel.findOne({ slug }).lean();
    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }
    const allServices = await ServiceModel.find({}, 'slug title').lean();
    return res.json({ service, allServices });
  } catch (err) {
    return next(err);
  }
}

export async function listGuides(_req: Request, res: Response, next: NextFunction) {
  try {
    const guides = await TourGuideModel.find().lean();
    return res.json({ guides });
  } catch (err) {
    return next(err);
  }
}

export async function getGuideBySlug(req: Request, res: Response, next: NextFunction) {
  try {
    const slug = String(req.params.slug || '');
    const guide = await TourGuideModel.findOne({ slug }).lean();
    if (!guide) {
      return res.status(404).json({ error: 'Tour guide not found' });
    }
    const allGuides = await TourGuideModel.find().lean();
    return res.json({ guide, allGuides });
  } catch (err) {
    return next(err);
  }
}

export async function listBlogs(req: Request, res: Response, next: NextFunction) {
  try {
    const q = getQueryString(req.query.q).trim();
    const tag = getQueryString(req.query.tag).trim();
    const filter: Record<string, unknown> = {};
    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { title: { $regex: safeQ, $options: 'i' } },
        { author: { $regex: safeQ, $options: 'i' } },
        { excerpt: { $regex: safeQ, $options: 'i' } },
      ];
    }
    if (tag) {
      filter.tags = { $regex: `^${escapeRegex(tag)}$`, $options: 'i' };
    }
    const blogs = await BlogPostModel.find(filter).lean();
    return res.json({ blogs });
  } catch (err) {
    return next(err);
  }
}

export async function getBlogBySlug(req: Request, res: Response, next: NextFunction) {
  try {
    const slug = String(req.params.slug || '');
    const post = await BlogPostModel.findOne({ slug }).lean();
    if (!post) {
      return res.status(404).json({ error: 'Blog post not found' });
    }
    const all = await BlogPostModel.find({}, 'slug title author dateDay dateMonth excerpt').lean();
    return res.json({ post, relatedPosts: all });
  } catch (err) {
    return next(err);
  }
}

export async function addBlogComment(req: Request, res: Response, next: NextFunction) {
  try {
    const slug = String(req.params.slug || '');
    const { name, comment } = req.body as { name?: string; comment?: string };
    if (!String(name || '').trim() || !String(comment || '').trim()) {
      return res.status(400).json({ error: 'Name and comment are required' });
    }
    const post = await BlogPostModel.findOne({ slug });
    if (!post) {
      return res.status(404).json({ error: 'Blog post not found' });
    }
    const today = new Date();
    const formatted = `${String(today.getDate()).padStart(2, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${today.getFullYear()}`;
    post.comments.unshift({
      author: String(name).trim(),
      date: formatted,
      avatar: post.image,
      comment: String(comment).trim(),
      replies: [],
    });
    await post.save();
    return res.status(201).json({ comments: post.comments });
  } catch (err) {
    return next(err);
  }
}

export async function listTestimonials(_req: Request, res: Response, next: NextFunction) {
  try {
    const testimonials = await TestimonialModel.find().lean();
    return res.json({ testimonials });
  } catch (err) {
    return next(err);
  }
}

export async function listPricing(_req: Request, res: Response, next: NextFunction) {
  try {
    const plans = await PricingPlanModel.find().lean();
    return res.json({ plans });
  } catch (err) {
    return next(err);
  }
}

export async function listFaqs(_req: Request, res: Response, next: NextFunction) {
  try {
    const faqs = await FaqItemModel.find().lean();
    return res.json({ faqs });
  } catch (err) {
    return next(err);
  }
}

export async function listGallery(_req: Request, res: Response, next: NextFunction) {
  try {
    const items = await GalleryItemModel.find().lean();
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
}

export async function submitContact(req: Request, res: Response, next: NextFunction) {
  try {
    const { name, email, subject, message, sourcePage } = req.body as Record<string, string | undefined>;
    if (!String(name || '').trim() || !String(email || '').trim() || !String(message || '').trim()) {
      return res.status(400).json({ error: 'Name, email address, and message are required' });
    }
    const normalizedEmail = String(email).trim();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
    if (!emailOk) {
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }
    const enquiry = await EnquiryModel.create({
      name: String(name).trim(),
      email: normalizedEmail,
      subject: String(subject || 'General Travel Inquiry').trim(),
      message: String(message).trim(),
      sourcePage: String(sourcePage || 'contact').trim(),
      status: 'New',
    });

    sendEnquiryNotifications({
      name: enquiry.name,
      email: enquiry.email,
      subject: enquiry.subject,
      message: enquiry.message,
      sourcePage: enquiry.sourcePage,
    }).catch((err) => console.error('Enquiry email error:', err));

    return res.status(201).json({ ok: true, enquiry });
  } catch (err) {
    return next(err);
  }
}

export async function subscribeNewsletter(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = req.body as { email?: string };
    if (!String(email || '').trim()) {
      return res.status(400).json({ error: 'Email address is required' });
    }
    const normalized = String(email).trim().toLowerCase();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
    if (!emailOk) {
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }
    const existing = await NewsletterSubscriberModel.findOne({ email: normalized });
    if (existing) {
      return res.status(200).json({ ok: true, alreadySubscribed: true, email: normalized });
    }
    await NewsletterSubscriberModel.create({ email: normalized });
    sendNewsletterNotifications(normalized).catch((err) => console.error('Newsletter email error:', err));
    return res.status(201).json({ ok: true, alreadySubscribed: false, email: normalized });
  } catch (err) {
    return next(err);
  }
}
