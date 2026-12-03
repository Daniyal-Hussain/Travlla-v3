import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  CheckCircle2,
  Compass,
  ExternalLink,
  Globe,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Trash2,
  Users,
  X,
  Pencil,
} from 'lucide-react';
import { toast } from 'sonner';
import { TravllaLogo } from '../components/TravllaLogo';
import {
  adminApi,
  type AdminBookingDTO,
  type AdminDestinationRecord,
  type AdminEnquiryDTO,
  type AdminOverviewDTO,
  type AdminSubscriberDTO,
  type AdminTourRecord,
  type AdminUserDTO,
  type EmailLogDTO,
  type MailSettingsDTO,
} from '../lib/adminApi';

type AdminTab =
  | 'overview'
  | 'bookings'
  | 'tours'
  | 'destinations'
  | 'enquiries'
  | 'subscribers'
  | 'email'
  | 'account';

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'tours', label: 'Tours', icon: Compass },
  { id: 'destinations', label: 'Destinations', icon: Globe },
  { id: 'enquiries', label: 'Enquiries', icon: MessageSquare },
  { id: 'subscribers', label: 'Subscribers', icon: Users },
  { id: 'email', label: 'Email & Nodemailer', icon: Mail },
  { id: 'account', label: 'Account Security', icon: Settings },
];

function StatusText({ status }: { status: string }) {
  const s = status.toLowerCase();
  let colorClass = 'text-slate-600';
  if (s === 'confirmed' || s === 'sent' || s === 'replied') {
    colorClass = 'text-[#16A34A]';
  } else if (s === 'pending' || s === 'new' || s === 'not-configured') {
    colorClass = 'text-[#D97706]';
  } else if (s === 'cancelled' || s === 'failed') {
    colorClass = 'text-[#DC2626]';
  }
  return <span className={`font-semibold text-xs whitespace-nowrap ${colorClass}`}>{status}</span>;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function AdminPortalPage() {
  const navigate = useNavigate();
  const [authChecking, setAuthChecking] = useState(true);
  const [adminUser, setAdminUser] = useState<AdminUserDTO | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Data states
  const [loading, setLoading] = useState(false);
  const [overview, setOverview] = useState<AdminOverviewDTO | null>(null);
  const [bookings, setBookings] = useState<AdminBookingDTO[]>([]);
  const [bookingFilter, setBookingFilter] = useState('All');
  const [bookingSearch, setBookingSearch] = useState('');

  const [tours, setTours] = useState<AdminTourRecord[]>([]);
  const [destinations, setDestinations] = useState<AdminDestinationRecord[]>([]);
  const [enquiries, setEnquiries] = useState<AdminEnquiryDTO[]>([]);
  const [enquiryFilter, setEnquiryFilter] = useState('All');
  const [subscribers, setSubscribers] = useState<AdminSubscriberDTO[]>([]);

  // Email settings state
  const [mailSettings, setMailSettings] = useState<MailSettingsDTO | null>(null);
  const [emailLogs, setEmailLogs] = useState<EmailLogDTO[]>([]);
  const [smtpPassInput, setSmtpPassInput] = useState('');
  const [testRecipient, setTestRecipient] = useState('gbtournature@gmail.com');
  const [mailBusy, setMailBusy] = useState(false);

  // Tour Modal
  const [tourModalOpen, setTourModalOpen] = useState(false);
  const [editingTour, setEditingTour] = useState<AdminTourRecord | null>(null);
  const [tourForm, setTourForm] = useState({
    title: '',
    location: '',
    city: 'New York',
    activityType: 'Adventure',
    theme: 'Adventure',
    durationDays: 5,
    durationNights: 4,
    hotelRating: 5,
    pricePerDay: 65,
    travelDate: '15 Oct 2025',
    shortDesc: '',
    image: '/src/assets/images/dest_bali_nusa_1795335069302.jpg',
    featured: true,
  });

  // Destination Modal
  const [destModalOpen, setDestModalOpen] = useState(false);
  const [editingDest, setEditingDest] = useState<AdminDestinationRecord | null>(null);
  const [destForm, setDestForm] = useState({
    name: '',
    country: '',
    continent: 'Asia',
    listingCount: 15,
    rating: 4.8,
    summary: 'Adventure Tour Luxury Culture',
    image: '/src/assets/images/dest_switzerland_lake_1795335066819.jpg',
  });

  // Enquiry Reply Modal
  const [replyTarget, setReplyTarget] = useState<AdminEnquiryDTO | null>(null);
  const [replySubject, setReplySubject] = useState('');
  const [replyMessage, setReplyMessage] = useState('');
  const [replySending, setReplySending] = useState(false);

  // Account Profile form
  const [profileName, setProfileName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  useEffect(() => {
    adminApi
      .me()
      .then((res) => {
        setAdminUser(res.admin);
        setProfileName(res.admin.name);
        setAuthChecking(false);
      })
      .catch(() => {
        setAuthChecking(false);
        navigate('/admin/login', { replace: true });
      });
  }, [navigate]);

  const loadTabData = useCallback(async (tab: AdminTab) => {
    setLoading(true);
    try {
      if (tab === 'overview') {
        const res = await adminApi.getOverview();
        setOverview(res);
      } else if (tab === 'bookings') {
        const res = await adminApi.getBookings({ status: bookingFilter, q: bookingSearch });
        setBookings(res.bookings);
      } else if (tab === 'tours') {
        const res = await adminApi.getTours();
        setTours(res.tours);
      } else if (tab === 'destinations') {
        const res = await adminApi.getDestinations();
        setDestinations(res.destinations);
      } else if (tab === 'enquiries') {
        const res = await adminApi.getEnquiries();
        setEnquiries(res.enquiries);
      } else if (tab === 'subscribers') {
        const res = await adminApi.getSubscribers();
        setSubscribers(res.subscribers);
      } else if (tab === 'email') {
        const res = await adminApi.getMailSettings();
        setMailSettings(res.settings);
        setEmailLogs(res.logs);
        setTestRecipient(res.settings.notificationEmail || 'gbtournature@gmail.com');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [bookingFilter, bookingSearch]);

  useEffect(() => {
    if (!authChecking && adminUser) {
      loadTabData(activeTab);
    }
  }, [authChecking, adminUser, activeTab, loadTabData]);

  const handleLogout = async () => {
    await adminApi.logout();
    toast.success('Signed out');
    navigate('/admin/login', { replace: true });
  };

  const handleBookingStatus = async (id: string, status: 'Confirmed' | 'Pending' | 'Cancelled') => {
    try {
      const res = await adminApi.updateBookingStatus(id, status);
      setBookings((prev) => prev.map((b) => (b._id === id ? res.booking : b)));
      toast.success(`Booking updated to ${status}`);
      if (activeTab === 'overview') loadTabData('overview');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleDeleteBooking = async (id: string) => {
    try {
      await adminApi.deleteBooking(id);
      setBookings((prev) => prev.filter((b) => b._id !== id));
      toast.success('Booking deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const openNewTourModal = () => {
    setEditingTour(null);
    setTourForm({
      title: '',
      location: '',
      city: 'New York',
      activityType: 'Adventure',
      theme: 'Adventure',
      durationDays: 5,
      durationNights: 4,
      hotelRating: 5,
      pricePerDay: 65,
      travelDate: '15 Oct 2025',
      shortDesc: '',
      image: '/src/assets/images/dest_bali_nusa_1795335069302.jpg',
      featured: true,
    });
    setTourModalOpen(true);
  };

  const openEditTourModal = (t: AdminTourRecord) => {
    setEditingTour(t);
    setTourForm({
      title: t.title,
      location: t.location,
      city: t.city,
      activityType: t.activityType,
      theme: t.theme,
      durationDays: t.durationDays,
      durationNights: t.durationNights,
      hotelRating: t.hotelRating,
      pricePerDay: t.pricePerDay,
      travelDate: t.travelDate,
      shortDesc: t.shortDesc,
      image: t.image,
      featured: t.featured,
    });
    setTourModalOpen(true);
  };

  const handleSaveTour = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingTour) {
        const res = await adminApi.updateTour(editingTour._id, tourForm);
        setTours((prev) => prev.map((t) => (t._id === editingTour._id ? res.tour : t)));
        toast.success('Tour updated');
      } else {
        const res = await adminApi.createTour(tourForm);
        setTours((prev) => [res.tour, ...prev]);
        toast.success('Tour created');
      }
      setTourModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save tour');
    }
  };

  const handleDeleteTour = async (id: string) => {
    try {
      await adminApi.deleteTour(id);
      setTours((prev) => prev.filter((t) => t._id !== id));
      toast.success('Tour removed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const openNewDestModal = () => {
    setEditingDest(null);
    setDestForm({
      name: '',
      country: '',
      continent: 'Asia',
      listingCount: 15,
      rating: 4.8,
      summary: 'Adventure Tour Luxury Culture',
      image: '/src/assets/images/dest_switzerland_lake_1795335066819.jpg',
    });
    setDestModalOpen(true);
  };

  const openEditDestModal = (d: AdminDestinationRecord) => {
    setEditingDest(d);
    setDestForm({
      name: d.name,
      country: d.country,
      continent: d.continent,
      listingCount: d.listingCount,
      rating: d.rating,
      summary: d.summary,
      image: d.image,
    });
    setDestModalOpen(true);
  };

  const handleSaveDest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingDest) {
        const res = await adminApi.updateDestination(editingDest._id, destForm);
        setDestinations((prev) => prev.map((d) => (d._id === editingDest._id ? res.destination : d)));
        toast.success('Destination updated');
      } else {
        const res = await adminApi.createDestination(destForm);
        setDestinations((prev) => [res.destination, ...prev]);
        toast.success('Destination created');
      }
      setDestModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save destination');
    }
  };

  const handleDeleteDest = async (id: string) => {
    try {
      await adminApi.deleteDestination(id);
      setDestinations((prev) => prev.filter((d) => d._id !== id));
      toast.success('Destination deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget) return;
    setReplySending(true);
    try {
      const res = await adminApi.replyEnquiry(replyTarget._id, {
        subject: replySubject,
        message: replyMessage,
      });
      setEnquiries((prev) => prev.map((enq) => (enq._id === replyTarget._id ? res.enquiry : enq)));
      if (res.emailResult.ok) {
        toast.success(`Reply emailed via Nodemailer to ${replyTarget.email}`);
      } else {
        toast.warning(`Enquiry marked Replied, but SMTP email not delivered: ${res.emailResult.error || 'SMTP not configured'}`);
      }
      setReplyTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reply failed');
    } finally {
      setReplySending(false);
    }
  };

  const handleDeleteEnquiry = async (id: string) => {
    try {
      await adminApi.deleteEnquiry(id);
      setEnquiries((prev) => prev.filter((e) => e._id !== id));
      toast.success('Enquiry deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleDeleteSubscriber = async (id: string) => {
    try {
      await adminApi.deleteSubscriber(id);
      setSubscribers((prev) => prev.filter((s) => s._id !== id));
      toast.success('Subscriber removed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const savePendingMailSettingsIfNeeded = async () => {
    if (!mailSettings) return;
    if (!smtpPassInput.trim()) return;
    const res = await adminApi.saveMailSettings({
      smtpHost: mailSettings.smtpHost,
      smtpPort: mailSettings.smtpPort,
      smtpSecure: mailSettings.smtpSecure,
      smtpUser: mailSettings.smtpUser,
      smtpPass: smtpPassInput.trim(),
      fromName: mailSettings.fromName,
      notificationEmail: mailSettings.notificationEmail,
      autoNotifyBookings: mailSettings.autoNotifyBookings,
      autoNotifyEnquiries: mailSettings.autoNotifyEnquiries,
      autoReplyCustomers: mailSettings.autoReplyCustomers,
    });
    setMailSettings(res.settings);
    setSmtpPassInput('');
  };

  const handleSaveMailSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mailSettings) return;
    setMailBusy(true);
    try {
      const res = await adminApi.saveMailSettings({
        smtpHost: mailSettings.smtpHost,
        smtpPort: mailSettings.smtpPort,
        smtpSecure: mailSettings.smtpSecure,
        smtpUser: mailSettings.smtpUser,
        smtpPass: smtpPassInput || undefined,
        fromName: mailSettings.fromName,
        notificationEmail: mailSettings.notificationEmail,
        autoNotifyBookings: mailSettings.autoNotifyBookings,
        autoNotifyEnquiries: mailSettings.autoNotifyEnquiries,
        autoReplyCustomers: mailSettings.autoReplyCustomers,
      });
      setMailSettings(res.settings);
      setSmtpPassInput('');
      toast.success('Nodemailer SMTP settings saved permanently');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save email settings');
    } finally {
      setMailBusy(false);
    }
  };

  const handleVerifySmtp = async () => {
    setMailBusy(true);
    try {
      await savePendingMailSettingsIfNeeded();
      const res = await adminApi.verifyMailSettings();
      if (res.ok) {
        toast.success('SMTP connection verified successfully with Nodemailer!');
      } else {
        toast.error(res.error || 'SMTP connection verification failed');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setMailBusy(false);
    }
  };

  const handleSendTestEmail = async () => {
    setMailBusy(true);
    try {
      await savePendingMailSettingsIfNeeded();
      const res = await adminApi.sendTestEmail(testRecipient);
      setEmailLogs(res.logs);
      if (res.result.ok) {
        toast.success(`Test email delivered to ${testRecipient}`);
      } else {
        toast.error(res.result.error || 'Test email failed');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Test email error');
    } finally {
      setMailBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const res = await adminApi.updateProfile({
        name: profileName,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      setAdminUser(res.admin);
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Admin account updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update account');
    } finally {
      setProfileSaving(false);
    }
  };

  const filteredEnquiries = useMemo(() => {
    if (enquiryFilter === 'All') return enquiries;
    return enquiries.filter((e) => e.status === enquiryFilter);
  }, [enquiries, enquiryFilter]);

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Overview';

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#f4f7f8] flex items-center justify-center text-sm text-[#526c71]">
        Verifying admin session...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7f8] text-[#183135] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation (256px) */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-white border-r border-slate-200 flex flex-col shrink-0 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <TravllaLogo variant="light" compact />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#094B53] text-white'
                    : 'text-[#436065] hover:bg-slate-100 hover:text-[#094B53]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2">
          <div className="text-xs text-[#5d7a7f] truncate">{adminUser?.email}</div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium text-[#183135] hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb left, 1-2 primary actions right */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-[#094B53] hover:bg-slate-50"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-[#5d7a7f]">Admin</span>
              <span className="text-slate-300">/</span>
              <span className="font-semibold text-[#094B53] truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => loadTabData(activeTab)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-[#436065] hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <Link
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#094B53] hover:bg-[#073b42] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              View Site
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto space-y-6">
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <>
              {/* Nodemailer Status Notice */}
              {overview && (
                <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#094B53]">
                      <Mail className="w-4 h-4" />
                      <span>Nodemailer Integration</span>
                      <span className="text-slate-300">·</span>
                      <StatusText status={overview.mailStatus.configured ? 'Sent Ready' : 'Not Configured'} />
                    </div>
                    <p className="text-sm text-[#526c71]">
                      Owner notification address:{' '}
                      <span className="font-mono text-[#094B53]">{overview.mailStatus.notificationEmail}</span>
                      {!overview.mailStatus.configured &&
                        ' — Add your Gmail App Password in Email & Nodemailer to enable live email delivery.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('email')}
                    className="px-4 py-2 rounded-lg bg-[#094B53] hover:bg-[#073b42] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Configure Email
                  </button>
                </div>
              )}

              {/* KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs font-medium text-[#5d7a7f]">Estimated Revenue</div>
                  <div className="mt-2 font-display text-2xl font-bold text-[#094B53] tabular-nums">
                    ${(overview?.stats.totalRevenue ?? 0).toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs text-[#526c71] tabular-nums">
                    {overview?.stats.confirmedBookings ?? 0} confirmed · {overview?.stats.pendingBookings ?? 0} pending
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs font-medium text-[#5d7a7f]">Total Bookings</div>
                  <div className="mt-2 font-display text-2xl font-bold text-[#094B53] tabular-nums">
                    {overview?.stats.bookingsTotal ?? 0}
                  </div>
                  <div className="mt-1 text-xs text-[#526c71] tabular-nums">
                    {overview?.stats.cancelledBookings ?? 0} cancelled
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs font-medium text-[#5d7a7f]">Tours &amp; Destinations</div>
                  <div className="mt-2 font-display text-2xl font-bold text-[#094B53] tabular-nums">
                    {overview?.stats.toursTotal ?? 0} / {overview?.stats.destinationsTotal ?? 0}
                  </div>
                  <div className="mt-1 text-xs text-[#526c71]">Live catalog in MongoDB</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs font-medium text-[#5d7a7f]">Enquiries &amp; Subscribers</div>
                  <div className="mt-2 font-display text-2xl font-bold text-[#094B53] tabular-nums">
                    {overview?.stats.enquiriesTotal ?? 0} / {overview?.stats.subscribersTotal ?? 0}
                  </div>
                  <div className="mt-1 text-xs text-[#526c71] tabular-nums">
                    {overview?.stats.newEnquiriesTotal ?? 0} awaiting reply
                  </div>
                </div>
              </div>

              {/* Recent Bookings Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#094B53]">Recent Bookings</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('bookings')}
                    className="text-xs font-semibold text-[#094B53] hover:underline cursor-pointer"
                  >
                    Manage All
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-[#5d7a7f]">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Ref</th>
                        <th className="py-3 px-4 font-semibold">Customer</th>
                        <th className="py-3 px-4 font-semibold">Tour</th>
                        <th className="py-3 px-4 font-semibold">Travel Date</th>
                        <th className="py-3 px-4 font-semibold text-right">Total</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(overview?.recentBookings || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-sm text-[#5d7a7f]">
                            {loading ? 'Loading bookings...' : 'No tour bookings recorded yet.'}
                          </td>
                        </tr>
                      ) : (
                        overview?.recentBookings.map((b) => (
                          <tr key={b._id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-mono text-xs text-[#094B53] tabular-nums">{b.bookingRef}</td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-[#183135]">{b.customerName}</div>
                              <div className="text-xs text-[#5d7a7f]">{b.customerEmail}</div>
                            </td>
                            <td className="py-3 px-4 text-[#436065]">{b.tourTitle}</td>
                            <td className="py-3 px-4 text-xs text-[#526c71] tabular-nums">{b.travelDate}</td>
                            <td className="py-3 px-4 text-right font-semibold tabular-nums">${b.totalEstimate}</td>
                            <td className="py-3 px-4">
                              <StatusText status={b.status} />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Enquiries & Recent Email Logs */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-[#094B53]">Recent Enquiries</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('enquiries')}
                      className="text-xs font-semibold text-[#094B53] hover:underline cursor-pointer"
                    >
                      Open Inbox
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {(overview?.recentEnquiries || []).length === 0 ? (
                      <div className="py-8 text-center text-sm text-[#5d7a7f]">No enquiries yet.</div>
                    ) : (
                      overview?.recentEnquiries.map((enq) => (
                        <div key={enq._id} className="p-4 flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#183135] truncate">{enq.subject}</div>
                            <div className="text-xs text-[#5d7a7f] mt-0.5">
                              {enq.name} · {enq.email}
                            </div>
                          </div>
                          <StatusText status={enq.status} />
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-[#094B53]">Recent Email Logs</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('email')}
                      className="text-xs font-semibold text-[#094B53] hover:underline cursor-pointer"
                    >
                      Email Console
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {(overview?.recentEmailLogs || []).length === 0 ? (
                      <div className="py-8 text-center text-sm text-[#5d7a7f]">No emails dispatched yet.</div>
                    ) : (
                      overview?.recentEmailLogs.map((log) => (
                        <div key={log._id} className="p-4 flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#183135] truncate">{log.subject}</div>
                            <div className="text-xs text-[#5d7a7f] mt-0.5 truncate">
                              To: {log.to} · {log.category}
                            </div>
                          </div>
                          <StatusText status={log.status} />
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* BOOKINGS TAB */}
          {activeTab === 'bookings' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="Search ref, customer, email, or tour..."
                    className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[#094B53]"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {['All', 'Confirmed', 'Pending', 'Cancelled'].map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setBookingFilter(status)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        bookingFilter === status
                          ? 'bg-white text-[#094B53] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-[#5d7a7f]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Ref</th>
                      <th className="py-3 px-4 font-semibold">Customer</th>
                      <th className="py-3 px-4 font-semibold">Tour &amp; Date</th>
                      <th className="py-3 px-4 font-semibold text-right">Guests</th>
                      <th className="py-3 px-4 font-semibold text-right">Total</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bookings.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-sm text-[#5d7a7f]">
                          No bookings found matching your filter.
                        </td>
                      </tr>
                    ) : (
                      bookings.map((b) => (
                        <tr key={b._id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4 font-mono text-xs text-[#094B53] tabular-nums">{b.bookingRef}</td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#183135]">{b.customerName}</div>
                            <div className="text-xs text-[#5d7a7f]">
                              {b.customerEmail} · {b.customerPhone}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#183135]">{b.tourTitle}</div>
                            <div className="text-xs text-[#5d7a7f] tabular-nums">
                              {b.travelDate} · {b.activityType}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums">{b.travelers}</td>
                          <td className="py-3.5 px-4 text-right font-semibold tabular-nums">${b.totalEstimate}</td>
                          <td className="py-3.5 px-4">
                            <select
                              value={b.status}
                              onChange={(e) =>
                                handleBookingStatus(
                                  b._id,
                                  e.target.value as 'Confirmed' | 'Pending' | 'Cancelled',
                                )
                              }
                              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-[#183135] bg-white focus:outline-none focus:border-[#094B53]"
                            >
                              <option value="Confirmed">Confirmed</option>
                              <option value="Pending">Pending</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteBooking(b._id)}
                              aria-label="Delete booking"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TOURS TAB */}
          {activeTab === 'tours' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#094B53]">Tour Packages ({tours.length})</h2>
                  <p className="text-sm text-[#526c71]">Create, edit, or remove live tour packages synced with MongoDB.</p>
                </div>
                <button
                  type="button"
                  onClick={openNewTourModal}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#094B53] hover:bg-[#073b42] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Add Tour
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-[#5d7a7f]">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Tour</th>
                        <th className="py-3 px-4 font-semibold">Location</th>
                        <th className="py-3 px-4 font-semibold">Activity / Theme</th>
                        <th className="py-3 px-4 font-semibold text-right">Duration</th>
                        <th className="py-3 px-4 font-semibold text-right">Price/Day</th>
                        <th className="py-3 px-4 font-semibold">Featured</th>
                        <th className="py-3 px-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tours.map((t) => (
                        <tr key={t._id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={t.image}
                                alt={t.title}
                                className="w-10 h-10 rounded-lg object-cover shrink-0 border border-slate-200"
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-[#094B53] truncate">{t.title}</div>
                                <div className="text-xs text-[#5d7a7f] font-mono truncate">{t.slug}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#436065]">{t.location}</td>
                          <td className="py-3 px-4 text-xs text-[#526c71]">
                            {t.activityType} · {t.theme}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-xs">
                            {t.durationDays}d / {t.durationNights}n
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums">${t.pricePerDay}</td>
                          <td className="py-3 px-4">
                            <StatusText status={t.featured ? 'Confirmed' : 'Pending'} />
                          </td>
                          <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditTourModal(t)}
                              aria-label="Edit tour"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#094B53] hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTour(t._id)}
                              aria-label="Delete tour"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* DESTINATIONS TAB */}
          {activeTab === 'destinations' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#094B53]">Destinations ({destinations.length})</h2>
                  <p className="text-sm text-[#526c71]">Manage featured global destinations in MongoDB.</p>
                </div>
                <button
                  type="button"
                  onClick={openNewDestModal}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#094B53] hover:bg-[#073b42] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Add Destination
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-[#5d7a7f]">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Destination</th>
                        <th className="py-3 px-4 font-semibold">Country</th>
                        <th className="py-3 px-4 font-semibold">Continent</th>
                        <th className="py-3 px-4 font-semibold text-right">Listings</th>
                        <th className="py-3 px-4 font-semibold text-right">Rating</th>
                        <th className="py-3 px-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {destinations.map((d) => (
                        <tr key={d._id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={d.image}
                                alt={d.name}
                                className="w-10 h-10 rounded-lg object-cover shrink-0 border border-slate-200"
                              />
                              <div>
                                <div className="font-semibold text-[#094B53]">{d.name}</div>
                                <div className="text-xs text-[#5d7a7f] font-mono">{d.slug}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#436065]">{d.country}</td>
                          <td className="py-3 px-4 text-xs text-[#526c71]">{d.continent}</td>
                          <td className="py-3 px-4 text-right tabular-nums">{d.listingCount}</td>
                          <td className="py-3 px-4 text-right tabular-nums font-medium">{d.rating}</td>
                          <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditDestModal(d)}
                              aria-label="Edit destination"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#094B53] hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDest(d._id)}
                              aria-label="Delete destination"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ENQUIRIES TAB */}
          {activeTab === 'enquiries' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-base font-bold text-[#094B53]">Customer Enquiries</h2>
                  <p className="text-xs text-[#5d7a7f] mt-0.5">
                    Reply directly to customers via Nodemailer from {mailSettings?.smtpUser || 'gbtournature@gmail.com'}.
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {['All', 'New', 'Replied', 'Archived'].map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setEnquiryFilter(status)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        enquiryFilter === status
                          ? 'bg-white text-[#094B53] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {filteredEnquiries.length === 0 ? (
                  <div className="py-10 text-center text-sm text-[#5d7a7f]">No enquiries in this view.</div>
                ) : (
                  filteredEnquiries.map((enq) => (
                    <div key={enq._id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5d7a7f]">
                          <StatusText status={enq.status} />
                          <span>·</span>
                          <span className="font-semibold text-[#183135]">{enq.name}</span>
                          <span>·</span>
                          <span>{enq.email}</span>
                          <span>·</span>
                          <span className="tabular-nums">{formatDateTime(enq.createdAt)}</span>
                        </div>
                        <div className="font-display font-bold text-sm text-[#094B53]">{enq.subject}</div>
                        <p className="text-sm text-[#436065] leading-relaxed">{enq.message}</p>
                        {enq.adminReply && (
                          <div className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-[#436065]">
                            <span className="font-semibold text-[#094B53]">Admin Reply: </span>
                            {enq.adminReply}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTarget(enq);
                            setReplySubject(`Re: ${enq.subject}`);
                            setReplyMessage('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#094B53] hover:bg-[#073b42] text-white text-xs font-medium cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Reply
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEnquiry(enq._id)}
                          aria-label="Delete enquiry"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* SUBSCRIBERS TAB */}
          {activeTab === 'subscribers' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-display text-base font-bold text-[#094B53]">
                  Newsletter Subscribers ({subscribers.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-100">
                {subscribers.length === 0 ? (
                  <div className="py-10 text-center text-sm text-[#5d7a7f]">No newsletter subscribers yet.</div>
                ) : (
                  subscribers.map((sub) => (
                    <div key={sub._id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-medium text-[#183135]">{sub.email}</div>
                        <div className="text-xs text-[#5d7a7f] tabular-nums">
                          Subscribed {formatDateTime(sub.createdAt)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubscriber(sub._id)}
                        aria-label="Remove subscriber"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* EMAIL & NODEMAILER TAB */}
          {activeTab === 'email' && mailSettings && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* SMTP Form */}
                <form
                  onSubmit={handleSaveMailSettings}
                  className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
                >
                  <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#094B53]">
                        Nodemailer SMTP Configuration
                      </h2>
                      <p className="text-xs text-[#5d7a7f] mt-1">
                        Connected owner address: <span className="font-mono">{mailSettings.notificationEmail}</span>
                      </p>
                    </div>
                    <StatusText status={mailSettings.configured ? 'Confirmed' : 'Not Configured'} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#094B53] mb-1">SMTP Host</label>
                      <input
                        type="text"
                        value={mailSettings.smtpHost}
                        onChange={(e) => setMailSettings({ ...mailSettings, smtpHost: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-[#094B53]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#094B53] mb-1">SMTP Port</label>
                      <input
                        type="number"
                        value={mailSettings.smtpPort}
                        onChange={(e) =>
                          setMailSettings({ ...mailSettings, smtpPort: Number(e.target.value) || 465 })
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-[#094B53]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#094B53] mb-1">Gmail / SMTP Username</label>
                      <input
                        type="email"
                        value={mailSettings.smtpUser}
                        onChange={(e) => setMailSettings({ ...mailSettings, smtpUser: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-[#094B53]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#094B53] mb-1">
                        Gmail App Password {mailSettings.hasSmtpPass ? '(Saved)' : '(Required for live send)'}
                      </label>
                      <input
                        type="password"
                        value={smtpPassInput}
                        onChange={(e) => setSmtpPassInput(e.target.value)}
                        placeholder={mailSettings.hasSmtpPass ? '••••••••••••••••' : '16-char Gmail App Password'}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-[#094B53]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#094B53] mb-1">Sender Display Name</label>
                      <input
                        type="text"
                        value={mailSettings.fromName}
                        onChange={(e) => setMailSettings({ ...mailSettings, fromName: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-[#094B53]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#094B53] mb-1">
                        Admin Notification Email
                      </label>
                      <input
                        type="email"
                        value={mailSettings.notificationEmail}
                        onChange={(e) => setMailSettings({ ...mailSettings, notificationEmail: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-[#094B53]"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-slate-100 text-sm text-[#436065]">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mailSettings.smtpSecure}
                        onChange={(e) => setMailSettings({ ...mailSettings, smtpSecure: e.target.checked })}
                        className="accent-[#094B53]"
                      />
                      <span>Use SSL/TLS (Port 465)</span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mailSettings.autoNotifyBookings}
                        onChange={(e) => setMailSettings({ ...mailSettings, autoNotifyBookings: e.target.checked })}
                        className="accent-[#094B53]"
                      />
                      <span>Send admin notification email on every new tour booking</span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mailSettings.autoNotifyEnquiries}
                        onChange={(e) => setMailSettings({ ...mailSettings, autoNotifyEnquiries: e.target.checked })}
                        className="accent-[#094B53]"
                      />
                      <span>Send admin notification email on every contact enquiry</span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mailSettings.autoReplyCustomers}
                        onChange={(e) => setMailSettings({ ...mailSettings, autoReplyCustomers: e.target.checked })}
                        className="accent-[#094B53]"
                      />
                      <span>Send automatic confirmation email to customers</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={mailBusy}
                      className="px-4 py-2 rounded-lg bg-[#094B53] hover:bg-[#073b42] text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Save Settings
                    </button>
                    <button
                      type="button"
                      disabled={mailBusy}
                      onClick={handleVerifySmtp}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-[#094B53] hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Verify SMTP
                    </button>
                  </div>
                </form>

                {/* Test Email & Setup Guide */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <h3 className="font-display text-base font-bold text-[#094B53]">Send Live Test Email</h3>
                    <p className="text-xs text-[#526c71]">
                      Test Nodemailer delivery directly to your Gmail inbox.
                    </p>
                    <div>
                      <label className="block text-xs font-semibold text-[#094B53] mb-1">Recipient Email</label>
                      <input
                        type="email"
                        value={testRecipient}
                        onChange={(e) => setTestRecipient(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-[#094B53]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={mailBusy}
                      onClick={handleSendTestEmail}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#84C400] hover:bg-[#73ac00] text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      Send Test Email
                    </button>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5 text-xs text-[#526c71] leading-relaxed">
                    <div className="font-display text-sm font-bold text-[#094B53]">
                      Gmail App Password Setup
                    </div>
                    <p>1. Open your Google Account (<span className="font-mono">gbtournature@gmail.com</span>) → Security.</p>
                    <p>2. Ensure 2-Step Verification is enabled.</p>
                    <p>3. Create an App Password under Security → App passwords.</p>
                    <p>4. Paste the 16-character App Password above (or set <span className="font-mono">SMTP_PASS</span> in environment secrets) and click Save Settings.</p>
                  </div>
                </div>
              </div>

              {/* Email Delivery Logs */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h3 className="font-display text-base font-bold text-[#094B53]">
                    Nodemailer Delivery Logs ({emailLogs.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-[#5d7a7f]">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Timestamp</th>
                        <th className="py-3 px-4 font-semibold">Recipient</th>
                        <th className="py-3 px-4 font-semibold">Subject</th>
                        <th className="py-3 px-4 font-semibold">Type</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold">Detail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {emailLogs.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-sm text-[#5d7a7f]">
                            No emails logged yet. Submit a booking, enquiry, or test email.
                          </td>
                        </tr>
                      ) : (
                        emailLogs.map((log) => (
                          <tr key={log._id}>
                            <td className="py-3 px-4 text-xs text-[#526c71] tabular-nums whitespace-nowrap">
                              {formatDateTime(log.createdAt)}
                            </td>
                            <td className="py-3 px-4 text-xs font-medium text-[#183135]">{log.to}</td>
                            <td className="py-3 px-4 text-xs text-[#436065]">{log.subject}</td>
                            <td className="py-3 px-4 text-xs text-[#5d7a7f] capitalize">{log.category}</td>
                            <td className="py-3 px-4">
                              <StatusText status={log.status} />
                            </td>
                            <td className="py-3 px-4 text-xs text-[#5d7a7f] font-mono max-w-xs truncate">
                              {log.messageId || log.error || '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ACCOUNT SECURITY TAB */}
          {activeTab === 'account' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-slate-200 rounded-xl p-6 max-w-xl space-y-5"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-[#094B53]">Admin Account &amp; Password</h2>
                <p className="text-xs text-[#5d7a7f] mt-1">
                  Signed in as <span className="font-mono">{adminUser?.email}</span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#094B53] mb-1">Display Name</label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-[#094B53]"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-4">
                <div className="text-xs font-semibold text-[#094B53]">Change Password (optional)</div>
                <div>
                  <label className="block text-xs font-medium text-[#526c71] mb-1">Current Password</label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-[#094B53]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526c71] mb-1">New Password (min 6 chars)</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-[#094B53]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={profileSaving}
                className="px-5 py-2.5 rounded-lg bg-[#094B53] hover:bg-[#073b42] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {profileSaving ? 'Saving...' : 'Update Account'}
              </button>
            </form>
          )}
        </main>
      </div>

      {/* TOUR CREATE / EDIT MODAL */}
      {tourModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveTour}
            className="w-full max-w-xl bg-white rounded-xl border border-slate-200 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-bold text-[#094B53]">
                {editingTour ? 'Edit Tour Package' : 'Create New Tour'}
              </h3>
              <button
                type="button"
                onClick={() => setTourModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#094B53] mb-1">Title *</label>
                <input
                  required
                  value={tourForm.title}
                  onChange={(e) => setTourForm({ ...tourForm, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#094B53] mb-1">Location *</label>
                <input
                  required
                  value={tourForm.location}
                  onChange={(e) => setTourForm({ ...tourForm, location: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#094B53] mb-1">Price / Day ($)</label>
                <input
                  type="number"
                  min={1}
                  value={tourForm.pricePerDay}
                  onChange={(e) => setTourForm({ ...tourForm, pricePerDay: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#094B53] mb-1">Activity Type</label>
                <input
                  value={tourForm.activityType}
                  onChange={(e) => setTourForm({ ...tourForm, activityType: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#094B53] mb-1">Days</label>
                <input
                  type="number"
                  min={1}
                  value={tourForm.durationDays}
                  onChange={(e) => setTourForm({ ...tourForm, durationDays: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#094B53] mb-1">Nights</label>
                <input
                  type="number"
                  min={1}
                  value={tourForm.durationNights}
                  onChange={(e) => setTourForm({ ...tourForm, durationNights: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#094B53] mb-1">Image URL</label>
              <input
                value={tourForm.image}
                onChange={(e) => setTourForm({ ...tourForm, image: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#094B53] mb-1">Short Description</label>
              <textarea
                rows={3}
                value={tourForm.shortDesc}
                onChange={(e) => setTourForm({ ...tourForm, shortDesc: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-[#436065] cursor-pointer">
              <input
                type="checkbox"
                checked={tourForm.featured}
                onChange={(e) => setTourForm({ ...tourForm, featured: e.target.checked })}
                className="accent-[#094B53]"
              />
              Featured on Homepage
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTourModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#094B53] hover:bg-[#073b42] text-white text-sm font-semibold cursor-pointer"
              >
                Save Tour
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DESTINATION CREATE / EDIT MODAL */}
      {destModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDest}
            className="w-full max-w-lg bg-white rounded-xl border border-slate-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-bold text-[#094B53]">
                {editingDest ? 'Edit Destination' : 'Add Destination'}
              </h3>
              <button
                type="button"
                onClick={() => setDestModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#094B53] mb-1">Name *</label>
                <input
                  required
                  value={destForm.name}
                  onChange={(e) => setDestForm({ ...destForm, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#094B53] mb-1">Country *</label>
                <input
                  required
                  value={destForm.country}
                  onChange={(e) => setDestForm({ ...destForm, country: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#094B53] mb-1">Continent</label>
                <select
                  value={destForm.continent}
                  onChange={(e) => setDestForm({ ...destForm, continent: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  {['Asia', 'Europe', 'Africa', 'Australia', 'UAE'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#094B53] mb-1">Listings</label>
                <input
                  type="number"
                  min={1}
                  value={destForm.listingCount}
                  onChange={(e) => setDestForm({ ...destForm, listingCount: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#094B53] mb-1">Summary Tags</label>
              <input
                value={destForm.summary}
                onChange={(e) => setDestForm({ ...destForm, summary: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#094B53] mb-1">Image URL</label>
              <input
                value={destForm.image}
                onChange={(e) => setDestForm({ ...destForm, image: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDestModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#094B53] hover:bg-[#073b42] text-white text-sm font-semibold cursor-pointer"
              >
                Save Destination
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ENQUIRY NODEMAILER REPLY MODAL */}
      {replyTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSendReply}
            className="w-full max-w-lg bg-white rounded-xl border border-slate-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#094B53]">Reply via Nodemailer</h3>
                <p className="text-xs text-[#5d7a7f]">To: {replyTarget.name} ({replyTarget.email})</p>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#094B53] mb-1">Subject</label>
              <input
                required
                value={replySubject}
                onChange={(e) => setReplySubject(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#094B53] mb-1">Message *</label>
              <textarea
                required
                rows={5}
                value={replyMessage}
                onChange={(e) => setReplyMessage(e.target.value)}
                placeholder="Write your email response..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={replySending}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#094B53] hover:bg-[#073b42] text-white text-sm font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {replySending ? 'Sending...' : 'Send Email Reply'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
