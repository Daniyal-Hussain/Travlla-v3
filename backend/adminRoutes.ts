import { Router } from 'express';
import bcrypt from 'bcryptjs';
import {
  ADMIN_COOKIE_NAME,
  type AuthenticatedAdminRequest,
  requireAdmin,
  signAdminToken,
} from './auth.ts';
import {
  DEFAULT_OWNER_EMAIL,
  getResolvedMailConfig,
  loadPersistedMailSettings,
  normalizeSmtpPass,
  savePersistedMailSettings,
  sendProjectEmail,
  verifySmtpConnection,
} from './mailer.ts';
import {
  AdminUserModel,
  BookingModel,
  DestinationModel,
  EmailLogModel,
  EnquiryModel,
  MailSettingsModel,
  NewsletterSubscriberModel,
  TourModel,
} from './models.ts';

export const adminRouter = Router();

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ---------------------------------------------------------------------------
// Auth Routes
// ---------------------------------------------------------------------------

adminRouter.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    const normalizedEmail = (email || '').trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const admin = await AdminUserModel.findOne({ email: normalizedEmail });
    if (!admin) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, admin.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    const payload = {
      id: String(admin._id),
      email: admin.email,
      name: admin.name,
      role: 'admin' as const,
    };
    const token = signAdminToken(payload);

    const isHttps =
      req.secure || req.headers['x-forwarded-proto'] === 'https';

    res.cookie(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: isHttps ? 'none' : 'lax',
      secure: isHttps,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      token,
      admin: {
        id: payload.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        lastLoginAt: admin.lastLoginAt,
      },
    });
  } catch (err) {
    return next(err);
  }
});

adminRouter.post('/logout', (req, res) => {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.clearCookie(ADMIN_COOKIE_NAME, {
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
  });
  res.json({ ok: true });
});

adminRouter.get('/me', requireAdmin, async (req: AuthenticatedAdminRequest, res, next) => {
  try {
    const admin = await AdminUserModel.findById(req.admin?.id).select('-passwordHash').lean();
    if (!admin) {
      return res.status(401).json({ error: 'Admin account not found' });
    }
    return res.json({
      admin: {
        id: String(admin._id),
        name: admin.name,
        email: admin.email,
        role: admin.role,
        lastLoginAt: admin.lastLoginAt,
      },
    });
  } catch (err) {
    return next(err);
  }
});

adminRouter.put('/profile', requireAdmin, async (req: AuthenticatedAdminRequest, res, next) => {
  try {
    const { name, currentPassword, newPassword } = req.body as {
      name?: string;
      currentPassword?: string;
      newPassword?: string;
    };

    const admin = await AdminUserModel.findById(req.admin?.id);
    if (!admin) {
      return res.status(404).json({ error: 'Admin account not found' });
    }

    if (name && name.trim()) {
      admin.name = name.trim();
    }

    if (newPassword) {
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters.' });
      }
      if (!currentPassword) {
        return res.status(400).json({ error: 'Current password is required to change password.' });
      }
      const matches = await bcrypt.compare(currentPassword, admin.passwordHash);
      if (!matches) {
        return res.status(400).json({ error: 'Current password is incorrect.' });
      }
      admin.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    await admin.save();
    return res.json({
      ok: true,
      admin: {
        id: String(admin._id),
        name: admin.name,
        email: admin.email,
        role: admin.role,
        lastLoginAt: admin.lastLoginAt,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// ---------------------------------------------------------------------------
// Overview Analytics
// ---------------------------------------------------------------------------

adminRouter.get('/overview', requireAdmin, async (_req, res, next) => {
  try {
    const [
      bookingsTotal,
      confirmedBookings,
      pendingBookings,
      cancelledBookings,
      toursTotal,
      destinationsTotal,
      enquiriesTotal,
      newEnquiriesTotal,
      subscribersTotal,
      recentBookings,
      recentEnquiries,
      recentEmailLogs,
      revenueAgg,
      mailConfig,
    ] = await Promise.all([
      BookingModel.countDocuments(),
      BookingModel.countDocuments({ status: 'Confirmed' }),
      BookingModel.countDocuments({ status: 'Pending' }),
      BookingModel.countDocuments({ status: 'Cancelled' }),
      TourModel.countDocuments(),
      DestinationModel.countDocuments(),
      EnquiryModel.countDocuments(),
      EnquiryModel.countDocuments({ status: 'New' }),
      NewsletterSubscriberModel.countDocuments(),
      BookingModel.find().sort({ createdAt: -1 }).limit(6).lean(),
      EnquiryModel.find().sort({ createdAt: -1 }).limit(6).lean(),
      EmailLogModel.find().sort({ createdAt: -1 }).limit(8).lean(),
      BookingModel.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $group: { _id: null, total: { $sum: '$totalEstimate' } } },
      ]),
      getResolvedMailConfig(),
    ]);

    const totalRevenue = revenueAgg[0]?.total || 0;

    return res.json({
      stats: {
        bookingsTotal,
        confirmedBookings,
        pendingBookings,
        cancelledBookings,
        totalRevenue,
        toursTotal,
        destinationsTotal,
        enquiriesTotal,
        newEnquiriesTotal,
        subscribersTotal,
      },
      mailStatus: {
        configured: mailConfig.configured,
        smtpUser: mailConfig.smtpUser,
        notificationEmail: mailConfig.notificationEmail,
      },
      recentBookings,
      recentEnquiries,
      recentEmailLogs,
    });
  } catch (err) {
    return next(err);
  }
});

// ---------------------------------------------------------------------------
// Bookings CRUD
// ---------------------------------------------------------------------------

adminRouter.get('/bookings', requireAdmin, async (req, res, next) => {
  try {
    const { status, q } = req.query;
    const filter: Record<string, unknown> = {};
    if (typeof status === 'string' && status !== 'All') {
      filter.status = status;
    }
    if (typeof q === 'string' && q.trim()) {
      const safe = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { bookingRef: { $regex: safe, $options: 'i' } },
        { customerName: { $regex: safe, $options: 'i' } },
        { customerEmail: { $regex: safe, $options: 'i' } },
        { tourTitle: { $regex: safe, $options: 'i' } },
      ];
    }
    const bookings = await BookingModel.find(filter).sort({ createdAt: -1 }).lean();
    return res.json({ bookings });
  } catch (err) {
    return next(err);
  }
});

adminRouter.patch('/bookings/:id', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body as { status?: 'Confirmed' | 'Pending' | 'Cancelled' };
    if (!status || !['Confirmed', 'Pending', 'Cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid booking status' });
    }
    const booking = await BookingModel.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true },
    ).lean();
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    // Notify customer when status changes
    sendProjectEmail({
      to: booking.customerEmail,
      subject: `Booking ${booking.bookingRef} Status Update: ${status} — TourNaure`,
      text: `Hi ${booking.customerName},\n\nYour booking (${booking.bookingRef}) for ${booking.tourTitle} on ${booking.travelDate} is now marked as ${status}.\n\nBest regards,\nTourNaure Travel`,
      html: `<p>Hi ${booking.customerName},</p><p>Your booking (<strong>${booking.bookingRef}</strong>) for <strong>${booking.tourTitle}</strong> on ${booking.travelDate} is now marked as <strong>${status}</strong>.</p><p>Best regards,<br/>TourNaure Travel</p>`,
      category: 'booking',
    }).catch(() => {});

    return res.json({ booking });
  } catch (err) {
    return next(err);
  }
});

adminRouter.delete('/bookings/:id', requireAdmin, async (req, res, next) => {
  try {
    const deleted = await BookingModel.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// ---------------------------------------------------------------------------
// Tours CRUD
// ---------------------------------------------------------------------------

adminRouter.get('/tours', requireAdmin, async (_req, res, next) => {
  try {
    const tours = await TourModel.find().sort({ featured: -1, title: 1 }).lean();
    return res.json({ tours });
  } catch (err) {
    return next(err);
  }
});

adminRouter.post('/tours', requireAdmin, async (req, res, next) => {
  try {
    const body = req.body as Record<string, unknown>;
    const title = String(body.title || '').trim();
    const location = String(body.location || '').trim();
    if (!title || !location) {
      return res.status(400).json({ error: 'Tour title and location are required.' });
    }

    const baseSlug = slugify(String(body.slug || title));
    const existing = await TourModel.findOne({ slug: baseSlug });
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const image =
      String(body.image || '').trim() ||
      '/src/assets/images/dest_bali_nusa_1795335069302.jpg';

    const tour = await TourModel.create({
      slug,
      title,
      location,
      city: String(body.city || 'New York').trim(),
      activityType: String(body.activityType || 'Adventure').trim(),
      theme: String(body.theme || 'Adventure').trim(),
      durationDays: Math.max(1, Number(body.durationDays) || 5),
      durationNights: Math.max(1, Number(body.durationNights) || 4),
      hotelRating: Math.min(5, Math.max(1, Number(body.hotelRating) || 5)),
      amenities: Array.isArray(body.amenities)
        ? body.amenities
        : ['Reservations', 'Wireless Internet'],
      pricePerDay: Math.max(1, Number(body.pricePerDay) || 59),
      rating: Number(body.rating) || 4.8,
      reviewCount: Number(body.reviewCount) || 24,
      image,
      gallery: [image],
      shortDesc: String(body.shortDesc || `Explore ${title} with guided itineraries and curated stays.`).trim(),
      overview: String(body.overview || body.shortDesc || `Curated multi-day expedition across ${location}.`).trim(),
      geography: String(body.geography || `${location} scenic highlands, coastal horizons, and heritage districts.`).trim(),
      highlights: [{ title: 'Curated Experience:', text: 'Bilingual local guides and scenic boutique stays.' }],
      includes: ['Professional Guides', 'Boutique Stays', 'Daily Breakfast'],
      excludes: ['Personal Expenses'],
      itinerary: [{ day: '01', title: 'Arrival & Orientation', description: `Welcome transfer and orientation across ${location}.` }],
      coordinates: { lat: 0, lng: 0, address: location, label: title },
      featured: Boolean(body.featured ?? true),
      travelDate: String(body.travelDate || '15 Oct 2025').trim(),
    });

    return res.status(201).json({ tour });
  } catch (err) {
    return next(err);
  }
});

adminRouter.put('/tours/:id', requireAdmin, async (req, res, next) => {
  try {
    const body = req.body as Record<string, unknown>;
    const update: Record<string, unknown> = {};
    const fields = [
      'title',
      'location',
      'city',
      'activityType',
      'theme',
      'shortDesc',
      'overview',
      'image',
      'travelDate',
    ];
    for (const f of fields) {
      if (typeof body[f] === 'string' && String(body[f]).trim()) {
        update[f] = String(body[f]).trim();
      }
    }
    if (body.pricePerDay !== undefined) update.pricePerDay = Math.max(1, Number(body.pricePerDay));
    if (body.durationDays !== undefined) update.durationDays = Math.max(1, Number(body.durationDays));
    if (body.durationNights !== undefined) update.durationNights = Math.max(1, Number(body.durationNights));
    if (body.hotelRating !== undefined) update.hotelRating = Math.min(5, Math.max(1, Number(body.hotelRating)));
    if (body.featured !== undefined) update.featured = Boolean(body.featured);

    const tour = await TourModel.findByIdAndUpdate(req.params.id, update, { new: true }).lean();
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }
    return res.json({ tour });
  } catch (err) {
    return next(err);
  }
});

adminRouter.delete('/tours/:id', requireAdmin, async (req, res, next) => {
  try {
    const deleted = await TourModel.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ error: 'Tour not found' });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// ---------------------------------------------------------------------------
// Destinations CRUD
// ---------------------------------------------------------------------------

adminRouter.get('/destinations', requireAdmin, async (_req, res, next) => {
  try {
    const destinations = await DestinationModel.find().sort({ name: 1 }).lean();
    return res.json({ destinations });
  } catch (err) {
    return next(err);
  }
});

adminRouter.post('/destinations', requireAdmin, async (req, res, next) => {
  try {
    const body = req.body as Record<string, unknown>;
    const name = String(body.name || '').trim();
    const country = String(body.country || '').trim();
    if (!name || !country) {
      return res.status(400).json({ error: 'Destination name and country are required.' });
    }
    const baseSlug = slugify(String(body.slug || name));
    const existing = await DestinationModel.findOne({ slug: baseSlug });
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
    const image =
      String(body.image || '').trim() ||
      '/src/assets/images/dest_switzerland_lake_1795335066819.jpg';

    const destination = await DestinationModel.create({
      slug,
      name,
      country,
      continent: String(body.continent || 'Asia').trim(),
      listingCount: Math.max(1, Number(body.listingCount) || 12),
      rating: Number(body.rating) || 4.8,
      image,
      bannerImages: [image],
      summary: String(body.summary || 'Adventure Tour Luxury Scenic Culture').trim(),
      paragraphs: [
        String(body.description || `${name}, ${country} blends scenic natural wonders with vibrant local hospitality.`).trim(),
      ],
      features: [
        'Explaining historical, cultural, and natural significance of place',
        'Assisting with logistics like hotel check-ins, local transport, and dining',
      ],
      reviews: [],
    });

    return res.status(201).json({ destination });
  } catch (err) {
    return next(err);
  }
});

adminRouter.put('/destinations/:id', requireAdmin, async (req, res, next) => {
  try {
    const body = req.body as Record<string, unknown>;
    const update: Record<string, unknown> = {};
    if (typeof body.name === 'string' && body.name.trim()) update.name = body.name.trim();
    if (typeof body.country === 'string' && body.country.trim()) update.country = body.country.trim();
    if (typeof body.continent === 'string' && body.continent.trim()) update.continent = body.continent.trim();
    if (typeof body.summary === 'string' && body.summary.trim()) update.summary = body.summary.trim();
    if (typeof body.image === 'string' && body.image.trim()) update.image = body.image.trim();
    if (body.listingCount !== undefined) update.listingCount = Math.max(1, Number(body.listingCount));
    if (body.rating !== undefined) update.rating = Math.min(5, Math.max(1, Number(body.rating)));

    const destination = await DestinationModel.findByIdAndUpdate(req.params.id, update, { new: true }).lean();
    if (!destination) {
      return res.status(404).json({ error: 'Destination not found' });
    }
    return res.json({ destination });
  } catch (err) {
    return next(err);
  }
});

adminRouter.delete('/destinations/:id', requireAdmin, async (req, res, next) => {
  try {
    const deleted = await DestinationModel.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ error: 'Destination not found' });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// ---------------------------------------------------------------------------
// Enquiries & Direct Nodemailer Reply
// ---------------------------------------------------------------------------

adminRouter.get('/enquiries', requireAdmin, async (_req, res, next) => {
  try {
    const enquiries = await EnquiryModel.find().sort({ createdAt: -1 }).lean();
    return res.json({ enquiries });
  } catch (err) {
    return next(err);
  }
});

adminRouter.patch('/enquiries/:id', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body as { status?: 'New' | 'Replied' | 'Archived' };
    if (!status || !['New', 'Replied', 'Archived'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const enquiry = await EnquiryModel.findByIdAndUpdate(req.params.id, { status }, { new: true }).lean();
    if (!enquiry) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }
    return res.json({ enquiry });
  } catch (err) {
    return next(err);
  }
});

adminRouter.post('/enquiries/:id/reply', requireAdmin, async (req, res, next) => {
  try {
    const { subject, message } = req.body as { subject?: string; message?: string };
    if (!message?.trim()) {
      return res.status(400).json({ error: 'Reply message is required.' });
    }
    const enquiry = await EnquiryModel.findById(req.params.id);
    if (!enquiry) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }

    const emailSubject = (subject || `Re: ${enquiry.subject}`).trim();
    const sendResult = await sendProjectEmail({
      to: enquiry.email,
      subject: emailSubject,
      text: `Hi ${enquiry.name},\n\n${message.trim()}\n\nBest regards,\nTourNaure Concierge`,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #d7ebee;border-radius:12px;"><p>Hi ${enquiry.name},</p><p>${message.trim().replace(/\n/g, '<br />')}</p><p style="margin-top:20px;color:#526c71;">Best regards,<br/><strong>TourNaure Travel</strong></p></div>`,
      category: 'reply',
    });

    enquiry.status = 'Replied';
    enquiry.adminReply = message.trim();
    enquiry.repliedAt = new Date();
    await enquiry.save();

    return res.json({ enquiry, emailResult: sendResult });
  } catch (err) {
    return next(err);
  }
});

adminRouter.delete('/enquiries/:id', requireAdmin, async (req, res, next) => {
  try {
    const deleted = await EnquiryModel.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// ---------------------------------------------------------------------------
// Newsletter Subscribers
// ---------------------------------------------------------------------------

adminRouter.get('/subscribers', requireAdmin, async (_req, res, next) => {
  try {
    const subscribers = await NewsletterSubscriberModel.find().sort({ createdAt: -1 }).lean();
    return res.json({ subscribers });
  } catch (err) {
    return next(err);
  }
});

adminRouter.delete('/subscribers/:id', requireAdmin, async (req, res, next) => {
  try {
    const deleted = await NewsletterSubscriberModel.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ error: 'Subscriber not found' });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// ---------------------------------------------------------------------------
// Nodemailer SMTP Settings, Verification, Test Email & Logs
// ---------------------------------------------------------------------------

adminRouter.get('/mail-settings', requireAdmin, async (_req, res, next) => {
  try {
    const [cfg, logs] = await Promise.all([
      getResolvedMailConfig(),
      EmailLogModel.find().sort({ createdAt: -1 }).limit(30).lean(),
    ]);

    return res.json({
      settings: {
        smtpHost: cfg.smtpHost,
        smtpPort: cfg.smtpPort,
        smtpSecure: cfg.smtpSecure,
        smtpUser: cfg.smtpUser,
        hasSmtpPass: Boolean(cfg.smtpPass),
        fromName: cfg.fromName,
        notificationEmail: cfg.notificationEmail,
        autoNotifyBookings: cfg.autoNotifyBookings,
        autoNotifyEnquiries: cfg.autoNotifyEnquiries,
        autoReplyCustomers: cfg.autoReplyCustomers,
        configured: cfg.configured,
      },
      logs,
    });
  } catch (err) {
    return next(err);
  }
});

adminRouter.put('/mail-settings', requireAdmin, async (req, res, next) => {
  try {
    const {
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser,
      smtpPass,
      fromName,
      notificationEmail,
      autoNotifyBookings,
      autoNotifyEnquiries,
      autoReplyCustomers,
    } = req.body as Record<string, unknown>;

    const existing = await MailSettingsModel.findOne({ key: 'default' });
    const persisted = loadPersistedMailSettings();
    const nextHost = String(smtpHost || existing?.smtpHost || persisted?.smtpHost || 'smtp.gmail.com').trim();
    const rawPass =
      typeof smtpPass === 'string' && smtpPass.trim().length > 0
        ? smtpPass
        : existing?.smtpPass || persisted?.smtpPass || process.env.SMTP_PASS || '';
    const nextPass = normalizeSmtpPass(rawPass, nextHost);

    const payloadToSave = {
      smtpHost: nextHost,
      smtpPort: Number(smtpPort) || 465,
      smtpSecure: typeof smtpSecure === 'boolean' ? smtpSecure : true,
      smtpUser: String(smtpUser || DEFAULT_OWNER_EMAIL).trim(),
      smtpPass: nextPass,
      fromName: String(fromName || 'TourNaure Travel').trim(),
      notificationEmail: String(notificationEmail || DEFAULT_OWNER_EMAIL).trim(),
      autoNotifyBookings: typeof autoNotifyBookings === 'boolean' ? autoNotifyBookings : true,
      autoNotifyEnquiries: typeof autoNotifyEnquiries === 'boolean' ? autoNotifyEnquiries : true,
      autoReplyCustomers: typeof autoReplyCustomers === 'boolean' ? autoReplyCustomers : true,
    };

    savePersistedMailSettings(payloadToSave);

    const updated = await MailSettingsModel.findOneAndUpdate(
      { key: 'default' },
      {
        key: 'default',
        ...payloadToSave,
        updatedAt: new Date(),
      },
      { upsert: true, new: true },
    ).lean();

    const cfg = await getResolvedMailConfig();
    return res.json({
      ok: true,
      settings: {
        smtpHost: updated.smtpHost,
        smtpPort: updated.smtpPort,
        smtpSecure: updated.smtpSecure,
        smtpUser: updated.smtpUser,
        hasSmtpPass: Boolean(cfg.smtpPass),
        fromName: updated.fromName,
        notificationEmail: updated.notificationEmail,
        autoNotifyBookings: updated.autoNotifyBookings,
        autoNotifyEnquiries: updated.autoNotifyEnquiries,
        autoReplyCustomers: updated.autoReplyCustomers,
        configured: cfg.configured,
      },
    });
  } catch (err) {
    return next(err);
  }
});

adminRouter.post('/mail-settings/verify', requireAdmin, async (_req, res, next) => {
  try {
    const result = await verifySmtpConnection();
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

adminRouter.post('/mail-settings/test', requireAdmin, async (req, res, next) => {
  try {
    const { recipient } = req.body as { recipient?: string };
    const cfg = await getResolvedMailConfig();
    const targetEmail = (recipient || cfg.notificationEmail || DEFAULT_OWNER_EMAIL).trim();

    const result = await sendProjectEmail({
      to: targetEmail,
      subject: 'TourNaure Nodemailer Connection Test',
      text: `Hello!\n\nThis is a live Nodemailer test email sent from your TourNaure backend (${cfg.smtpUser}).\nTimestamp: ${new Date().toISOString()}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #d7ebee;border-radius:12px;overflow:hidden;"><div style="background:#094B53;color:#fff;padding:18px 22px;"><h2 style="margin:0;font-size:18px;">TourNaure Nodemailer Test</h2></div><div style="padding:20px 22px;color:#183135;font-size:14px;"><p>Your Nodemailer integration is connected with <strong>${cfg.smtpUser}</strong>.</p><p>Sent at: ${new Date().toISOString()}</p></div></div>`,
      category: 'test',
    });

    const logs = await EmailLogModel.find().sort({ createdAt: -1 }).limit(30).lean();
    return res.json({ result, logs });
  } catch (err) {
    return next(err);
  }
});
