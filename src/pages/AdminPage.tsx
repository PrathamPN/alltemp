import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Compass,
  ImagePlus,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  adminCreateCategory,
  adminCreateEvent,
  adminCreateTemple,
  adminDeleteEvent,
  adminDeleteRepresentative,
  adminDeleteTemple,
  adminDiscoverOsm,
  adminFetchRepresentatives,
  adminFetchSubmissions,
  adminImportOsm,
  adminReviewSubmission,
  adminUpdateCategory,
  adminUpdateEvent,
  adminUpdateRepresentative,
  adminUpdateTemple,
  adminUploadTempleMedia,
  fetchCategories,
  fetchEvents,
  fetchTemples,
  readFileAsDataUrl,
} from '../lib/api';
import {
  CategoryRecord,
  DAKSHINA_KANNADA_TALUKS,
  EVENT_CATEGORIES,
  EventRecord,
  formatVerificationLabel,
  OsmCandidate,
  SubmissionRecord,
  TempleRecord,
  TempleRepresentativeRecord,
} from '../types/directory';
import { LeafletMapView } from '../components/LeafletMapView';

type AdminTab = 'temples' | 'events' | 'submissions' | 'representatives' | 'osm' | 'categories';

const EMPTY_TEMPLE_FORM = {
  name: '',
  categoryId: 1,
  mainDeity: '',
  address: '',
  villageTown: '',
  taluk: 'Mangaluru',
  latitude: 12.87,
  longitude: 74.85,
  contactInfo: '',
  historicalBackground: '',
  culturalSignificance: '',
  architecture: '',
  rituals: '',
  annualFestivals: '',
  timings: '',
  specialPoojas: '',
  imageUrl: '',
  verificationStatus: 'verified' as 'verified' | 'community_verified' | 'unverified',
  sourceName: '',
  sourceUrl: '',
  lastVerifiedAt: new Date().toISOString().slice(0, 10),
  isFeatured: false,
};

const EMPTY_EVENT_FORM = {
  templeId: '',
  title: '',
  category: EVENT_CATEGORIES[0] as string,
  startDate: new Date().toISOString().slice(0, 10),
  endDate: new Date().toISOString().slice(0, 10),
  startTime: '06:00',
  endTime: '21:00',
  description: '',
  location: '',
  taluk: 'Mangaluru',
  posterUrl: '',
  verificationStatus: 'verified' as 'verified' | 'community_verified' | 'unverified',
  sourceName: '',
  sourceUrl: '',
  lastVerifiedAt: new Date().toISOString().slice(0, 10),
  dateVariabilityNote:
    'Festival dates follow the coastal Karnataka Panchanga and vary annually. Confirm exact timings with the temple office.',
};

export function AdminPage() {
  const { firebaseUser, profile, loading: authLoading, error: authError, signInWithGoogle, logout, getIdToken } =
    useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('temples');
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [temples, setTemples] = useState<TempleRecord[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [representatives, setRepresentatives] = useState<TempleRepresentativeRecord[]>([]);
  const [submissionFilter, setSubmissionFilter] = useState<'pending' | 'all' | 'approved' | 'rejected'>('pending');

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Temple editor state
  const [editingTempleId, setEditingTempleId] = useState<number | null>(null);
  const [templeModalOpen, setTempleModalOpen] = useState(false);
  const [templeForm, setTempleForm] = useState(EMPTY_TEMPLE_FORM);

  // Photo upload modal state
  const [photoModalTemple, setPhotoModalTemple] = useState<TempleRecord | null>(null);
  const [photoMediaType, setPhotoMediaType] = useState<'temple' | 'festival' | 'historical'>('temple');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoAttribution, setPhotoAttribution] = useState('');
  const [photoSetPrimary, setPhotoSetPrimary] = useState(true);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);

  // Event editor state
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventForm, setEventForm] = useState(EMPTY_EVENT_FORM);

  // Category editor state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catColor, setCatColor] = useState('#7C1D26');
  const [editingCatId, setEditingCatId] = useState<number | null>(null);

  // OSM Overpass discovery state
  const [osmTaluk, setOsmTaluk] = useState<string>('Mangaluru');
  const [osmLoading, setOsmLoading] = useState(false);
  const [osmCandidates, setOsmCandidates] = useState<OsmCandidate[]>([]);
  const [osmSelected, setOsmSelected] = useState<Set<string>>(new Set());

  // Submission admin notes
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 5000);
  };

  const loadAllData = useCallback(async () => {
    try {
      const [cats, temps, evs] = await Promise.all([
        fetchCategories(),
        fetchTemples({ sort: 'recent' }),
        fetchEvents(),
      ]);
      setCategories(cats);
      setTemples(temps);
      setEvents(evs);

      if (profile?.role === 'admin') {
        const token = await getIdToken();
        if (token) {
          const [subs, reps] = await Promise.all([
            adminFetchSubmissions(token, submissionFilter),
            adminFetchRepresentatives(token),
          ]);
          setSubmissions(subs);
          setRepresentatives(reps);
        }
      }
    } catch (err: any) {
      showToast('err', err.message || 'Unable to load dashboard data.');
    }
  }, [profile?.role, getIdToken, submissionFilter]);

  useEffect(() => {
    if (profile?.role === 'admin') {
      loadAllData();
    }
  }, [profile?.role, loadAllData]);

  // Auth Gate
  if (authLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-sm text-[#5C514A]">
        Checking administrator session...
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white border border-[#E2D9CB] rounded-md p-8 text-center">
          <ShieldCheck className="w-10 h-10 text-[#7C1D26] mx-auto" />
          <h1 className="mt-4 font-serif text-3xl font-semibold text-[#1E1815]">
            Administrator Sign-In
          </h1>
          <p className="mt-2 text-sm text-[#5C514A] leading-relaxed">
            Sign in with an authorized Google account to manage temples, festival calendars,
            photographs, OpenStreetMap imports, and community review submissions.
          </p>
          {authError && (
            <p className="mt-4 p-3 bg-[#7C1D26]/6 border border-[#7C1D26]/30 rounded text-xs text-[#7C1D26]">
              {authError}
            </p>
          )}
          <button
            type="button"
            onClick={signInWithGoogle}
            className="mt-6 w-full px-5 py-3 text-sm font-medium text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md transition-colors cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  if (profile?.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white border border-[#E2D9CB] rounded-md p-8 text-center">
          <h1 className="font-serif text-3xl font-semibold text-[#1E1815]">
            Administrator Access Required
          </h1>
          <p className="mt-3 text-sm text-[#5C514A]">
            Signed in as <strong className="text-[#1E1815]">{profile?.email || firebaseUser.email}</strong>{' '}
            (role: {profile?.role || 'contributor'}). Only directory administrators can modify
            published entries.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              to="/contribute"
              className="px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#7C1D26] rounded-md"
            >
              Submit Community Contribution
            </Link>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 text-sm font-medium text-[#1E1815] border border-[#D8CCBA] rounded-md cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // HANDLERS
  // =========================================================================
  const openCreateTemple = () => {
    setEditingTempleId(null);
    setTempleForm({
      ...EMPTY_TEMPLE_FORM,
      categoryId: categories[0]?.id ?? 1,
    });
    setTempleModalOpen(true);
  };

  const openEditTemple = (t: TempleRecord) => {
    setEditingTempleId(t.id);
    setTempleForm({
      name: t.name,
      categoryId: t.categoryId,
      mainDeity: t.mainDeity || '',
      address: t.address || '',
      villageTown: t.villageTown || '',
      taluk: t.taluk,
      latitude: t.latitude,
      longitude: t.longitude,
      contactInfo: t.contactInfo || '',
      historicalBackground: t.historicalBackground || '',
      culturalSignificance: t.culturalSignificance || '',
      architecture: t.architecture || '',
      rituals: t.rituals || '',
      annualFestivals: t.annualFestivals || '',
      timings: t.timings || '',
      specialPoojas: t.specialPoojas || '',
      imageUrl: t.imageUrl || '',
      verificationStatus: t.verificationStatus,
      sourceName: t.sourceName || '',
      sourceUrl: t.sourceUrl || '',
      lastVerifiedAt: t.lastVerifiedAt || new Date().toISOString().slice(0, 10),
      isFeatured: t.isFeatured,
    });
    setTempleModalOpen(true);
  };

  const saveTemple = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getIdToken();
    if (!token) return;
    setBusy(true);
    try {
      if (editingTempleId) {
        await adminUpdateTemple(token, editingTempleId, templeForm);
        showToast('ok', 'Temple record updated.');
      } else {
        await adminCreateTemple(token, templeForm);
        showToast('ok', 'New temple added to directory.');
      }
      setTempleModalOpen(false);
      await loadAllData();
    } catch (err: any) {
      showToast('err', err.message || 'Could not save temple.');
    } finally {
      setBusy(false);
    }
  };

  const deleteTemple = async (t: TempleRecord) => {
    const token = await getIdToken();
    if (!token) return;
    setBusy(true);
    try {
      await adminDeleteTemple(token, t.id);
      showToast('ok', `Deleted "${t.name}".`);
      await loadAllData();
    } catch (err: any) {
      showToast('err', err.message || 'Could not delete temple.');
    } finally {
      setBusy(false);
    }
  };

  const uploadPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoModalTemple || !photoDataUrl) return;
    const token = await getIdToken();
    if (!token) return;
    setBusy(true);
    try {
      await adminUploadTempleMedia(token, photoModalTemple.id, {
        mediaType: photoMediaType,
        caption: photoCaption,
        attribution: photoAttribution,
        photoDataUrl,
        setAsPrimary: photoSetPrimary,
      });
      showToast('ok', 'Photograph uploaded and linked to gallery.');
      setPhotoModalTemple(null);
      setPhotoDataUrl(null);
      setPhotoCaption('');
      setPhotoAttribution('');
      await loadAllData();
    } catch (err: any) {
      showToast('err', err.message || 'Photograph upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const openCreateEvent = () => {
    setEditingEventId(null);
    setEventForm(EMPTY_EVENT_FORM);
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: EventRecord) => {
    setEditingEventId(ev.id);
    setEventForm({
      templeId: ev.templeId ? String(ev.templeId) : '',
      title: ev.title,
      category: ev.category,
      startDate: ev.startDate,
      endDate: ev.endDate,
      startTime: ev.startTime || '',
      endTime: ev.endTime || '',
      description: ev.description || '',
      location: ev.location,
      taluk: ev.taluk,
      posterUrl: ev.posterUrl || '',
      verificationStatus: ev.verificationStatus,
      sourceName: ev.sourceName || '',
      sourceUrl: ev.sourceUrl || '',
      lastVerifiedAt: ev.lastVerifiedAt || new Date().toISOString().slice(0, 10),
      dateVariabilityNote: ev.dateVariabilityNote || '',
    });
    setEventModalOpen(true);
  };

  const saveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getIdToken();
    if (!token) return;
    setBusy(true);
    try {
      const body = {
        ...eventForm,
        templeId: eventForm.templeId ? Number(eventForm.templeId) : null,
      };
      if (editingEventId) {
        await adminUpdateEvent(token, editingEventId, body);
        showToast('ok', 'Event updated.');
      } else {
        await adminCreateEvent(token, body);
        showToast('ok', 'Event published to calendar.');
      }
      setEventModalOpen(false);
      await loadAllData();
    } catch (err: any) {
      showToast('err', err.message || 'Could not save event.');
    } finally {
      setBusy(false);
    }
  };

  const deleteEvent = async (ev: EventRecord) => {
    const token = await getIdToken();
    if (!token) return;
    setBusy(true);
    try {
      await adminDeleteEvent(token, ev.id);
      showToast('ok', `Deleted "${ev.title}".`);
      await loadAllData();
    } catch (err: any) {
      showToast('err', err.message || 'Could not delete event.');
    } finally {
      setBusy(false);
    }
  };

  const handleReviewSubmission = async (id: number, action: 'approve' | 'reject') => {
    const token = await getIdToken();
    if (!token) return;
    setBusy(true);
    try {
      await adminReviewSubmission(token, id, action, reviewNotes[id] || '');
      showToast(
        'ok',
        action === 'approve'
          ? 'Submission approved and applied to live directory.'
          : 'Submission marked as rejected.'
      );
      await loadAllData();
    } catch (err: any) {
      showToast('err', err.message || 'Failed to review submission.');
    } finally {
      setBusy(false);
    }
  };

  const runOsmDiscovery = async () => {
    const token = await getIdToken();
    if (!token) return;
    setOsmLoading(true);
    setOsmCandidates([]);
    setOsmSelected(new Set());
    try {
      const res = await adminDiscoverOsm(token, osmTaluk);
      setOsmCandidates(res.candidates);
      showToast('ok', `Found ${res.candidates.length} OpenStreetMap places in ${osmTaluk}.`);
    } catch (err: any) {
      showToast('err', err.message || 'Overpass discovery failed.');
    } finally {
      setOsmLoading(false);
    }
  };

  const importSelectedOsm = async () => {
    const token = await getIdToken();
    if (!token) return;
    const chosen = osmCandidates.filter((c) => osmSelected.has(c.osmId) && !c.alreadyImported);
    if (chosen.length === 0) return;
    setBusy(true);
    try {
      const res = await adminImportOsm(token, chosen);
      showToast(
        'ok',
        `Imported ${res.importedCount} sites as Unverified Drafts. Review them in the Temples tab.`
      );
      setOsmSelected(new Set());
      await loadAllData();
      setOsmCandidates((prev) =>
        prev.map((c) => (chosen.some((x) => x.osmId === c.osmId) ? { ...c, alreadyImported: true } : c))
      );
    } catch (err: any) {
      showToast('err', err.message || 'OSM import failed.');
    } finally {
      setBusy(false);
    }
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getIdToken();
    if (!token || !catName.trim()) return;
    setBusy(true);
    try {
      if (editingCatId) {
        await adminUpdateCategory(token, editingCatId, {
          name: catName.trim(),
          description: catDesc.trim(),
          markerColor: catColor,
          iconKey: 'landmark',
          sortOrder: categories.length + 1,
        });
        showToast('ok', 'Category updated.');
      } else {
        await adminCreateCategory(token, {
          name: catName.trim(),
          description: catDesc.trim(),
          markerColor: catColor,
          iconKey: 'landmark',
          sortOrder: categories.length + 1,
        });
        showToast('ok', 'Category created.');
      }
      setEditingCatId(null);
      setCatName('');
      setCatDesc('');
      setCatColor('#7C1D26');
      await loadAllData();
    } catch (err: any) {
      showToast('err', err.message || 'Could not save category.');
    } finally {
      setBusy(false);
    }
  };

  const pendingCount = submissions.filter((s) => s.status === 'pending').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2D9CB]">
        <div>
          <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
            Stewardship &amp; Moderation Console
          </p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-[#1E1815]">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-xs text-[#5C514A]">
            Signed in as <strong className="text-[#1E1815]">{profile.email}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1E1815] bg-white border border-[#D8CCBA] hover:border-[#7C1D26] rounded-md cursor-pointer self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`mt-5 p-4 rounded-md border text-sm ${
            toast.kind === 'ok'
              ? 'bg-[#1F6B48]/8 border-[#1F6B48]/30 text-[#1F6B48]'
              : 'bg-[#7C1D26]/8 border-[#7C1D26]/30 text-[#7C1D26]'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1.5 p-1 bg-[#E9DEC9]/70 rounded-md">
        {(
          [
            { id: 'temples', label: `Temples (${temples.length})` },
            { id: 'events', label: `Events (${events.length})` },
            { id: 'submissions', label: `Community Queue (${pendingCount})` },
            { id: 'representatives', label: `Representatives (${representatives.length})` },
            { id: 'osm', label: 'OSM Overpass Discovery' },
            { id: 'categories', label: `Categories (${categories.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-[#1E1815] shadow-xs'
                : 'text-[#5C514A] hover:text-[#1E1815]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: TEMPLES */}
      {activeTab === 'temples' && (
        <section className="mt-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
              Registered Temples &amp; Daivasthanas
            </h2>
            <button
              type="button"
              onClick={openCreateTemple}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add New Temple
            </button>
          </div>

          <div className="bg-white border border-[#E2D9CB] rounded-md overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2D9CB] bg-[#F2ECE2]/60 text-xs font-semibold text-[#5C514A]">
                  <th className="py-3 px-4">Temple / Site</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Taluk</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4">Coordinates</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE2]">
                {temples.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FAF7F2]">
                    <td className="py-3 px-4">
                      <Link
                        to={`/temples/${t.slug}`}
                        className="font-medium text-[#1E1815] hover:text-[#7C1D26]"
                      >
                        {t.name}
                      </Link>
                      {t.isFeatured && (
                        <span className="ml-2 text-[11px] font-medium text-[#9A6B2F]">Featured</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5C514A]">{t.categoryName}</td>
                    <td className="py-3 px-4 text-xs text-[#5C514A]">{t.taluk}</td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={
                          t.verificationStatus === 'verified'
                            ? 'text-[#1F6B48] font-medium'
                            : t.verificationStatus === 'community_verified'
                              ? 'text-[#8A4B16] font-medium'
                              : 'text-[#7C1D26] font-medium'
                        }
                      >
                        {formatVerificationLabel(t.verificationStatus)}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#5C514A]">
                      {t.latitude.toFixed(4)}, {t.longitude.toFixed(4)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoModalTemple(t);
                          setPhotoDataUrl(null);
                        }}
                        title="Upload photograph"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#D8CCBA] rounded hover:bg-[#F2ECE2] cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        Photo
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditTemple(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#D8CCBA] rounded hover:bg-[#F2ECE2] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => deleteTemple(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[#7C1D26] border border-[#7C1D26]/30 rounded hover:bg-[#7C1D26]/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: EVENTS */}
      {activeTab === 'events' && (
        <section className="mt-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
              Temple Festivals &amp; Events
            </h2>
            <button
              type="button"
              onClick={openCreateEvent}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Event
            </button>
          </div>

          <div className="bg-white border border-[#E2D9CB] rounded-md overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2D9CB] bg-[#F2ECE2]/60 text-xs font-semibold text-[#5C514A]">
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Dates</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Taluk</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE2]">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-[#FAF7F2]">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#1E1815]">{ev.title}</p>
                      <p className="text-xs text-[#5C514A]">{ev.location}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5C514A]">{ev.category}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#1E1815] whitespace-nowrap">
                      {ev.startDate} – {ev.endDate}
                    </td>
                    <td className="py-3 px-4 text-xs capitalize font-medium text-[#5C514A]">
                      {ev.status}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5C514A]">{ev.taluk}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditEvent(ev)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#D8CCBA] rounded hover:bg-[#F2ECE2] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => deleteEvent(ev)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[#7C1D26] border border-[#7C1D26]/30 rounded hover:bg-[#7C1D26]/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: COMMUNITY SUBMISSIONS QUEUE */}
      {activeTab === 'submissions' && (
        <section className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
              Community Submission Moderation Queue
            </h2>
            <select
              value={submissionFilter}
              onChange={(e) => setSubmissionFilter(e.target.value as any)}
              className="px-3 py-1.5 text-xs bg-white border border-[#D8CCBA] rounded-md"
            >
              <option value="pending">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="all">All Submissions</option>
            </select>
          </div>

          {submissions.length === 0 ? (
            <div className="p-8 bg-white border border-[#E2D9CB] rounded-md text-sm text-[#5C514A]">
              No submissions in this queue right now.
            </div>
          ) : (
            <div className="space-y-4">
              {submissions.map((sub) => {
                let parsed: Record<string, unknown> = {};
                try {
                  parsed = JSON.parse(sub.payloadJson);
                } catch {
                  parsed = {};
                }
                return (
                  <div
                    key={sub.id}
                    className="p-5 bg-white border border-[#E2D9CB] rounded-md space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F2ECE2]">
                      <div className="text-xs text-[#5C514A]">
                        <span className="font-semibold text-[#7C1D26] uppercase">
                          {sub.submissionType.replace('_', ' ')}
                        </span>{' '}
                        · Submitted by <strong className="text-[#1E1815]">{sub.submitterName}</strong>
                        {sub.submitterContact ? ` (${sub.submitterContact})` : ''}
                      </div>
                      <span className="text-xs font-semibold capitalize text-[#5C514A]">
                        Status: {sub.status}
                      </span>
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                      {Object.entries(parsed)
                        .filter(([, val]) => val !== null && val !== undefined && val !== '')
                        .map(([key, val]) => (
                          <div key={key}>
                            <dt className="font-semibold text-[#5C514A] capitalize">{key}</dt>
                            <dd className="text-[#1E1815] break-words">{String(val)}</dd>
                          </div>
                        ))}
                    </dl>

                    {sub.hasPhoto && (
                      <p className="text-xs text-[#9A6B2F]">
                        Includes an attached photograph (will be published to the temple gallery upon approval).
                      </p>
                    )}

                    {sub.status === 'pending' && (
                      <div className="pt-3 border-t border-[#F2ECE2] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <input
                          type="text"
                          value={reviewNotes[sub.id] || ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                          }
                          placeholder="Optional verification note..."
                          className="flex-1 px-3 py-1.5 text-xs bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleReviewSubmission(sub.id, 'approve')}
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1F6B48] hover:bg-[#175237] rounded cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve &amp; Publish
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleReviewSubmission(sub.id, 'reject')}
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-[#7C1D26] border border-[#7C1D26]/40 hover:bg-[#7C1D26]/10 rounded cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: OPENSTREETMAP OVERPASS DISCOVERY */}
      {activeTab === 'osm' && (
        <section className="mt-6 space-y-5">
          <div className="p-5 bg-white border border-[#E2D9CB] rounded-md space-y-4">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
                OpenStreetMap Overpass Discovery Tool
              </h2>
              <p className="mt-1 text-sm text-[#5C514A]">
                Query real mapped temples, Daivasthanas, Garodis, Nagabanas, and Jain Basadis from
                OpenStreetMap across any Dakshina Kannada taluk. Imported sites are always marked{' '}
                <strong>Unverified Draft</strong> until manually checked by an administrator.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={osmTaluk}
                onChange={(e) => setOsmTaluk(e.target.value)}
                className="px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              >
                {DAKSHINA_KANNADA_TALUKS.map((t) => (
                  <option key={t} value={t}>
                    {t} Taluk
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={osmLoading}
                onClick={runOsmDiscovery}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] disabled:opacity-60 rounded-md cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                {osmLoading ? 'Querying Overpass API...' : 'Discover Mapped Places'}
              </button>

              {osmSelected.size > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={importSelectedOsm}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#1F6B48] hover:bg-[#175237] rounded-md cursor-pointer"
                >
                  Import {osmSelected.size} Selected as Unverified Drafts
                </button>
              )}
            </div>
          </div>

          {osmCandidates.length > 0 && (
            <div className="bg-white border border-[#E2D9CB] rounded-md overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2D9CB] bg-[#F2ECE2]/60 text-xs font-semibold text-[#5C514A]">
                    <th className="py-3 px-4 w-10">Pick</th>
                    <th className="py-3 px-4">OSM Name</th>
                    <th className="py-3 px-4">Suggested Category</th>
                    <th className="py-3 px-4">Coordinates</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2ECE2]">
                  {osmCandidates.map((cand) => {
                    const checked = osmSelected.has(cand.osmId);
                    return (
                      <tr key={cand.osmId} className="hover:bg-[#FAF7F2]">
                        <td className="py-3 px-4">
                          <input
                            type="checkbox"
                            disabled={cand.alreadyImported}
                            checked={checked}
                            onChange={(e) => {
                              setOsmSelected((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(cand.osmId);
                                else next.delete(cand.osmId);
                                return next;
                              });
                            }}
                          />
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#1E1815]">{cand.name}</p>
                          <p className="text-xs text-[#5C514A]">
                            {cand.address || cand.villageTown || cand.taluk} · {cand.osmId}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#5C514A]">
                          {cand.suggestedCategorySlug}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#5C514A]">
                          {cand.latitude.toFixed(5)}, {cand.longitude.toFixed(5)}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {cand.alreadyImported ? (
                            <span className="text-[#1F6B48] font-medium">Already Imported</span>
                          ) : (
                            <span className="text-[#5C514A]">Ready to import</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 5: CATEGORIES */}
      {activeTab === 'categories' && (
        <section className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E2D9CB] rounded-md divide-y divide-[#F2ECE2]">
            {categories.map((cat) => (
              <div key={cat.id} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-4 h-4 rounded-full shrink-0 border border-[#1E1815]/15"
                    style={{ backgroundColor: cat.markerColor }}
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-[#1E1815]">{cat.name}</p>
                    <p className="text-xs text-[#5C514A] truncate">
                      {cat.description || 'No description'} · {cat.templeCount ?? 0} sites
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(cat.id);
                    setCatName(cat.name);
                    setCatDesc(cat.description || '');
                    setCatColor(cat.markerColor);
                  }}
                  className="px-3 py-1 text-xs border border-[#D8CCBA] rounded hover:bg-[#F2ECE2] cursor-pointer shrink-0"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={saveCategory}
            className="lg:col-span-5 bg-white border border-[#E2D9CB] rounded-md p-5 space-y-4"
          >
            <h3 className="font-serif text-2xl font-semibold text-[#1E1815]">
              {editingCatId ? 'Edit Category' : 'Add Temple Category'}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1">
                Category Name
              </label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1">
                Map Marker Color
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={catColor}
                  onChange={(e) => setCatColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border border-[#D8CCBA]"
                />
                <input
                  type="text"
                  value={catColor}
                  onChange={(e) => setCatColor(e.target.value)}
                  className="px-3 py-1.5 font-mono text-xs bg-[#FAF7F2] border border-[#D8CCBA] rounded-md w-28"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md cursor-pointer"
              >
                {editingCatId ? 'Update Category' : 'Add Category'}
              </button>
              {editingCatId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(null);
                    setCatName('');
                    setCatDesc('');
                    setCatColor('#7C1D26');
                  }}
                  className="px-3 py-2 text-xs text-[#5C514A] hover:text-[#1E1815] cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      {/* TAB: TEMPLE REPRESENTATIVES */}
      {activeTab === 'representatives' && (
        <section className="mt-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
                Registered Temple Representatives
              </h2>
              <p className="mt-1 text-xs text-[#5C514A]">
                Verify representatives so their published events carry the official Verified badge,
                or suspend accounts if needed.
              </p>
            </div>
            <Link
              to="/representative"
              className="px-3.5 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md self-start sm:self-auto"
            >
              Open Representative Portal
            </Link>
          </div>

          <div className="bg-white border border-[#E2D9CB] rounded-md overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2D9CB] bg-[#F2ECE2]/60 text-xs font-semibold text-[#5C514A]">
                  <th className="py-3 px-4">Representative</th>
                  <th className="py-3 px-4">Assigned Temple</th>
                  <th className="py-3 px-4">Designation &amp; Contact</th>
                  <th className="py-3 px-4">Access Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE2]">
                {representatives.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-[#5C514A]">
                      No temple representatives have registered yet.
                    </td>
                  </tr>
                ) : (
                  representatives.map((rep) => (
                    <tr key={rep.id} className="hover:bg-[#FAF7F2]">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#1E1815]">{rep.fullName}</p>
                        <p className="text-xs text-[#5C514A]">{rep.email}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-serif text-base font-semibold text-[#1E1815]">
                          {rep.templeName || `Temple #${rep.templeId}`}
                        </p>
                        <p className="text-xs text-[#5C514A]">{rep.templeTaluk}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#5C514A]">
                        <p className="text-[#1E1815]">{rep.designation}</p>
                        {rep.contactPhone && <p className="mt-0.5 font-mono">{rep.contactPhone}</p>}
                        {rep.verificationNote && (
                          <p className="mt-0.5 italic">{rep.verificationNote}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <p
                          className={
                            rep.status === 'active'
                              ? 'font-semibold text-[#1F6B48]'
                              : 'font-semibold text-[#7C1D26]'
                          }
                        >
                          {rep.status === 'active' ? 'Active' : 'Suspended'}
                        </p>
                        <p className="text-[11px] text-[#5C514A]">
                          {rep.verifiedByAdmin ? 'Admin Verified' : 'Unverified Role'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const token = await getIdToken();
                              if (!token) return;
                              await adminUpdateRepresentative(token, rep.id, {
                                verifiedByAdmin: !rep.verifiedByAdmin,
                              });
                              showToast(
                                'ok',
                                rep.verifiedByAdmin
                                  ? 'Verification badge removed.'
                                  : 'Representative marked as Admin Verified.'
                              );
                              await loadAllData();
                            } catch (err: any) {
                              showToast('err', err.message || 'Update failed.');
                            }
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-[#1E1815] bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded cursor-pointer"
                        >
                          {rep.verifiedByAdmin ? 'Unverify' : 'Verify'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const token = await getIdToken();
                              if (!token) return;
                              const nextStatus = rep.status === 'active' ? 'suspended' : 'active';
                              await adminUpdateRepresentative(token, rep.id, { status: nextStatus });
                              showToast(
                                'ok',
                                nextStatus === 'suspended'
                                  ? 'Representative access suspended.'
                                  : 'Representative access restored.'
                              );
                              await loadAllData();
                            } catch (err: any) {
                              showToast('err', err.message || 'Status update failed.');
                            }
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-[#7C1D26] bg-white border border-[#D8CCBA] hover:border-[#7C1D26] rounded cursor-pointer"
                        >
                          {rep.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const token = await getIdToken();
                              if (!token) return;
                              await adminDeleteRepresentative(token, rep.id);
                              showToast('ok', 'Representative record removed.');
                              await loadAllData();
                            } catch (err: any) {
                              showToast('err', err.message || 'Delete failed.');
                            }
                          }}
                          aria-label="Remove representative"
                          className="p-1 text-[#5C514A] hover:text-[#7C1D26] cursor-pointer align-middle"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TEMPLE CREATE / EDIT MODAL */}
      {templeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1815]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTempleModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#FAF7F2] border border-[#E2D9CB] rounded-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#E2D9CB]">
              <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
                {editingTempleId ? 'Edit Temple Record' : 'Add New Temple / Daivasthana'}
              </h2>
              <button
                type="button"
                onClick={() => setTempleModalOpen(false)}
                className="p-1.5 hover:bg-[#F2ECE2] rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={saveTemple} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Temple Name *</label>
                  <input
                    type="text"
                    required
                    value={templeForm.name}
                    onChange={(e) => setTempleForm({ ...templeForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Category *</label>
                  <select
                    value={templeForm.categoryId}
                    onChange={(e) =>
                      setTempleForm({ ...templeForm, categoryId: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Main Deity / Daiva</label>
                  <input
                    type="text"
                    value={templeForm.mainDeity}
                    onChange={(e) => setTempleForm({ ...templeForm, mainDeity: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Village / Town</label>
                  <input
                    type="text"
                    value={templeForm.villageTown}
                    onChange={(e) => setTempleForm({ ...templeForm, villageTown: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Taluk *</label>
                  <select
                    value={templeForm.taluk}
                    onChange={(e) => setTempleForm({ ...templeForm, taluk: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                  >
                    {DAKSHINA_KANNADA_TALUKS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Full Address</label>
                <input
                  type="text"
                  value={templeForm.address}
                  onChange={(e) => setTempleForm({ ...templeForm, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>

              {/* Interactive Coordinate Picker */}
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Coordinates (Click map to pick exact pin)
                </label>
                <div className="rounded-md overflow-hidden border border-[#D8CCBA]">
                  <LeafletMapView
                    temples={[]}
                    interactivePicker
                    pickedCoords={{ lat: templeForm.latitude, lng: templeForm.longitude }}
                    onPickCoords={(lat, lng) =>
                      setTempleForm((prev) => ({ ...prev, latitude: lat, longitude: lng }))
                    }
                    center={[templeForm.latitude || 12.88, templeForm.longitude || 74.98]}
                    zoom={11}
                    className="h-52 w-full"
                  />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={templeForm.latitude}
                    onChange={(e) =>
                      setTempleForm({ ...templeForm, latitude: Number(e.target.value) })
                    }
                    className="px-3 py-1.5 font-mono text-xs bg-white border border-[#D8CCBA] rounded-md"
                  />
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={templeForm.longitude}
                    onChange={(e) =>
                      setTempleForm({ ...templeForm, longitude: Number(e.target.value) })
                    }
                    className="px-3 py-1.5 font-mono text-xs bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Temple Timings</label>
                  <input
                    type="text"
                    value={templeForm.timings}
                    onChange={(e) => setTempleForm({ ...templeForm, timings: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Contact Information</label>
                  <input
                    type="text"
                    value={templeForm.contactInfo}
                    onChange={(e) => setTempleForm({ ...templeForm, contactInfo: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Historical Background</label>
                <textarea
                  rows={3}
                  value={templeForm.historicalBackground}
                  onChange={(e) =>
                    setTempleForm({ ...templeForm, historicalBackground: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Cultural Significance</label>
                  <textarea
                    rows={2}
                    value={templeForm.culturalSignificance}
                    onChange={(e) =>
                      setTempleForm({ ...templeForm, culturalSignificance: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Temple Architecture</label>
                  <textarea
                    rows={2}
                    value={templeForm.architecture}
                    onChange={(e) => setTempleForm({ ...templeForm, architecture: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Rituals &amp; Practices</label>
                  <textarea
                    rows={2}
                    value={templeForm.rituals}
                    onChange={(e) => setTempleForm({ ...templeForm, rituals: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Annual Festivals</label>
                  <textarea
                    rows={2}
                    value={templeForm.annualFestivals}
                    onChange={(e) =>
                      setTempleForm({ ...templeForm, annualFestivals: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Special Poojas</label>
                  <textarea
                    rows={2}
                    value={templeForm.specialPoojas}
                    onChange={(e) =>
                      setTempleForm({ ...templeForm, specialPoojas: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[#E2D9CB]">
                <div>
                  <label className="block text-xs font-semibold mb-1">Verification Status</label>
                  <select
                    value={templeForm.verificationStatus}
                    onChange={(e) =>
                      setTempleForm({
                        ...templeForm,
                        verificationStatus: e.target.value as any,
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-[#D8CCBA] rounded-md"
                  >
                    <option value="verified">Verified Record</option>
                    <option value="community_verified">Community Verified</option>
                    <option value="unverified">Unverified Draft</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Source Name</label>
                  <input
                    type="text"
                    value={templeForm.sourceName}
                    onChange={(e) => setTempleForm({ ...templeForm, sourceName: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Last Verified Date</label>
                  <input
                    type="date"
                    value={templeForm.lastVerifiedAt}
                    onChange={(e) =>
                      setTempleForm({ ...templeForm, lastVerifiedAt: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#D8CCBA] rounded-md"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#1E1815]">
                <input
                  type="checkbox"
                  checked={templeForm.isFeatured}
                  onChange={(e) => setTempleForm({ ...templeForm, isFeatured: e.target.checked })}
                />
                Feature this temple on the Homepage
              </label>

              <div className="pt-4 border-t border-[#E2D9CB] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setTempleModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-[#5C514A] border border-[#D8CCBA] rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md cursor-pointer"
                >
                  {busy ? 'Saving...' : editingTempleId ? 'Save Changes' : 'Create Temple'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PHOTO UPLOAD MODAL */}
      {photoModalTemple && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1815]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPhotoModalTemple(null)}
        >
          <form
            onSubmit={uploadPhoto}
            className="w-full max-w-lg bg-[#FAF7F2] border border-[#E2D9CB] rounded-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2D9CB]">
              <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
                Upload Photograph · {photoModalTemple.name}
              </h2>
              <button
                type="button"
                onClick={() => setPhotoModalTemple(null)}
                className="p-1 hover:bg-[#F2ECE2] rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Photo Category</label>
              <select
                value={photoMediaType}
                onChange={(e) => setPhotoMediaType(e.target.value as any)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
              >
                <option value="temple">Temple Photograph</option>
                <option value="festival">Festival Photograph</option>
                <option value="historical">Historical Image</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Caption</label>
              <input
                type="text"
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Photographer / Source Credit</label>
              <input
                type="text"
                value={photoAttribution}
                onChange={(e) => setPhotoAttribution(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Image File (max 4 MB)</label>
              <input
                type="file"
                required
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const url = await readFileAsDataUrl(file);
                    setPhotoDataUrl(url);
                  } catch (err: any) {
                    showToast('err', err.message);
                  }
                }}
                className="block w-full text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={photoSetPrimary}
                onChange={(e) => setPhotoSetPrimary(e.target.checked)}
              />
              Set as primary cover photograph for this temple
            </label>
            <div className="pt-3 border-t border-[#E2D9CB] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPhotoModalTemple(null)}
                className="px-4 py-2 text-xs border border-[#D8CCBA] rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !photoDataUrl}
                className="px-4 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] rounded-md cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Uploading...' : 'Upload Photograph'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EVENT CREATE / EDIT MODAL */}
      {eventModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1815]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEventModalOpen(false)}
        >
          <form
            onSubmit={saveEvent}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#FAF7F2] border border-[#E2D9CB] rounded-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2D9CB]">
              <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
                {editingEventId ? 'Edit Temple Event' : 'Add Temple Festival / Event'}
              </h2>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="p-1 hover:bg-[#F2ECE2] rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Event Name *</label>
                <input
                  type="text"
                  required
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Event Category *</label>
                <select
                  value={eventForm.category}
                  onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                >
                  {EVENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Associated Temple</label>
                <select
                  value={eventForm.templeId}
                  onChange={(e) => {
                    const tid = e.target.value;
                    const found = temples.find((t) => String(t.id) === tid);
                    setEventForm({
                      ...eventForm,
                      templeId: tid,
                      location: found ? `${found.name}, ${found.taluk}` : eventForm.location,
                      taluk: found ? found.taluk : eventForm.taluk,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                >
                  <option value="">Standalone / Regional Venue</option>
                  {temples.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.name} ({t.taluk})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Taluk *</label>
                <select
                  value={eventForm.taluk}
                  onChange={(e) => setEventForm({ ...eventForm, taluk: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                >
                  {DAKSHINA_KANNADA_TALUKS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Start Date *</label>
                <input
                  type="date"
                  required
                  value={eventForm.startDate}
                  onChange={(e) => setEventForm({ ...eventForm, startDate: e.target.value })}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">End Date *</label>
                <input
                  type="date"
                  required
                  value={eventForm.endDate}
                  onChange={(e) => setEventForm({ ...eventForm, endDate: e.target.value })}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Start Time</label>
                <input
                  type="time"
                  value={eventForm.startTime}
                  onChange={(e) => setEventForm({ ...eventForm, startTime: e.target.value })}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">End Time</label>
                <input
                  type="time"
                  value={eventForm.endTime}
                  onChange={(e) => setEventForm({ ...eventForm, endTime: e.target.value })}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Location *</label>
              <input
                type="text"
                required
                value={eventForm.location}
                onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Description</label>
              <textarea
                rows={3}
                value={eventForm.description}
                onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Verification</label>
                <select
                  value={eventForm.verificationStatus}
                  onChange={(e) =>
                    setEventForm({ ...eventForm, verificationStatus: e.target.value as any })
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D8CCBA] rounded-md"
                >
                  <option value="verified">Verified Record</option>
                  <option value="community_verified">Community Verified</option>
                  <option value="unverified">Unverified</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Source Name</label>
                <input
                  type="text"
                  value={eventForm.sourceName}
                  onChange={(e) => setEventForm({ ...eventForm, sourceName: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Last Verified</label>
                <input
                  type="date"
                  value={eventForm.lastVerifiedAt}
                  onChange={(e) => setEventForm({ ...eventForm, lastVerifiedAt: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2D9CB] flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="px-4 py-2 text-xs border border-[#D8CCBA] rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md cursor-pointer"
              >
                {busy ? 'Saving...' : editingEventId ? 'Update Event' : 'Publish Event'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
