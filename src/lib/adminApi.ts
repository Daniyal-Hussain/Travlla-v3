let memoryToken: string | null = null;

export function getStoredAdminToken(): string | null {
  return memoryToken;
}

export function setStoredAdminToken(token: string | null): void {
  memoryToken = token;
}

export interface AdminUserDTO {
  id: string;
  name: string;
  email: string;
  role: 'admin';
  lastLoginAt?: string;
}

export interface AdminBookingDTO {
  _id: string;
  bookingRef: string;
  tourSlug: string;
  tourTitle: string;
  location: string;
  activityType: string;
  travelDate: string;
  travelers: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  specialRequests?: string;
  pricePerDay: number;
  totalEstimate: number;
  status: 'Confirmed' | 'Pending' | 'Cancelled';
  createdAt: string;
}

export interface AdminEnquiryDTO {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  sourcePage: string;
  status: 'New' | 'Replied' | 'Archived';
  adminReply?: string;
  repliedAt?: string;
  createdAt: string;
}

export interface AdminSubscriberDTO {
  _id: string;
  email: string;
  createdAt: string;
}

export interface AdminTourRecord {
  _id: string;
  slug: string;
  title: string;
  location: string;
  city: string;
  activityType: string;
  theme: string;
  durationDays: number;
  durationNights: number;
  hotelRating: number;
  pricePerDay: number;
  rating: number;
  reviewCount: number;
  image: string;
  shortDesc: string;
  featured: boolean;
  travelDate: string;
}

export interface AdminDestinationRecord {
  _id: string;
  slug: string;
  name: string;
  country: string;
  continent: string;
  listingCount: number;
  rating: number;
  image: string;
  summary: string;
}

export interface MailSettingsDTO {
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  hasSmtpPass: boolean;
  fromName: string;
  notificationEmail: string;
  autoNotifyBookings: boolean;
  autoNotifyEnquiries: boolean;
  autoReplyCustomers: boolean;
  configured: boolean;
}

export interface EmailLogDTO {
  _id: string;
  to: string;
  from: string;
  subject: string;
  category: 'booking' | 'enquiry' | 'newsletter' | 'test' | 'reply';
  status: 'sent' | 'not-configured' | 'failed';
  messageId?: string;
  error?: string;
  createdAt: string;
}

export interface AdminOverviewDTO {
  stats: {
    bookingsTotal: number;
    confirmedBookings: number;
    pendingBookings: number;
    cancelledBookings: number;
    totalRevenue: number;
    toursTotal: number;
    destinationsTotal: number;
    enquiriesTotal: number;
    newEnquiriesTotal: number;
    subscribersTotal: number;
  };
  mailStatus: {
    configured: boolean;
    smtpUser: string;
    notificationEmail: string;
  };
  recentBookings: AdminBookingDTO[];
  recentEnquiries: AdminEnquiryDTO[];
  recentEmailLogs: EmailLogDTO[];
}

async function adminRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getStoredAdminToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });

  const rawText = await res.text();
  let data: unknown = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    throw new Error(res.ok ? 'Invalid server response' : `Server error (${res.status})`);
  }

  if (!res.ok) {
    if (res.status === 401) {
      setStoredAdminToken(null);
    }
    throw new Error((data as { error?: string }).error || 'Admin request failed');
  }
  return data as T;
}

export const adminApi = {
  bootstrapStatus: () =>
    adminRequest<{ needsSetup: boolean }>('/api/admin/bootstrap-status'),
  bootstrap: async (payload: { name?: string; email: string; password: string }) => {
    const res = await adminRequest<{ token: string; admin: AdminUserDTO }>('/api/admin/bootstrap', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredAdminToken(res.token);
    return res;
  },
  login: async (email: string, password: string) => {
    const res = await adminRequest<{ token: string; admin: AdminUserDTO }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredAdminToken(res.token);
    return res;
  },
  logout: async () => {
    try {
      await adminRequest<{ ok: boolean }>('/api/admin/logout', { method: 'POST' });
    } finally {
      setStoredAdminToken(null);
    }
  },
  me: () => adminRequest<{ admin: AdminUserDTO }>('/api/admin/me'),
  updateProfile: (payload: { name: string; currentPassword?: string; newPassword?: string }) =>
    adminRequest<{ ok: boolean; admin: AdminUserDTO }>('/api/admin/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getOverview: () => adminRequest<AdminOverviewDTO>('/api/admin/overview'),

  getBookings: (params?: { status?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.set('status', params.status);
    if (params?.q) sp.set('q', params.q);
    return adminRequest<{ bookings: AdminBookingDTO[] }>(`/api/admin/bookings?${sp.toString()}`);
  },
  updateBookingStatus: (id: string, status: 'Confirmed' | 'Pending' | 'Cancelled') =>
    adminRequest<{ booking: AdminBookingDTO }>(`/api/admin/bookings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  deleteBooking: (id: string) =>
    adminRequest<{ ok: boolean }>(`/api/admin/bookings/${id}`, { method: 'DELETE' }),

  getTours: () => adminRequest<{ tours: AdminTourRecord[] }>('/api/admin/tours'),
  createTour: (payload: Partial<AdminTourRecord>) =>
    adminRequest<{ tour: AdminTourRecord }>('/api/admin/tours', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTour: (id: string, payload: Partial<AdminTourRecord>) =>
    adminRequest<{ tour: AdminTourRecord }>(`/api/admin/tours/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteTour: (id: string) =>
    adminRequest<{ ok: boolean }>(`/api/admin/tours/${id}`, { method: 'DELETE' }),

  getDestinations: () => adminRequest<{ destinations: AdminDestinationRecord[] }>('/api/admin/destinations'),
  createDestination: (payload: Partial<AdminDestinationRecord> & { description?: string }) =>
    adminRequest<{ destination: AdminDestinationRecord }>('/api/admin/destinations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateDestination: (id: string, payload: Partial<AdminDestinationRecord>) =>
    adminRequest<{ destination: AdminDestinationRecord }>(`/api/admin/destinations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteDestination: (id: string) =>
    adminRequest<{ ok: boolean }>(`/api/admin/destinations/${id}`, { method: 'DELETE' }),

  getEnquiries: () => adminRequest<{ enquiries: AdminEnquiryDTO[] }>('/api/admin/enquiries'),
  updateEnquiryStatus: (id: string, status: 'New' | 'Replied' | 'Archived') =>
    adminRequest<{ enquiry: AdminEnquiryDTO }>(`/api/admin/enquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  replyEnquiry: (id: string, payload: { subject: string; message: string }) =>
    adminRequest<{
      enquiry: AdminEnquiryDTO;
      emailResult: { ok: boolean; status: string; error?: string };
    }>(`/api/admin/enquiries/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteEnquiry: (id: string) =>
    adminRequest<{ ok: boolean }>(`/api/admin/enquiries/${id}`, { method: 'DELETE' }),

  getSubscribers: () => adminRequest<{ subscribers: AdminSubscriberDTO[] }>('/api/admin/subscribers'),
  deleteSubscriber: (id: string) =>
    adminRequest<{ ok: boolean }>(`/api/admin/subscribers/${id}`, { method: 'DELETE' }),

  getMailSettings: () => adminRequest<{ settings: MailSettingsDTO; logs: EmailLogDTO[] }>('/api/admin/mail-settings'),
  saveMailSettings: (payload: {
    smtpHost: string;
    smtpPort: number;
    smtpSecure: boolean;
    smtpUser: string;
    smtpPass?: string;
    fromName: string;
    notificationEmail: string;
    autoNotifyBookings: boolean;
    autoNotifyEnquiries: boolean;
    autoReplyCustomers: boolean;
  }) =>
    adminRequest<{ ok: boolean; settings: MailSettingsDTO }>('/api/admin/mail-settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  verifyMailSettings: () =>
    adminRequest<{ ok: boolean; configured: boolean; error?: string }>('/api/admin/mail-settings/verify', {
      method: 'POST',
    }),
  sendTestEmail: (recipient: string) =>
    adminRequest<{
      result: { ok: boolean; status: string; messageId?: string; error?: string };
      logs: EmailLogDTO[];
    }>('/api/admin/mail-settings/test', {
      method: 'POST',
      body: JSON.stringify({ recipient }),
    }),
};
