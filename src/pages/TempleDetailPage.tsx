import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Cloud,
  ExternalLink,
  Lock,
  MapPin,
  Navigation,
  PencilLine,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { fetchTempleBySlugOrId } from '../lib/api';
import {
  EventRecord,
  formatVerificationLabel,
  googleMapsDirectionsUrl,
  PERSONAL_NOTE_TYPES,
  safeExternalUrl,
  TempleMediaRecord,
  TempleRecord,
} from '../types/directory';
import { HeritageImage } from '../components/HeritageImage';
import { LeafletMapView } from '../components/LeafletMapView';
import { usePersonalNotes } from '../hooks/usePersonalNotes';
import { useAuth } from '../context/AuthContext';

function valueOrUnavailable(value: string | null | undefined): string {
  return value && value.trim() ? value : 'Information not available';
}

function noteTypeLabel(type: string): string {
  const found = PERSONAL_NOTE_TYPES.find((t) => t.id === type);
  return found ? found.label : 'General Note';
}

export function TempleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { signInWithGoogle } = useAuth();
  const [temple, setTemple] = useState<TempleRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mediaFilter, setMediaFilter] = useState<'all' | 'temple' | 'festival' | 'historical'>('all');
  const [lightboxItem, setLightboxItem] = useState<TempleMediaRecord | null>(null);

  // Private personal note state for this temple
  const templeList = useMemo(() => (temple ? [temple] : []), [temple]);
  const {
    notes,
    isCloudSynced,
    addNote,
    removeNote,
  } = usePersonalNotes(templeList);

  const [showNoteForm, setShowNoteForm] = useState(false);
  const [noteDate, setNoteDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [noteTitle, setNoteTitle] = useState('');
  const [noteType, setNoteType] = useState<string>('payment');
  const [noteAmount, setNoteAmount] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetchTempleBySlugOrId(slug)
      .then((data) => {
        if (!active) return;
        setTemple(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Temple record could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const gallery = useMemo(() => {
    if (!temple?.media) return [];
    if (mediaFilter === 'all') return temple.media;
    return temple.media.filter((m) => m.mediaType === mediaFilter);
  }, [temple, mediaFilter]);

  const groupedEvents = useMemo(() => {
    const all: EventRecord[] = temple?.events ?? [];
    const ongoing = all
      .filter((e) => e.status === 'ongoing')
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    const upcoming = all
      .filter((e) => e.status === 'upcoming')
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    const past = all
      .filter((e) => e.status === 'past')
      .sort((a, b) => b.endDate.localeCompare(a.endDate));
    return { total: all.length, ongoing, upcoming, past };
  }, [temple]);

  const templeNotes = useMemo(() => {
    if (!temple) return [];
    return notes
      .filter((n) => n.templeId === temple.id)
      .sort((a, b) => b.noteDate.localeCompare(a.noteDate));
  }, [notes, temple]);

  const handleSaveTempleNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!temple) return;
    if (!noteTitle.trim()) {
      setNoteError('Please enter a short note title.');
      return;
    }
    setNoteSaving(true);
    setNoteError(null);
    try {
      await addNote({
        noteDate,
        title: noteTitle.trim(),
        noteType,
        amount: noteAmount.trim() || null,
        content: noteContent.trim() || null,
        templeId: temple.id,
      });
      setNoteTitle('');
      setNoteAmount('');
      setNoteContent('');
      setShowNoteForm(false);
    } catch (err: any) {
      setNoteError(err.message || 'Unable to save note.');
    } finally {
      setNoteSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="h-6 w-48 bg-[#F2ECE2] rounded animate-pulse" />
        <div className="h-12 w-2/3 bg-[#F2ECE2] rounded animate-pulse" />
        <div className="h-96 bg-[#F2ECE2] rounded-md animate-pulse" />
      </div>
    );
  }

  if (error || !temple) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#1E1815]">
          Sacred Site Not Found
        </h1>
        <p className="mt-3 text-sm text-[#5C514A]">
          {error || 'The requested temple or Daivasthana record does not exist.'}
        </p>
        <Link
          to="/explore"
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FAF7F2] bg-[#7C1D26] rounded-md"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Directory
        </Link>
      </div>
    );
  }

  const verifiedSourceHref = safeExternalUrl(temple.sourceUrl);
  const directionsHref = googleMapsDirectionsUrl(temple.latitude, temple.longitude, temple.name);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#5C514A]">
        <Link to="/" className="hover:text-[#7C1D26]">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/explore" className="hover:text-[#7C1D26]">
          Explore Temples
        </Link>
        <span aria-hidden="true">/</span>
        <Link to={`/explore?taluk=${encodeURIComponent(temple.taluk)}`} className="hover:text-[#7C1D26]">
          {temple.taluk} Taluk
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#1E1815] font-medium">{temple.name}</span>
      </nav>

      {/* Archival Header */}
      <header className="mt-6 pb-7 border-b border-[#E2D9CB]">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C514A]">
          <span className="font-semibold" style={{ color: temple.markerColor || '#7C1D26' }}>
            {temple.categoryName}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {temple.villageTown ? `${temple.villageTown}, ` : ''}
            {temple.taluk} Taluk, Dakshina Kannada
          </span>
          <span aria-hidden="true">·</span>
          <span
            className={
              temple.verificationStatus === 'verified'
                ? 'font-semibold text-[#1F6B48]'
                : temple.verificationStatus === 'community_verified'
                  ? 'font-semibold text-[#8A4B16]'
                  : 'font-semibold text-[#7C1D26]'
            }
          >
            {formatVerificationLabel(temple.verificationStatus)}
          </span>
        </div>

        <div className="mt-3 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#1E1815] leading-tight">
            {temple.name}
          </h1>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={directionsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md transition-colors whitespace-nowrap"
            >
              <Navigation className="w-4 h-4" />
              <span>Get Directions</span>
            </a>
            <Link
              to={`/contribute?type=temple_edit&templeId=${temple.id}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1E1815] bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded-md transition-colors whitespace-nowrap"
            >
              <PencilLine className="w-4 h-4 text-[#9A6B2F]" />
              <span>Suggest Update</span>
            </Link>
          </div>
        </div>

        {/* Unverified Notice Banner */}
        {temple.verificationStatus === 'unverified' && (
          <div className="mt-5 p-4 bg-[#F2ECE2] border border-[#9A6B2F]/40 rounded-md text-xs text-[#5C514A]">
            <strong className="text-[#1E1815]">Unverified Location Record:</strong> This entry was
            discovered via OpenStreetMap or external mapping data and has not yet been reviewed by a
            directory administrator. Help verify its deity, history, or timings via{' '}
            <Link
              to={`/contribute?type=temple_edit&templeId=${temple.id}`}
              className="text-[#7C1D26] font-medium hover:underline"
            >
              Suggest Update
            </Link>
            .
          </div>
        )}
      </header>

      {/* Hero Photo + Accession Metadata Grid */}
      <section className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7">
          <div className="rounded-md overflow-hidden border border-[#E2D9CB] bg-white">
            <HeritageImage
              src={temple.imageUrl}
              alt={temple.name}
              title={temple.name}
              subtitle={`${temple.taluk} Taluk`}
              aspectClassName="aspect-[16/10]"
            />
          </div>
          {/* Source & Provenance Citation */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C514A]">
            <span>
              Source:{' '}
              {verifiedSourceHref ? (
                <a
                  href={verifiedSourceHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#7C1D26] hover:underline inline-flex items-center gap-1"
                >
                  {temple.sourceName || 'Verified Reference'}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <span>{valueOrUnavailable(temple.sourceName)}</span>
              )}
            </span>
            <span className="font-mono tabular-nums">
              Last verified: {temple.lastVerifiedAt || 'Not yet verified'}
            </span>
          </div>
        </div>

        {/* Basic Information Accession List */}
        <aside className="lg:col-span-5 bg-white border border-[#E2D9CB] rounded-md p-6">
          <h2 className="font-serif text-2xl font-semibold text-[#1E1815] pb-3 border-b border-[#E2D9CB]">
            Basic Information
          </h2>
          <dl className="divide-y divide-[#F2ECE2] text-sm">
            <div className="py-3 grid grid-cols-3 gap-3">
              <dt className="text-xs font-medium text-[#5C514A]">Main Deity / Daiva</dt>
              <dd className="col-span-2 text-[#1E1815] font-medium">
                {valueOrUnavailable(temple.mainDeity)}
              </dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-3">
              <dt className="text-xs font-medium text-[#5C514A]">Category</dt>
              <dd className="col-span-2 text-[#1E1815]">{temple.categoryName}</dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-3">
              <dt className="text-xs font-medium text-[#5C514A]">Full Address</dt>
              <dd className="col-span-2 text-[#1E1815]">{valueOrUnavailable(temple.address)}</dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-3">
              <dt className="text-xs font-medium text-[#5C514A]">Village / Town / Taluk</dt>
              <dd className="col-span-2 text-[#1E1815]">
                {temple.villageTown ? `${temple.villageTown}, ` : ''}
                {temple.taluk} Taluk
              </dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-3">
              <dt className="text-xs font-medium text-[#5C514A]">Coordinates</dt>
              <dd className="col-span-2 font-mono tabular-nums text-xs text-[#1E1815]">
                {temple.latitude.toFixed(6)}° N, {temple.longitude.toFixed(6)}° E
              </dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-3">
              <dt className="text-xs font-medium text-[#5C514A]">Temple Timings</dt>
              <dd className="col-span-2 text-[#1E1815]">{valueOrUnavailable(temple.timings)}</dd>
            </div>
            <div className="py-3 grid grid-cols-3 gap-3">
              <dt className="text-xs font-medium text-[#5C514A]">Contact</dt>
              <dd className="col-span-2 text-[#1E1815]">
                {valueOrUnavailable(temple.contactInfo)}
              </dd>
            </div>
          </dl>
        </aside>
      </section>

      {/* History, Architecture & Practices + Sidebar Map, Events & Private Notes */}
      <section className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-8">
          <div>
            <h2 className="font-serif text-3xl font-semibold text-[#1E1815]">
              History &amp; Cultural Heritage
            </h2>
            <div className="mt-5 space-y-6 text-[15px] leading-relaxed text-[#2C2521]">
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#1E1815]">
                  Historical Background
                </h3>
                <p className="mt-2">{valueOrUnavailable(temple.historicalBackground)}</p>
              </div>
              <div className="pt-5 border-t border-[#E2D9CB]">
                <h3 className="font-serif text-xl font-semibold text-[#1E1815]">
                  Cultural Significance
                </h3>
                <p className="mt-2">{valueOrUnavailable(temple.culturalSignificance)}</p>
              </div>
              <div className="pt-5 border-t border-[#E2D9CB]">
                <h3 className="font-serif text-xl font-semibold text-[#1E1815]">
                  Temple Architecture
                </h3>
                <p className="mt-2">{valueOrUnavailable(temple.architecture)}</p>
              </div>
              <div className="pt-5 border-t border-[#E2D9CB]">
                <h3 className="font-serif text-xl font-semibold text-[#1E1815]">
                  Traditional Practices &amp; Rituals
                </h3>
                <p className="mt-2">{valueOrUnavailable(temple.rituals)}</p>
              </div>
              <div className="pt-5 border-t border-[#E2D9CB]">
                <h3 className="font-serif text-xl font-semibold text-[#1E1815]">
                  Important Annual Festivals
                </h3>
                <p className="mt-2">{valueOrUnavailable(temple.annualFestivals)}</p>
              </div>
              <div className="pt-5 border-t border-[#E2D9CB]">
                <h3 className="font-serif text-xl font-semibold text-[#1E1815]">
                  Special Poojas &amp; Offerings
                </h3>
                <p className="mt-2">{valueOrUnavailable(temple.specialPoojas)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Embedded Interactive Location Map, Recent/Upcoming Events & Personal Notes */}
        <div className="lg:col-span-5 space-y-7">
          <div className="bg-white border border-[#E2D9CB] rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2D9CB] flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#1E1815]">
                Exact Location
              </h2>
              <Link
                to={`/map?temple=${temple.id}`}
                className="text-xs font-medium text-[#7C1D26] hover:underline inline-flex items-center gap-1"
              >
                <MapPin className="w-3.5 h-3.5" />
                Open in Full Map
              </Link>
            </div>
            <LeafletMapView
              temples={[temple]}
              center={[temple.latitude, temple.longitude]}
              zoom={14}
              className="h-64 w-full"
            />
            <div className="p-4 bg-[#FAF7F2] border-t border-[#E2D9CB] flex items-center justify-between gap-3">
              <span className="text-xs font-mono tabular-nums text-[#5C514A]">
                {temple.latitude.toFixed(5)}° N, {temple.longitude.toFixed(5)}° E
              </span>
              <a
                href={directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                Google Maps Directions
              </a>
            </div>
          </div>

          {/* Linked Events Grouped by Ongoing / Yet to Happen / Recently Happened */}
          <div className="bg-white border border-[#E2D9CB] rounded-md p-5">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E2D9CB]">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
                  Recent &amp; Upcoming Events
                </h2>
                <p className="text-[11px] text-[#5C514A] mt-0.5 tabular-nums">
                  {groupedEvents.ongoing.length} ongoing · {groupedEvents.upcoming.length} upcoming
                  · {groupedEvents.past.length} recent past
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <Link
                  to={`/calendar?templeId=${temple.id}`}
                  className="text-xs font-medium text-[#7C1D26] hover:underline"
                >
                  Calendar View
                </Link>
                <Link
                  to={`/representative?templeId=${temple.id}`}
                  className="text-[11px] font-semibold text-[#9A6B2F] hover:underline"
                >
                  Post / Update (Temple Rep)
                </Link>
              </div>
            </div>

            {groupedEvents.total === 0 ? (
              <div className="py-6 text-sm text-[#5C514A]">
                <p>No scheduled dates recorded for this site yet.</p>
                <Link
                  to={`/contribute?type=new_event&templeId=${temple.id}`}
                  className="mt-2 inline-block text-xs font-semibold text-[#7C1D26] hover:underline"
                >
                  Submit an upcoming festival date →
                </Link>
              </div>
            ) : (
              <div className="mt-4 space-y-5">
                {/* Ongoing Now */}
                {groupedEvents.ongoing.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1F6B48]">
                      Ongoing Now ({groupedEvents.ongoing.length})
                    </p>
                    <div className="mt-2 space-y-2.5">
                      {groupedEvents.ongoing.map((ev) => (
                        <Link
                          key={ev.id}
                          to={`/calendar?event=${ev.id}`}
                          className="block p-3 bg-[#FAF7F2] border border-[#E2D9CB] hover:border-[#1F6B48] rounded transition-colors"
                        >
                          <p className="text-[11px] font-medium text-[#5C514A]">{ev.category}</p>
                          <p className="mt-0.5 font-serif text-lg font-semibold text-[#1E1815]">
                            {ev.title}
                          </p>
                          <p className="mt-1 text-xs font-mono tabular-nums text-[#5C514A] inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#1F6B48]" />
                            {ev.startDate}
                            {ev.endDate !== ev.startDate ? ` to ${ev.endDate}` : ''}
                          </p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Yet to Happen (Upcoming) */}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A4B16]">
                    Yet to Happen / Upcoming ({groupedEvents.upcoming.length})
                  </p>
                  {groupedEvents.upcoming.length === 0 ? (
                    <p className="mt-1.5 text-xs text-[#5C514A]">
                      No upcoming festival dates published yet.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2.5">
                      {groupedEvents.upcoming.map((ev) => (
                        <Link
                          key={ev.id}
                          to={`/calendar?event=${ev.id}`}
                          className="block p-3 bg-[#FAF7F2] border border-[#E2D9CB] hover:border-[#9A6B2F] rounded transition-colors"
                        >
                          <p className="text-[11px] font-medium text-[#7C1D26]">{ev.category}</p>
                          <p className="mt-0.5 font-serif text-lg font-semibold text-[#1E1815]">
                            {ev.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-[#5C514A]">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-[#9A6B2F]" />
                              {ev.startDate}
                              {ev.endDate !== ev.startDate ? ` to ${ev.endDate}` : ''}
                            </span>
                            {ev.startTime && (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-[#9A6B2F]" />
                                {ev.startTime}
                              </span>
                            )}
                          </div>
                          {ev.description && (
                            <p className="mt-1.5 text-xs text-[#5C514A] line-clamp-2">
                              {ev.description}
                            </p>
                          )}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recently Happened (Past) */}
                <div className="pt-4 border-t border-[#F2ECE2]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B625B]">
                    Recently Happened / Past ({groupedEvents.past.length})
                  </p>
                  {groupedEvents.past.length === 0 ? (
                    <p className="mt-1.5 text-xs text-[#5C514A]">
                      No past events logged yet for this temple.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2.5">
                      {groupedEvents.past.map((ev) => (
                        <Link
                          key={ev.id}
                          to={`/calendar?event=${ev.id}`}
                          className="block p-3 bg-[#FAF7F2]/70 border border-[#E2D9CB] hover:border-[#9A6B2F] rounded transition-colors"
                        >
                          <p className="text-[11px] text-[#5C514A]">{ev.category}</p>
                          <p className="mt-0.5 font-serif text-lg font-semibold text-[#1E1815]">
                            {ev.title}
                          </p>
                          <p className="mt-1 text-xs font-mono tabular-nums text-[#5C514A] inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#6B625B]" />
                            {ev.startDate}
                            {ev.endDate !== ev.startDate ? ` to ${ev.endDate}` : ''}
                          </p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Private Personal Notepad for This Temple */}
          <div className="bg-white border border-[#E2D9CB] rounded-md p-5">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E2D9CB]">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#7C1D26]">
                  <Lock className="w-3.5 h-3.5" />
                  <span>My Private Notes for This Temple</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#5C514A]">
                  Only visible to you ·{' '}
                  {isCloudSynced ? (
                    <span className="text-[#1F6B48] font-medium inline-flex items-center gap-1">
                      <Cloud className="w-3 h-3" /> Cloud Synced
                    </span>
                  ) : (
                    <span>Saved on this device</span>
                  )}
                </p>
              </div>
              {!showNoteForm && (
                <button
                  type="button"
                  onClick={() => setShowNoteForm(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Note</span>
                </button>
              )}
            </div>

            {!isCloudSynced && (
              <div className="mt-3 p-2.5 bg-[#FAF7F2] border border-[#E2D9CB] rounded text-[11px] text-[#5C514A] flex items-center justify-between gap-2">
                <span>Sign in with Google to keep notes synced privately across devices.</span>
                <button
                  type="button"
                  onClick={() => signInWithGoogle()}
                  className="text-[#7C1D26] font-semibold hover:underline cursor-pointer shrink-0"
                >
                  Sign In
                </button>
              </div>
            )}

            {templeNotes.length === 0 && !showNoteForm ? (
              <p className="mt-3 text-xs text-[#5C514A]">
                Record private seva receipts, payments, committee meetings, or visit reminders for{' '}
                {temple.name}. These notes also appear in your{' '}
                <Link to="/calendar" className="text-[#7C1D26] font-medium hover:underline">
                  Calendar Notepad
                </Link>
                .
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {templeNotes.map((n) => (
                  <div
                    key={String(n.id)}
                    className="p-3 bg-[#FAF7F2] border border-[#E2D9CB] rounded-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-[11px]">
                        <span className="font-mono font-semibold text-[#1E1815]">{n.noteDate}</span>
                        <span className="mx-1.5 text-[#5C514A]">·</span>
                        <span className="font-semibold text-[#9A6B2F]">
                          {noteTypeLabel(n.noteType)}
                        </span>
                        {n.amount && (
                          <span className="ml-1.5 font-mono text-[#1E1815]">· {n.amount}</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeNote(n.id)}
                        aria-label="Delete personal note"
                        className="p-1 text-[#5C514A] hover:text-[#7C1D26] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#1E1815]">{n.title}</p>
                    {n.content && (
                      <p className="mt-1 text-xs text-[#2C2521] whitespace-pre-wrap">{n.content}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {showNoteForm && (
              <form
                onSubmit={handleSaveTempleNote}
                className="mt-4 pt-4 border-t border-[#E2D9CB] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#1E1815]">Add Private Note</p>
                  <button
                    type="button"
                    onClick={() => setShowNoteForm(false)}
                    className="text-xs text-[#5C514A] hover:text-[#1E1815] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                {noteError && <p className="text-xs text-[#7C1D26]">{noteError}</p>}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-[#5C514A] mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      value={noteDate}
                      onChange={(e) => setNoteDate(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs bg-white border border-[#D8CCBA] rounded focus:outline-none focus:border-[#7C1D26]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#5C514A] mb-1">
                      Amount (Optional)
                    </label>
                    <input
                      type="text"
                      value={noteAmount}
                      onChange={(e) => setNoteAmount(e.target.value)}
                      placeholder="e.g., ₹500"
                      className="w-full px-2.5 py-2 text-xs bg-white border border-[#D8CCBA] rounded focus:outline-none focus:border-[#7C1D26]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#5C514A] mb-1">
                    Note Title *
                  </label>
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="e.g., Paid seva receipt or Meeting at 6 PM"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#D8CCBA] rounded focus:outline-none focus:border-[#7C1D26]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#5C514A] mb-1">
                    Category
                  </label>
                  <select
                    value={noteType}
                    onChange={(e) => setNoteType(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-white border border-[#D8CCBA] rounded focus:outline-none focus:border-[#7C1D26]"
                  >
                    {PERSONAL_NOTE_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#5C514A] mb-1">
                    Details
                  </label>
                  <textarea
                    rows={2}
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    placeholder="Optional receipt number, meeting agenda, or reminder..."
                    className="w-full px-3 py-2 text-xs bg-white border border-[#D8CCBA] rounded focus:outline-none focus:border-[#7C1D26]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={noteSaving}
                  className="w-full py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] disabled:opacity-60 rounded cursor-pointer"
                >
                  {noteSaving ? 'Saving...' : 'Save Private Note'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Gallery */}
      <section className="mt-14 pt-10 border-t border-[#E2D9CB]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
              Visual Archive
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1E1815]">
              Photographs &amp; Festival Documentation
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center p-0.5 bg-[#E9DEC9]/70 rounded-md text-xs">
              {(['all', 'temple', 'festival', 'historical'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setMediaFilter(tab)}
                  className={`px-3 py-1.5 rounded font-medium capitalize transition-colors cursor-pointer ${
                    mediaFilter === tab
                      ? 'bg-white text-[#1E1815] shadow-xs'
                      : 'text-[#5C514A] hover:text-[#1E1815]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <Link
              to={`/contribute?type=photo&templeId=${temple.id}`}
              className="text-xs font-semibold text-[#7C1D26] hover:underline whitespace-nowrap"
            >
              Contribute Photo
            </Link>
          </div>
        </div>

        {gallery.length === 0 ? (
          <div className="mt-6 p-8 bg-[#F2ECE2]/50 border border-[#E2D9CB] rounded-md text-sm text-[#5C514A]">
            No photographs uploaded in this category yet.
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {gallery.map((item) => (
              <figure
                key={item.id}
                onClick={() => setLightboxItem(item)}
                className="group cursor-pointer bg-white border border-[#E2D9CB] rounded-md overflow-hidden hover:border-[#9A6B2F] transition-colors"
              >
                <HeritageImage
                  src={item.imageUrl}
                  alt={item.caption || temple.name}
                  title={item.caption || temple.name}
                  aspectClassName="aspect-[4/3]"
                />
                <figcaption className="p-3.5 text-xs text-[#5C514A]">
                  <p className="font-medium text-[#1E1815] capitalize">{item.mediaType} Photo</p>
                  {item.caption && <p className="mt-1 leading-relaxed">{item.caption}</p>}
                  {item.attribution && (
                    <p className="mt-1 text-[11px] text-[#8A7F76]">Credit: {item.attribution}</p>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      {/* Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1815]/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxItem(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Photograph lightbox"
        >
          <div
            className="max-w-4xl w-full bg-white rounded-md overflow-hidden border border-[#E2D9CB]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2D9CB]">
              <p className="text-sm font-medium text-[#1E1815] capitalize">
                {lightboxItem.mediaType} Photograph · {temple.name}
              </p>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Close photograph viewer"
                className="p-1.5 rounded hover:bg-[#F2ECE2] text-[#1E1815] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-[#1E1815] max-h-[70vh] flex items-center justify-center overflow-hidden">
              <img
                src={lightboxItem.imageUrl || ''}
                alt={lightboxItem.caption || temple.name}
                referrerPolicy="no-referrer"
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
            {(lightboxItem.caption || lightboxItem.attribution) && (
              <div className="p-4 text-xs text-[#5C514A]">
                {lightboxItem.caption && <p className="text-[#1E1815]">{lightboxItem.caption}</p>}
                {lightboxItem.attribution && (
                  <p className="mt-1 text-[#8A7F76]">Credit: {lightboxItem.attribution}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
