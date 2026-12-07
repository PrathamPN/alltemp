export const DAKSHINA_KANNADA_TALUKS = [
  'Mangaluru',
  'Bantwal',
  'Puttur',
  'Sullia',
  'Belthangady',
  'Moodbidri',
  'Kadaba',
  'Ullal',
] as const;

export type DakshinaKannadaTaluk = (typeof DAKSHINA_KANNADA_TALUKS)[number];

export const EVENT_CATEGORIES = [
  'Annual Jathre',
  'Brahmakalashotsava',
  'Nagara Panchami',
  'Navaratri',
  'Deepotsava',
  'Bhoota Kola',
  'Daiva Nema',
  'Annual Festivals',
  'Special Poojas',
  'Other religious and cultural events',
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export type VerificationStatus = 'verified' | 'community_verified' | 'unverified';
export type EventStatus = 'past' | 'ongoing' | 'upcoming';

export interface CategoryRecord {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  markerColor: string;
  iconKey: string;
  sortOrder: number;
  templeCount?: number;
}

export interface TempleMediaRecord {
  id: number;
  templeId: number | null;
  eventId: number | null;
  mediaType: 'temple' | 'festival' | 'historical' | string;
  caption: string | null;
  attribution: string | null;
  imageUrl: string | null;
  createdAt: string | null;
}

export interface TempleRecord {
  id: number;
  slug: string;
  name: string;
  categoryId: number;
  categoryName?: string;
  categorySlug?: string;
  markerColor?: string;
  mainDeity: string | null;
  address: string | null;
  villageTown: string | null;
  taluk: string;
  latitude: number;
  longitude: number;
  contactInfo: string | null;
  historicalBackground: string | null;
  culturalSignificance: string | null;
  architecture: string | null;
  rituals: string | null;
  annualFestivals: string | null;
  timings: string | null;
  specialPoojas: string | null;
  imageUrl: string | null;
  verificationStatus: VerificationStatus;
  sourceName: string | null;
  sourceUrl: string | null;
  lastVerifiedAt: string | null;
  osmId: string | null;
  isFeatured: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  media?: TempleMediaRecord[];
  events?: EventRecord[];
}

export interface EventRecord {
  id: number;
  templeId: number | null;
  templeName?: string | null;
  templeSlug?: string | null;
  templeLatitude?: number | null;
  templeLongitude?: number | null;
  title: string;
  category: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startTime: string | null;
  endTime: string | null;
  description: string | null;
  location: string;
  taluk: string;
  posterUrl: string | null;
  verificationStatus: VerificationStatus;
  sourceName: string | null;
  sourceUrl: string | null;
  lastVerifiedAt: string | null;
  dateVariabilityNote: string | null;
  createdByUid?: string | null;
  createdByName?: string | null;
  status: EventStatus;
  createdAt?: string | null;
}

export const REPRESENTATIVE_DESIGNATIONS = [
  'Temple Trustee / Managing Committee',
  'Temple Secretary / Office Administrator',
  'Head Priest / Archaka / Tantri',
  'Daivasthana Gurikara / Mukteshwara',
  'Festival Committee Coordinator',
  'Authorized Temple Representative',
] as const;

export interface TempleRepresentativeRecord {
  id: number;
  userUid: string;
  email: string;
  fullName: string;
  designation: string;
  contactPhone: string | null;
  verificationNote: string | null;
  templeId: number;
  templeName?: string | null;
  templeSlug?: string | null;
  templeTaluk?: string | null;
  status: 'active' | 'suspended' | string;
  verifiedByAdmin: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface SubmissionRecord {
  id: number;
  submissionType: 'new_temple' | 'temple_edit' | 'new_event' | 'event_correction' | 'photo';
  targetTempleId: number | null;
  targetEventId: number | null;
  submitterName: string;
  submitterContact: string | null;
  payloadJson: string;
  hasPhoto?: boolean;
  photoUrl?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  adminNotes: string | null;
  reviewedByUid: string | null;
  reviewedAt: string | null;
  createdAt: string | null;
}

export interface OsmCandidate {
  osmId: string;
  name: string;
  latitude: number;
  longitude: number;
  religion: string | null;
  denomination: string | null;
  address: string | null;
  villageTown: string | null;
  taluk: string;
  suggestedCategorySlug: string;
  alreadyImported: boolean;
  distanceKm?: number;
}

export const PERSONAL_NOTE_TYPES = [
  { id: 'payment', label: 'Payment / Seva Receipt' },
  { id: 'meeting', label: 'Meeting / Committee' },
  { id: 'seva', label: 'Pooja / Harake Booking' },
  { id: 'reminder', label: 'Personal Reminder' },
  { id: 'personal', label: 'General Note' },
] as const;

export type PersonalNoteType = (typeof PERSONAL_NOTE_TYPES)[number]['id'];

export interface PersonalNoteRecord {
  id: string | number;
  noteDate: string; // YYYY-MM-DD
  title: string;
  noteType: PersonalNoteType | string;
  amount: string | null;
  content: string | null;
  templeId: number | null;
  templeName?: string | null;
  templeSlug?: string | null;
  storageScope?: 'cloud' | 'local';
  createdAt?: string | null;
  updatedAt?: string | null;
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function computeEventStatus(
  startDate: string,
  endDate: string,
  startTime?: string | null,
  endTime?: string | null,
  now: Date = new Date()
): EventStatus {
  const safeStartTime = startTime && /^\d{2}:\d{2}/.test(startTime) ? startTime.slice(0, 5) : '00:00';
  const safeEndTime = endTime && /^\d{2}:\d{2}/.test(endTime) ? endTime.slice(0, 5) : '23:59';

  const start = new Date(`${startDate}T${safeStartTime}:00`);
  const end = new Date(`${endDate}T${safeEndTime}:59`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    const todayStr = now.toISOString().slice(0, 10);
    if (todayStr < startDate) return 'upcoming';
    if (todayStr > endDate) return 'past';
    return 'ongoing';
  }

  if (now.getTime() < start.getTime()) return 'upcoming';
  if (now.getTime() > end.getTime()) return 'past';
  return 'ongoing';
}

export function formatVerificationLabel(status: string): string {
  switch (status) {
    case 'verified':
      return 'Verified Record';
    case 'community_verified':
      return 'Community Verified';
    default:
      return 'Unverified Draft';
  }
}

export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function googleMapsDirectionsUrl(latitude: number, longitude: number, label?: string): string {
  const coords = `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  const params = new URLSearchParams({
    api: '1',
    destination: coords,
  });
  if (label) {
    params.set('query', label);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
