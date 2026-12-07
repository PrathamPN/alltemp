import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Upload } from 'lucide-react';
import {
  createSubmission,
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
  TempleRecord,
} from '../types/directory';
import { LeafletMapView } from '../components/LeafletMapView';

type SubmissionKind = 'new_temple' | 'temple_edit' | 'new_event' | 'event_correction' | 'photo';

const SUBMISSION_TABS: { id: SubmissionKind; label: string }[] = [
  { id: 'new_temple', label: 'New Temple / Daivasthana' },
  { id: 'temple_edit', label: 'Missing Temple Info' },
  { id: 'new_event', label: 'Upcoming Festival' },
  { id: 'event_correction', label: 'Event Date Correction' },
  { id: 'photo', label: 'Upload Photograph' },
];

export function ContributePage() {
  const [searchParams] = useSearchParams();
  const paramType = searchParams.get('type') as SubmissionKind | null;
  const paramTempleId = searchParams.get('templeId') || '';
  const paramEventId = searchParams.get('eventId') || '';

  const [submissionType, setSubmissionType] = useState<SubmissionKind>(
    paramType && SUBMISSION_TABS.some((t) => t.id === paramType) ? paramType : 'new_temple'
  );

  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [temples, setTemples] = useState<TempleRecord[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);

  // Common submitter fields
  const [submitterName, setSubmitterName] = useState('');
  const [submitterContact, setSubmitterContact] = useState('');

  // Target references
  const [targetTempleId, setTargetTempleId] = useState(paramTempleId);
  const [targetEventId, setTargetEventId] = useState(paramEventId);

  // New temple / temple edit fields
  const [templeName, setTempleName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [mainDeity, setMainDeity] = useState('');
  const [address, setAddress] = useState('');
  const [villageTown, setVillageTown] = useState('');
  const [taluk, setTaluk] = useState<string>('Mangaluru');
  const [latitude, setLatitude] = useState('12.8700');
  const [longitude, setLongitude] = useState('74.8500');
  const [contactInfo, setContactInfo] = useState('');
  const [timings, setTimings] = useState('');
  const [historicalBackground, setHistoricalBackground] = useState('');
  const [rituals, setRituals] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');

  // Event / correction fields
  const [eventTitle, setEventTitle] = useState('');
  const [eventCategory, setEventCategory] = useState<string>(EVENT_CATEGORIES[0]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [eventDescription, setEventDescription] = useState('');

  // Photo fields
  const [mediaType, setMediaType] = useState<'temple' | 'festival' | 'historical'>('temple');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchCategories(), fetchTemples({ sort: 'name' }), fetchEvents()])
      .then(([cats, temps, evs]) => {
        setCategories(cats);
        if (cats.length > 0 && !categoryId) setCategoryId(String(cats[0].id));
        setTemples(temps);
        setEvents(evs);
      })
      .catch(() => {});
  }, []);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setPhotoDataUrl(null);
      return;
    }
    try {
      setError(null);
      const dataUrl = await readFileAsDataUrl(file);
      setPhotoDataUrl(dataUrl);
    } catch (err: any) {
      setError(err.message || 'Unable to read image file.');
      setPhotoDataUrl(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!submitterName.trim()) {
      setError('Please enter your name so administrators can credit or verify your contribution.');
      return;
    }

    let payload: Record<string, unknown> = {};

    if (submissionType === 'new_temple') {
      if (!templeName.trim()) {
        setError('Please enter the temple or Daivasthana name.');
        return;
      }
      const latNum = Number(latitude);
      const lngNum = Number(longitude);
      if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
        setError('Please select valid coordinates on the map.');
        return;
      }
      payload = {
        name: templeName.trim(),
        categoryId: Number(categoryId) || categories[0]?.id,
        mainDeity: mainDeity.trim() || null,
        address: address.trim() || null,
        villageTown: villageTown.trim() || null,
        taluk,
        latitude: latNum,
        longitude: lngNum,
        contactInfo: contactInfo.trim() || null,
        timings: timings.trim() || null,
        historicalBackground: historicalBackground.trim() || null,
        rituals: rituals.trim() || null,
        sourceUrl: sourceUrl.trim() || null,
        photoCaption: photoCaption.trim() || null,
      };
    } else if (submissionType === 'temple_edit') {
      if (!targetTempleId) {
        setError('Please select the temple you are updating.');
        return;
      }
      payload = {
        mainDeity: mainDeity.trim() || undefined,
        address: address.trim() || undefined,
        contactInfo: contactInfo.trim() || undefined,
        timings: timings.trim() || undefined,
        historicalBackground: historicalBackground.trim() || undefined,
        rituals: rituals.trim() || undefined,
        sourceUrl: sourceUrl.trim() || undefined,
      };
    } else if (submissionType === 'new_event') {
      if (!eventTitle.trim() || !startDate || !endDate || !eventLocation.trim()) {
        setError('Please provide event name, start/end dates, and location.');
        return;
      }
      payload = {
        templeId: targetTempleId ? Number(targetTempleId) : null,
        title: eventTitle.trim(),
        category: eventCategory,
        startDate,
        endDate,
        startTime: startTime || null,
        endTime: endTime || null,
        location: eventLocation.trim(),
        taluk,
        description: eventDescription.trim() || null,
        sourceUrl: sourceUrl.trim() || null,
      };
    } else if (submissionType === 'event_correction') {
      if (!targetEventId) {
        setError('Please select the event needing correction.');
        return;
      }
      payload = {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        startTime: startTime || undefined,
        endTime: endTime || undefined,
        description: eventDescription.trim() || undefined,
        sourceUrl: sourceUrl.trim() || undefined,
      };
    } else if (submissionType === 'photo') {
      if (!targetTempleId || !photoDataUrl) {
        setError('Please select a temple and choose a photograph file to upload.');
        return;
      }
      payload = {
        mediaType,
        caption: photoCaption.trim() || null,
      };
    }

    setSubmitting(true);
    try {
      const res = await createSubmission({
        submissionType,
        targetTempleId: targetTempleId ? Number(targetTempleId) : null,
        targetEventId: targetEventId ? Number(targetEventId) : null,
        submitterName: submitterName.trim(),
        submitterContact: submitterContact.trim() || null,
        payload,
        photoDataUrl,
      });
      setSuccessMessage(res.message);
      // Reset core fields
      setTempleName('');
      setMainDeity('');
      setAddress('');
      setHistoricalBackground('');
      setRituals('');
      setEventTitle('');
      setEventDescription('');
      setPhotoCaption('');
      setPhotoDataUrl(null);
    } catch (err: any) {
      setError(err.message || 'Submission could not be saved.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
        Community Contributions
      </p>
      <h1 className="mt-1.5 font-serif text-4xl sm:text-5xl font-semibold text-[#1E1815]">
        Contribute to the Tulunadu Directory
      </h1>
      <p className="mt-2.5 text-sm text-[#5C514A] leading-relaxed max-w-2xl">
        Help keep Mangalore and Dakshina Kannada temple records accurate. Every contribution enters
        an administrator moderation queue and is verified before appearing publicly.
      </p>

      {/* Contribution Type Selector */}
      <div className="mt-7 flex flex-wrap gap-1.5 p-1 bg-[#E9DEC9]/70 rounded-md">
        {SUBMISSION_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setSubmissionType(tab.id);
              setError(null);
              setSuccessMessage(null);
            }}
            className={`px-3.5 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              submissionType === tab.id
                ? 'bg-white text-[#1E1815] shadow-xs'
                : 'text-[#5C514A] hover:text-[#1E1815]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {successMessage && (
        <div className="mt-6 p-5 bg-[#1F6B48]/8 border border-[#1F6B48]/30 rounded-md flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#1F6B48] shrink-0 mt-0.5" />
          <div className="text-sm text-[#1E1815]">
            <p className="font-semibold text-[#1F6B48]">Submission Received for Review</p>
            <p className="mt-1 text-[#2C2521]">{successMessage}</p>
            <Link to="/explore" className="mt-2 inline-block text-xs font-semibold text-[#7C1D26] hover:underline">
              Return to Explore Directory →
            </Link>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-6 p-4 bg-[#7C1D26]/6 border border-[#7C1D26]/30 rounded-md text-sm text-[#7C1D26]">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-6 bg-white border border-[#E2D9CB] rounded-md p-6 sm:p-8 space-y-6"
      >
        {/* Submitter Identity */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-6 border-b border-[#F2ECE2]">
          <div>
            <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
              Your Name <span className="text-[#7C1D26]">*</span>
            </label>
            <input
              type="text"
              required
              value={submitterName}
              onChange={(e) => setSubmitterName(e.target.value)}
              placeholder="e.g., Ramesh Shetty"
              className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
              Email or Phone (Optional, for verification)
            </label>
            <input
              type="text"
              value={submitterContact}
              onChange={(e) => setSubmitterContact(e.target.value)}
              placeholder="Not published publicly"
              className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
            />
          </div>
        </div>

        {/* NEW TEMPLE FIELDS */}
        {submissionType === 'new_temple' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Temple / Daivasthana Name <span className="text-[#7C1D26]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={templeName}
                  onChange={(e) => setTempleName(e.target.value)}
                  placeholder="Official local name"
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Category <span className="text-[#7C1D26]">*</span>
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={String(cat.id)}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Main Deity / Daiva
                </label>
                <input
                  type="text"
                  value={mainDeity}
                  onChange={(e) => setMainDeity(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Village / Town
                </label>
                <input
                  type="text"
                  value={villageTown}
                  onChange={(e) => setVillageTown(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Taluk <span className="text-[#7C1D26]">*</span>
                </label>
                <select
                  value={taluk}
                  onChange={(e) => setTaluk(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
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
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Full Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
              />
            </div>

            {/* Interactive Coordinate Picker */}
            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Pin Exact Location on Map (Click anywhere on map to set coordinates)
              </label>
              <div className="rounded-md overflow-hidden border border-[#D8CCBA]">
                <LeafletMapView
                  temples={[]}
                  interactivePicker
                  pickedCoords={{
                    lat: Number(latitude) || 12.87,
                    lng: Number(longitude) || 74.85,
                  }}
                  onPickCoords={(lat, lng) => {
                    setLatitude(String(lat));
                    setLongitude(String(lng));
                  }}
                  center={[12.88, 74.98]}
                  zoom={10}
                  className="h-60 w-full"
                />
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#5C514A] mb-1">Latitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className="w-full px-3 py-1.5 font-mono text-xs bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#5C514A] mb-1">Longitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className="w-full px-3 py-1.5 font-mono text-xs bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Temple Timings
                </label>
                <input
                  type="text"
                  value={timings}
                  onChange={(e) => setTimings(e.target.value)}
                  placeholder="e.g., 6:00 AM – 1:00 PM, 5:00 PM – 8:00 PM"
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Source / Reference Link (Optional)
                </label>
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Historical Background &amp; Traditions
              </label>
              <textarea
                rows={4}
                value={historicalBackground}
                onChange={(e) => setHistoricalBackground(e.target.value)}
                placeholder="Share verified historical facts, deity traditions, or annual festivals..."
                className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Optional Photograph (JPEG/PNG/WebP, max 4 MB)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoSelect}
                className="block w-full text-xs text-[#5C514A] file:mr-3 file:py-2 file:px-4 file:rounded-md file:border file:border-[#D8CCBA] file:text-xs file:font-medium file:bg-[#FAF7F2] file:text-[#1E1815] hover:file:bg-[#F2ECE2]"
              />
            </div>
          </div>
        )}

        {/* MISSING TEMPLE INFO */}
        {submissionType === 'temple_edit' && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Select Temple / Daivasthana <span className="text-[#7C1D26]">*</span>
              </label>
              <select
                required
                value={targetTempleId}
                onChange={(e) => setTargetTempleId(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              >
                <option value="">Choose a temple...</option>
                {temples.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.name} ({t.taluk})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Updated Main Deity / Daiva
                </label>
                <input
                  type="text"
                  value={mainDeity}
                  onChange={(e) => setMainDeity(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Updated Temple Timings
                </label>
                <input
                  type="text"
                  value={timings}
                  onChange={(e) => setTimings(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Contact Information
              </label>
              <input
                type="text"
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="Official temple office phone or address"
                className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Historical Background / Missing Information
              </label>
              <textarea
                rows={4}
                value={historicalBackground}
                onChange={(e) => setHistoricalBackground(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Rituals &amp; Special Poojas
              </label>
              <textarea
                rows={3}
                value={rituals}
                onChange={(e) => setRituals(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              />
            </div>
          </div>
        )}

        {/* UPCOMING FESTIVAL */}
        {submissionType === 'new_event' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Festival / Event Name <span className="text-[#7C1D26]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="e.g., Annual Jathre Mahotsava"
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Event Category <span className="text-[#7C1D26]">*</span>
                </label>
                <select
                  value={eventCategory}
                  onChange={(e) => setEventCategory(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                >
                  {EVENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Associated Temple (Optional)
                </label>
                <select
                  value={targetTempleId}
                  onChange={(e) => setTargetTempleId(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                >
                  <option value="">Not listed / General location</option>
                  {temples.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.name} ({t.taluk})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Taluk <span className="text-[#7C1D26]">*</span>
                </label>
                <select
                  value={taluk}
                  onChange={(e) => setTaluk(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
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
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Start Date <span className="text-[#7C1D26]">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  End Date <span className="text-[#7C1D26]">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Start Time
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  End Time
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Venue / Location <span className="text-[#7C1D26]">*</span>
              </label>
              <input
                type="text"
                required
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
                placeholder="Temple name, village, and landmark"
                className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Description &amp; Schedule Details
              </label>
              <textarea
                rows={4}
                value={eventDescription}
                onChange={(e) => setEventDescription(e.target.value)}
                placeholder="Key rituals, Rathotsava timings, Annadana, or notice reference..."
                className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              />
            </div>
          </div>
        )}

        {/* EVENT DATE CORRECTION */}
        {submissionType === 'event_correction' && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Select Event <span className="text-[#7C1D26]">*</span>
              </label>
              <select
                required
                value={targetEventId}
                onChange={(e) => setTargetEventId(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              >
                <option value="">Choose an event...</option>
                {events.map((ev) => (
                  <option key={ev.id} value={String(ev.id)}>
                    {ev.title} ({ev.startDate})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Corrected Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Corrected End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Start Time
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  End Time
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Correction Notes &amp; Source
              </label>
              <textarea
                rows={3}
                value={eventDescription}
                onChange={(e) => setEventDescription(e.target.value)}
                placeholder="Share details from official temple invitation or Panchanga notice..."
                className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              />
            </div>
          </div>
        )}

        {/* PHOTO UPLOAD */}
        {submissionType === 'photo' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Select Temple / Daivasthana <span className="text-[#7C1D26]">*</span>
                </label>
                <select
                  required
                  value={targetTempleId}
                  onChange={(e) => setTargetTempleId(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                >
                  <option value="">Choose a site...</option>
                  {temples.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.name} ({t.taluk})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                  Photograph Type
                </label>
                <select
                  value={mediaType}
                  onChange={(e) =>
                    setMediaType(e.target.value as 'temple' | 'festival' | 'historical')
                  }
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
                >
                  <option value="temple">Temple / Shrine Architecture</option>
                  <option value="festival">Festival / Utsava</option>
                  <option value="historical">Historical / Archival</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Caption &amp; Year Taken
              </label>
              <input
                type="text"
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                placeholder="Briefly describe what is shown in the photograph"
                className="w-full px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E1815] mb-1.5">
                Select Image (JPEG, PNG, or WebP — max 4 MB) <span className="text-[#7C1D26]">*</span>
              </label>
              <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-[#D8CCBA] rounded-md bg-[#FAF7F2] hover:border-[#9A6B2F] cursor-pointer transition-colors">
                <Upload className="w-6 h-6 text-[#9A6B2F]" />
                <span className="mt-2 text-xs font-medium text-[#1E1815]">
                  Click to choose photograph
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
              </label>
              {photoDataUrl && (
                <div className="mt-3 max-w-xs rounded-md overflow-hidden border border-[#E2D9CB]">
                  <img src={photoDataUrl} alt="Preview" className="w-full h-40 object-cover" />
                </div>
              )}
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-[#F2ECE2] flex items-center justify-between gap-4">
          <p className="text-xs text-[#5C514A]">
            All submissions undergo administrator review before public listing.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 text-sm font-medium text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] disabled:opacity-60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            {submitting ? 'Submitting...' : 'Submit for Review'}
          </button>
        </div>
      </form>
    </div>
  );
}
