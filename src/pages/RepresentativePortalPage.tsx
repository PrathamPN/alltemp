import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  ExternalLink,
  ImagePlus,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchEvents,
  fetchRepresentativeProfile,
  fetchTemples,
  readFileAsDataUrl,
  registerTempleRepresentative,
  repCreateEvent,
  repDeleteEvent,
  repUpdateEvent,
} from '../lib/api';
import {
  EVENT_CATEGORIES,
  EventRecord,
  EventStatus,
  REPRESENTATIVE_DESIGNATIONS,
  TempleRecord,
  TempleRepresentativeRecord,
} from '../types/directory';

function statusInfo(status: EventStatus) {
  switch (status) {
    case 'ongoing':
      return { label: 'Ongoing Now', textClass: 'text-[#1F6B48]' };
    case 'upcoming':
      return { label: 'Yet to Happen', textClass: 'text-[#8A4B16]' };
    default:
      return { label: 'Recently Happened', textClass: 'text-[#6B625B]' };
  }
}

const EMPTY_EVENT_DRAFT = {
  title: '',
  category: EVENT_CATEGORIES[0] as string,
  startDate: new Date().toISOString().slice(0, 10),
  endDate: new Date().toISOString().slice(0, 10),
  startTime: '06:00',
  endTime: '21:00',
  location: '',
  description: '',
  dateVariabilityNote:
    'Published directly by the temple representative. Please confirm any last-minute Panchanga timing updates with the temple office.',
};

export function RepresentativePortalPage() {
  const [searchParams] = useSearchParams();
  const initialTempleParam = searchParams.get('templeId');

  const {
    firebaseUser,
    profile,
    loading: authLoading,
    error: authError,
    signInWithGoogle,
    logout,
    getIdToken,
  } = useAuth();

  const [temples, setTemples] = useState<TempleRecord[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [assignments, setAssignments] = useState<TempleRepresentativeRecord[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [selectedTempleId, setSelectedTempleId] = useState<number | null>(
    initialTempleParam && /^\d+$/.test(initialTempleParam) ? Number(initialTempleParam) : null
  );

  const [loadingData, setLoadingData] = useState(true);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Representative registration state
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [regTempleId, setRegTempleId] = useState<string>(initialTempleParam || '');
  const [regFullName, setRegFullName] = useState('');
  const [regDesignation, setRegDesignation] = useState<string>(REPRESENTATIVE_DESIGNATIONS[0]);
  const [regPhone, setRegPhone] = useState('');
  const [regNote, setRegNote] = useState('');
  const [regSaving, setRegSaving] = useState(false);

  // Event publishing & editing state
  const [eventFilter, setEventFilter] = useState<'all' | EventStatus>('all');
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [eventDraft, setEventDraft] = useState(EMPTY_EVENT_DRAFT);
  const [posterDataUrl, setPosterDataUrl] = useState<string | null>(null);
  const [eventSaving, setEventSaving] = useState(false);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 5500);
  };

  const loadPortalData = useCallback(async () => {
    if (!firebaseUser) {
      setLoadingData(false);
      return;
    }
    setLoadingData(true);
    try {
      const token = await getIdToken();
      const [allTemples, allEvents, repData] = await Promise.all([
        fetchTemples({ sort: 'name' }),
        fetchEvents(),
        token ? fetchRepresentativeProfile(token) : Promise.resolve(null),
      ]);
      setTemples(allTemples);
      setEvents(allEvents);

      if (repData) {
        setAssignments(repData.assignments);
        setIsAdmin(repData.isAdmin);
        setRegFullName((prev) => prev || repData.user?.displayName || firebaseUser.displayName || '');

        const activeAssignments = repData.assignments.filter((a) => a.status === 'active');
        setSelectedTempleId((current) => {
          if (current) {
            const allowed =
              repData.isAdmin || activeAssignments.some((a) => a.templeId === current);
            if (allowed) return current;
          }
          if (activeAssignments.length > 0) return activeAssignments[0].templeId;
          if (repData.isAdmin && allTemples.length > 0) return allTemples[0].id;
          return null;
        });

        if (!repData.isAdmin && activeAssignments.length === 0) {
          setShowRegisterForm(true);
        }
      }
    } catch (err: any) {
      showToast('err', err.message || 'Unable to load representative portal.');
    } finally {
      setLoadingData(false);
    }
  }, [firebaseUser, getIdToken]);

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  const activeAssignments = useMemo(
    () => assignments.filter((a) => a.status === 'active'),
    [assignments]
  );

  const manageableTemples = useMemo(() => {
    if (isAdmin) return temples;
    const allowedIds = new Set(activeAssignments.map((a) => a.templeId));
    return temples.filter((t) => allowedIds.has(t.id));
  }, [isAdmin, temples, activeAssignments]);

  const selectedTemple = useMemo(() => {
    if (!selectedTempleId) return null;
    return temples.find((t) => t.id === selectedTempleId) ?? null;
  }, [temples, selectedTempleId]);

  const currentAssignment = useMemo(() => {
    if (!selectedTempleId) return null;
    return assignments.find((a) => a.templeId === selectedTempleId) ?? null;
  }, [assignments, selectedTempleId]);

  const templeEvents = useMemo(() => {
    if (!selectedTempleId) return [];
    return events
      .filter((ev) => ev.templeId === selectedTempleId)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [events, selectedTempleId]);

  const filteredTempleEvents = useMemo(() => {
    if (eventFilter === 'all') return templeEvents;
    return templeEvents.filter((ev) => ev.status === eventFilter);
  }, [templeEvents, eventFilter]);

  const counts = useMemo(() => {
    return {
      total: templeEvents.length,
      ongoing: templeEvents.filter((e) => e.status === 'ongoing').length,
      upcoming: templeEvents.filter((e) => e.status === 'upcoming').length,
      past: templeEvents.filter((e) => e.status === 'past').length,
    };
  }, [templeEvents]);

  const canModifyEvent = (ev: EventRecord) => {
    if (isAdmin) return true;
    if (!currentAssignment || currentAssignment.status !== 'active') return false;
    return Boolean(
      currentAssignment.verifiedByAdmin ||
        (firebaseUser?.uid && ev.createdByUid === firebaseUser.uid)
    );
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regTempleId) {
      showToast('err', 'Please select your temple or Daivasthana.');
      return;
    }
    setRegSaving(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Please sign in first.');
      const created = await registerTempleRepresentative(token, {
        templeId: Number(regTempleId),
        fullName: regFullName.trim(),
        designation: regDesignation,
        contactPhone: regPhone.trim() || null,
        verificationNote: regNote.trim() || null,
      });
      setSelectedTempleId(created.templeId);
      setShowRegisterForm(false);
      setRegNote('');
      showToast(
        'ok',
        `Registered as representative for ${created.templeName || 'your temple'}. You can now publish and update events.`
      );
      await loadPortalData();
    } catch (err: any) {
      showToast('err', err.message || 'Could not register representative profile.');
    } finally {
      setRegSaving(false);
    }
  };

  const openCreateEvent = () => {
    if (!selectedTemple) return;
    setEditingEventId(null);
    setPosterDataUrl(null);
    setEventDraft({
      ...EMPTY_EVENT_DRAFT,
      location: `${selectedTemple.name}, ${selectedTemple.villageTown || selectedTemple.taluk}`,
    });
    setShowEventForm(true);
  };

  const openEditEvent = (ev: EventRecord) => {
    setEditingEventId(ev.id);
    setPosterDataUrl(null);
    setEventDraft({
      title: ev.title,
      category: ev.category,
      startDate: ev.startDate,
      endDate: ev.endDate,
      startTime: ev.startTime || '',
      endTime: ev.endTime || '',
      location: ev.location,
      description: ev.description || '',
      dateVariabilityNote:
        ev.dateVariabilityNote ||
        'Published directly by the temple representative. Please confirm any last-minute timing updates with the temple office.',
    });
    setShowEventForm(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemple) return;
    if (eventDraft.endDate < eventDraft.startDate) {
      showToast('err', 'End date cannot be earlier than start date.');
      return;
    }
    setEventSaving(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Authentication required.');

      const payload = {
        templeId: selectedTemple.id,
        title: eventDraft.title.trim(),
        category: eventDraft.category,
        startDate: eventDraft.startDate,
        endDate: eventDraft.endDate,
        startTime: eventDraft.startTime.trim() || null,
        endTime: eventDraft.endTime.trim() || null,
        location: eventDraft.location.trim() || `${selectedTemple.name}, ${selectedTemple.taluk}`,
        description: eventDraft.description.trim() || null,
        dateVariabilityNote: eventDraft.dateVariabilityNote.trim() || null,
        ...(posterDataUrl ? { posterDataUrl } : {}),
      };

      if (editingEventId) {
        await repUpdateEvent(token, editingEventId, payload);
        showToast(
          'ok',
          'Event updated. Changes are now live on the Temple Details page, Events Calendar, and Homepage.'
        );
      } else {
        await repCreateEvent(token, payload);
        showToast(
          'ok',
          'Event published! It is now visible on the Temple Details page, Events Calendar, and Homepage.'
        );
      }
      setShowEventForm(false);
      setEditingEventId(null);
      setPosterDataUrl(null);
      await loadPortalData();
    } catch (err: any) {
      showToast('err', err.message || 'Unable to save temple event.');
    } finally {
      setEventSaving(false);
    }
  };

  const handleDeleteEvent = async (ev: EventRecord) => {
    try {
      const token = await getIdToken();
      if (!token) return;
      await repDeleteEvent(token, ev.id);
      showToast('ok', `Removed "${ev.title}" from the live calendar and temple schedule.`);
      await loadPortalData();
    } catch (err: any) {
      showToast('err', err.message || 'Unable to delete event.');
    }
  };

  // Auth Gate
  if (authLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-sm text-[#5C514A]">
        Checking Temple Representative session...
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white border border-[#E2D9CB] rounded-md p-8 sm:p-10">
          <div className="flex items-center gap-2 text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
            <Building2 className="w-4 h-4" />
            <span>Official Temple Office &amp; Committee Access</span>
          </div>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#1E1815]">
            Temple Representative Portal
          </h1>
          <p className="mt-3 text-sm text-[#5C514A] leading-relaxed">
            Authorized trustees, priests (Archakas), temple committee secretaries, and Daivasthana
            representatives can sign in here to publish upcoming Jathres, Brahmakalashotsavas,
            Bhoota Kolas, special poojas, or record recently completed events. Every published
            entry reflects immediately across the Temple Details page, Events Calendar, and
            Homepage.
          </p>

          <div className="mt-6 p-4 bg-[#FAF7F2] border border-[#E2D9CB] rounded-md space-y-2 text-xs text-[#5C514A]">
            <p className="font-semibold text-[#1E1815]">How it works:</p>
            <p>1. Sign in with your Google account to verify your identity.</p>
            <p>2. Select your temple or Daivasthana and enter your official role/designation.</p>
            <p>
              3. Publish upcoming festivals, ongoing celebrations, or past event records — they
              appear immediately across the entire directory.
            </p>
          </div>

          {authError && (
            <p className="mt-4 p-3 bg-[#7C1D26]/6 border border-[#7C1D26]/30 rounded text-xs text-[#7C1D26]">
              {authError}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={signInWithGoogle}
              className="px-6 py-3 text-sm font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md transition-colors cursor-pointer"
            >
              Sign in with Google to Open Portal
            </button>
            <Link
              to="/calendar"
              className="px-4 py-3 text-sm font-medium text-[#1E1815] bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded-md"
            >
              Back to Events Calendar
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-7 border-b border-[#E2D9CB]">
        <div>
          <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
            Temple Office &amp; Committee Event Publishing
          </p>
          <h1 className="mt-1.5 font-serif text-4xl sm:text-5xl font-semibold text-[#1E1815]">
            Temple Representative Portal
          </h1>
          <p className="mt-2 text-sm text-[#5C514A] max-w-2xl">
            Signed in as <strong className="text-[#1E1815]">{profile?.email || firebaseUser.email}</strong>
            {isAdmin ? ' · Directory Administrator (Access to all temples)' : ''}. Events
            published here update the live Events Calendar, Temple Details page, and Homepage
            immediately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowRegisterForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1E1815] bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded-md cursor-pointer"
          >
            <UserCheck className="w-3.5 h-3.5 text-[#9A6B2F]" />
            <span>{showRegisterForm ? 'Hide Registration' : 'Register Temple Access'}</span>
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#5C514A] bg-white border border-[#D8CCBA] hover:text-[#7C1D26] rounded-md cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {toast && (
        <div
          className={`mt-5 p-4 rounded-md border text-sm flex items-center justify-between gap-4 ${
            toast.kind === 'ok'
              ? 'bg-[#1F6B48]/8 border-[#1F6B48]/30 text-[#1F6B48]'
              : 'bg-[#7C1D26]/8 border-[#7C1D26]/30 text-[#7C1D26]'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Layout */}
      <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Sidebar: Managed Temples & Representative Registration */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Managed Temples Card */}
          <div className="bg-white border border-[#E2D9CB] rounded-md p-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2D9CB]">
              <h2 className="font-serif text-xl font-semibold text-[#1E1815]">
                {isAdmin ? 'Select Temple to Manage' : 'Your Assigned Temples'}
              </h2>
              <span className="text-xs font-mono tabular-nums text-[#5C514A]">
                {manageableTemples.length}
              </span>
            </div>

            {loadingData ? (
              <div className="py-6 text-xs text-[#5C514A]">Loading your temple assignments...</div>
            ) : manageableTemples.length === 0 ? (
              <div className="py-5 text-xs text-[#5C514A] space-y-2">
                <p>You have not registered as a representative for a temple yet.</p>
                <p>
                  Complete the registration form below to select your temple and start posting
                  events.
                </p>
              </div>
            ) : isAdmin ? (
              <div className="mt-4 space-y-3">
                <label className="block text-xs font-medium text-[#5C514A]">
                  Active Temple (All Directory Sites)
                </label>
                <select
                  value={selectedTempleId ?? ''}
                  onChange={(e) => {
                    setSelectedTempleId(Number(e.target.value));
                    setShowEventForm(false);
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                >
                  {manageableTemples.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.taluk})
                    </option>
                  ))}
                </select>
                {activeAssignments.length > 0 && (
                  <div className="pt-3 border-t border-[#F2ECE2]">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9A6B2F] mb-2">
                      Your Registered Temple Roles
                    </p>
                    <div className="space-y-1.5">
                      {activeAssignments.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setSelectedTempleId(a.templeId)}
                          className={`w-full text-left px-3 py-2 rounded border text-xs cursor-pointer ${
                            selectedTempleId === a.templeId
                              ? 'bg-[#7C1D26]/8 border-[#7C1D26] text-[#1E1815]'
                              : 'bg-[#FAF7F2] border-[#E2D9CB] text-[#5C514A]'
                          }`}
                        >
                          <p className="font-semibold text-[#1E1815]">{a.templeName}</p>
                          <p className="text-[11px]">{a.designation}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                {activeAssignments.map((a) => {
                  const active = selectedTempleId === a.templeId;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setSelectedTempleId(a.templeId);
                        setShowEventForm(false);
                      }}
                      className={`w-full text-left p-3 rounded-md border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#7C1D26]/8 border-[#7C1D26]'
                          : 'bg-[#FAF7F2] border-[#E2D9CB] hover:border-[#9A6B2F]'
                      }`}
                    >
                      <p className="font-serif text-lg font-semibold text-[#1E1815] leading-snug">
                        {a.templeName}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5C514A]">
                        {a.designation} · {a.templeTaluk}
                      </p>
                      <p className="mt-1 text-[11px] font-semibold">
                        {a.verifiedByAdmin ? (
                          <span className="text-[#1F6B48] inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" /> Admin Verified Representative
                          </span>
                        ) : (
                          <span className="text-[#8A4B16]">Active Temple Representative</span>
                        )}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Registration Form Card */}
          {showRegisterForm && (
            <form
              onSubmit={handleRegisterSubmit}
              className="bg-white border border-[#E2D9CB] rounded-md p-5 space-y-4"
            >
              <div className="pb-3 border-b border-[#E2D9CB]">
                <h2 className="font-serif text-xl font-semibold text-[#1E1815]">
                  Register as Temple Representative
                </h2>
                <p className="mt-1 text-xs text-[#5C514A]">
                  Link your account to the temple or Daivasthana whose events you manage.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C514A] mb-1">
                  Temple / Daivasthana *
                </label>
                <select
                  value={regTempleId}
                  onChange={(e) => setRegTempleId(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                >
                  <option value="">Select temple...</option>
                  {temples.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.name} ({t.taluk})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C514A] mb-1">
                  Representative Full Name *
                </label>
                <input
                  type="text"
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  placeholder="e.g., Ramesh Bhat / Trustees Office"
                  required
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C514A] mb-1">
                  Role / Designation *
                </label>
                <select
                  value={regDesignation}
                  onChange={(e) => setRegDesignation(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                >
                  {REPRESENTATIVE_DESIGNATIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C514A] mb-1">
                  Temple Office / Contact Phone (Optional)
                </label>
                <input
                  type="text"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="e.g., +91 824-XXXXXXX"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C514A] mb-1">
                  Verification Note for Directory Admins (Optional)
                </label>
                <textarea
                  rows={2}
                  value={regNote}
                  onChange={(e) => setRegNote(e.target.value)}
                  placeholder="Committee name or temple office reference for verification badge..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                />
              </div>

              <button
                type="submit"
                disabled={regSaving}
                className="w-full py-2.5 text-sm font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] disabled:opacity-60 rounded-md cursor-pointer"
              >
                {regSaving ? 'Registering...' : 'Activate Temple Representative Access'}
              </button>
            </form>
          )}
        </aside>

        {/* Main Workspace: Publish & Manage Temple Events */}
        <section className="lg:col-span-8 space-y-6">
          {!selectedTemple ? (
            <div className="bg-white border border-[#E2D9CB] rounded-md p-10 text-center">
              <Building2 className="w-10 h-10 text-[#9A6B2F] mx-auto" />
              <h2 className="mt-3 font-serif text-2xl font-semibold text-[#1E1815]">
                Select or Register Your Temple to Begin
              </h2>
              <p className="mt-2 text-sm text-[#5C514A] max-w-md mx-auto">
                Once your temple is selected on the left, you can publish upcoming festivals,
                ongoing sevas, or record recently completed events — and they will appear live across
                the directory.
              </p>
            </div>
          ) : (
            <>
              {/* Active Temple Summary Bar */}
              <div className="bg-white border border-[#E2D9CB] rounded-md p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#5C514A]">
                      <span className="font-semibold text-[#7C1D26]">
                        {selectedTemple.categoryName}
                      </span>{' '}
                      · {selectedTemple.villageTown ? `${selectedTemple.villageTown}, ` : ''}
                      {selectedTemple.taluk} Taluk
                    </p>
                    <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1E1815]">
                      {selectedTemple.name}
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
                      <Link
                        to={`/temples/${selectedTemple.slug}`}
                        className="text-[#7C1D26] font-medium hover:underline inline-flex items-center gap-1"
                      >
                        <span>View Live Temple Details</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                      <Link
                        to={`/calendar?templeId=${selectedTemple.id}`}
                        className="text-[#9A6B2F] font-medium hover:underline inline-flex items-center gap-1"
                      >
                        <span>View on Events Calendar</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={openCreateEvent}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Festival / Event</span>
                  </button>
                </div>

                {/* Live Counts */}
                <div className="mt-5 pt-4 border-t border-[#F2ECE2] grid grid-cols-3 gap-4 text-center sm:text-left">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#1F6B48] font-semibold">
                      Ongoing Now
                    </p>
                    <p className="mt-0.5 font-mono text-2xl font-semibold text-[#1E1815] tabular-nums">
                      {counts.ongoing}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#8A4B16] font-semibold">
                      Yet to Happen
                    </p>
                    <p className="mt-0.5 font-mono text-2xl font-semibold text-[#1E1815] tabular-nums">
                      {counts.upcoming}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#6B625B] font-semibold">
                      Recently Happened
                    </p>
                    <p className="mt-0.5 font-mono text-2xl font-semibold text-[#1E1815] tabular-nums">
                      {counts.past}
                    </p>
                  </div>
                </div>
              </div>

              {/* Publish / Edit Event Form */}
              {showEventForm && (
                <form
                  onSubmit={handleSaveEvent}
                  className="bg-white border border-[#9A6B2F]/60 rounded-md p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E2D9CB]">
                    <div>
                      <h3 className="font-serif text-2xl font-semibold text-[#1E1815]">
                        {editingEventId ? 'Edit Temple Event' : 'Publish Temple Event (Upcoming, Ongoing, or Past)'}
                      </h3>
                      <p className="mt-1 text-xs text-[#5C514A]">
                        Status (Ongoing, Yet to Happen, or Recently Happened) is calculated
                        automatically from the dates and timings you enter and reflects immediately
                        on the calendar and temple page.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowEventForm(false);
                        setEditingEventId(null);
                      }}
                      className="p-1.5 rounded hover:bg-[#F2ECE2] text-[#5C514A] cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#5C514A] mb-1">
                        Event / Festival Name *
                      </label>
                      <input
                        type="text"
                        value={eventDraft.title}
                        onChange={(e) => setEventDraft({ ...eventDraft, title: e.target.value })}
                        placeholder="e.g., Annual Brahmakalashotsava, Karthika Deepotsava, or Daiva Nema"
                        required
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#5C514A] mb-1">
                        Event Category *
                      </label>
                      <select
                        value={eventDraft.category}
                        onChange={(e) =>
                          setEventDraft({ ...eventDraft, category: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                      >
                        {EVENT_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#5C514A] mb-1">
                        Venue / Location *
                      </label>
                      <input
                        type="text"
                        value={eventDraft.location}
                        onChange={(e) =>
                          setEventDraft({ ...eventDraft, location: e.target.value })
                        }
                        required
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#5C514A] mb-1">
                        Start Date * (Past or Future)
                      </label>
                      <input
                        type="date"
                        value={eventDraft.startDate}
                        onChange={(e) => {
                          const nextStart = e.target.value;
                          setEventDraft((prev) => ({
                            ...prev,
                            startDate: nextStart,
                            endDate: prev.endDate < nextStart ? nextStart : prev.endDate,
                          }));
                        }}
                        required
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#5C514A] mb-1">
                        End Date *
                      </label>
                      <input
                        type="date"
                        value={eventDraft.endDate}
                        onChange={(e) =>
                          setEventDraft({ ...eventDraft, endDate: e.target.value })
                        }
                        required
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#5C514A] mb-1">
                        Start Time (Optional)
                      </label>
                      <input
                        type="time"
                        value={eventDraft.startTime}
                        onChange={(e) =>
                          setEventDraft({ ...eventDraft, startTime: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#5C514A] mb-1">
                        End Time (Optional)
                      </label>
                      <input
                        type="time"
                        value={eventDraft.endTime}
                        onChange={(e) =>
                          setEventDraft({ ...eventDraft, endTime: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#5C514A] mb-1">
                        Event Details, Pooja Timings &amp; Announcements
                      </label>
                      <textarea
                        rows={4}
                        value={eventDraft.description}
                        onChange={(e) =>
                          setEventDraft({ ...eventDraft, description: e.target.value })
                        }
                        placeholder="Describe ritual schedules, Annadana timings, Rathotsava, or highlights of what happened / what will happen..."
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#5C514A] mb-1">
                        Festival Poster or Photograph (Optional · Max 4 MB)
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1E1815] bg-[#FAF7F2] border border-[#D8CCBA] hover:border-[#9A6B2F] rounded-md cursor-pointer">
                          <ImagePlus className="w-4 h-4 text-[#9A6B2F]" />
                          <span>{posterDataUrl ? 'Change Poster Image' : 'Upload Poster / Photo'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              try {
                                const url = await readFileAsDataUrl(file);
                                setPosterDataUrl(url);
                              } catch (err: any) {
                                showToast('err', err.message || 'Invalid image file.');
                              }
                            }}
                          />
                        </label>
                        {posterDataUrl && (
                          <span className="text-xs text-[#1F6B48] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Poster ready to publish
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E2D9CB] flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setShowEventForm(false);
                        setEditingEventId(null);
                      }}
                      className="px-4 py-2 text-xs font-medium text-[#5C514A] hover:text-[#1E1815] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={eventSaving}
                      className="px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] disabled:opacity-60 rounded-md cursor-pointer"
                    >
                      {eventSaving
                        ? 'Publishing...'
                        : editingEventId
                          ? 'Save Event Changes'
                          : 'Publish Live Event'}
                    </button>
                  </div>
                </form>
              )}

              {/* Events List for Selected Temple */}
              <div className="bg-white border border-[#E2D9CB] rounded-md overflow-hidden">
                <div className="px-5 py-4 bg-[#F2ECE2]/60 border-b border-[#E2D9CB] flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-serif text-xl font-semibold text-[#1E1815]">
                    Published Events for {selectedTemple.name}
                  </h3>
                  <div className="inline-flex items-center p-0.5 bg-[#E9DEC9]/70 rounded-md text-xs">
                    {(
                      [
                        { id: 'all', label: `All (${counts.total})` },
                        { id: 'ongoing', label: `Ongoing (${counts.ongoing})` },
                        { id: 'upcoming', label: `Upcoming (${counts.upcoming})` },
                        { id: 'past', label: `Past (${counts.past})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setEventFilter(tab.id)}
                        className={`px-2.5 py-1.5 rounded font-medium transition-colors cursor-pointer ${
                          eventFilter === tab.id
                            ? 'bg-white text-[#1E1815] shadow-xs'
                            : 'text-[#5C514A] hover:text-[#1E1815]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredTempleEvents.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#5C514A]">
                    No events recorded in this section yet. Click{' '}
                    <strong className="text-[#1E1815]">Add Festival / Event</strong> above to post
                    upcoming festivals or log recent temple events.
                  </div>
                ) : (
                  <div className="divide-y divide-[#F2ECE2]">
                    {filteredTempleEvents.map((ev) => {
                      const st = statusInfo(ev.status);
                      const editable = canModifyEvent(ev);
                      return (
                        <div
                          key={ev.id}
                          className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-[#FAF7F2]/60 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className={`font-semibold ${st.textClass}`}>{st.label}</span>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#7C1D26] font-medium">{ev.category}</span>
                              {ev.sourceName && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#5C514A]">{ev.sourceName}</span>
                                </>
                              )}
                            </div>

                            <h4 className="mt-1 font-serif text-xl font-semibold text-[#1E1815]">
                              {ev.title}
                            </h4>

                            <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-[#5C514A]">
                              <span className="inline-flex items-center gap-1">
                                <CalendarIcon className="w-3.5 h-3.5 text-[#9A6B2F]" />
                                {ev.startDate}
                                {ev.endDate !== ev.startDate ? ` to ${ev.endDate}` : ''}
                              </span>
                              {(ev.startTime || ev.endTime) && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5 text-[#9A6B2F]" />
                                  {ev.startTime || '—'} – {ev.endTime || '—'}
                                </span>
                              )}
                            </div>

                            {ev.description && (
                              <p className="mt-2 text-xs text-[#2C2521] leading-relaxed line-clamp-3">
                                {ev.description}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Link
                              to={`/calendar?event=${ev.id}`}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#1E1815] bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded"
                            >
                              View Live
                            </Link>
                            {editable && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditEvent(ev)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1E1815] bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEvent(ev)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#7C1D26] bg-white border border-[#D8CCBA] hover:border-[#7C1D26] rounded cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
