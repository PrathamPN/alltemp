import type {
  CategoryRecord,
  EventRecord,
  OsmCandidate,
  SubmissionRecord,
  TempleRecord,
} from '../types/directory';

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body && typeof body.error === 'string') {
        message = body.error;
      }
    } catch {
      // ignore non-JSON body
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function fetchCategories(): Promise<CategoryRecord[]> {
  const res = await fetch('/api/categories');
  return parseJson<CategoryRecord[]>(res);
}

export interface TempleQueryParams {
  search?: string;
  category?: string;
  taluk?: string;
  town?: string;
  verificationStatus?: string;
  featured?: boolean;
  sort?: 'name' | 'location' | 'recent';
}

export async function fetchTemples(params: TempleQueryParams = {}): Promise<TempleRecord[]> {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.taluk && params.taluk !== 'all') qs.set('taluk', params.taluk);
  if (params.town && params.town !== 'all') qs.set('town', params.town);
  if (params.verificationStatus && params.verificationStatus !== 'all') {
    qs.set('verificationStatus', params.verificationStatus);
  }
  if (params.featured) qs.set('featured', 'true');
  if (params.sort) qs.set('sort', params.sort);
  const query = qs.toString();
  const res = await fetch(`/api/temples${query ? `?${query}` : ''}`);
  return parseJson<TempleRecord[]>(res);
}

export async function fetchTempleBySlugOrId(idOrSlug: string): Promise<TempleRecord> {
  const res = await fetch(`/api/temples/${encodeURIComponent(idOrSlug)}`);
  return parseJson<TempleRecord>(res);
}

export interface EventQueryParams {
  search?: string;
  category?: string;
  taluk?: string;
  templeId?: number | string;
  status?: string;
}

export async function fetchEvents(params: EventQueryParams = {}): Promise<EventRecord[]> {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.taluk && params.taluk !== 'all') qs.set('taluk', params.taluk);
  if (params.templeId && params.templeId !== 'all') qs.set('templeId', String(params.templeId));
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  const query = qs.toString();
  const res = await fetch(`/api/events${query ? `?${query}` : ''}`);
  return parseJson<EventRecord[]>(res);
}

export async function createSubmission(payload: {
  submissionType: 'new_temple' | 'temple_edit' | 'new_event' | 'event_correction' | 'photo';
  targetTempleId?: number | null;
  targetEventId?: number | null;
  submitterName: string;
  submitterContact?: string | null;
  payload: Record<string, unknown>;
  photoDataUrl?: string | null;
}): Promise<{ id: number; status: string; message: string }> {
  const res = await fetch('/api/submissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson(res);
}

// =========================================================================
// ADMIN API HELPERS
// =========================================================================
function authHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function adminCreateTemple(token: string, body: Record<string, unknown>) {
  const res = await fetch('/api/admin/temples', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<TempleRecord>(res);
}

export async function adminUpdateTemple(token: string, id: number, body: Record<string, unknown>) {
  const res = await fetch(`/api/admin/temples/${id}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<TempleRecord>(res);
}

export async function adminDeleteTemple(token: string, id: number) {
  const res = await fetch(`/api/admin/temples/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJson<{ deletedId: number }>(res);
}

export async function adminUploadTempleMedia(
  token: string,
  templeId: number,
  body: {
    mediaType: 'temple' | 'festival' | 'historical';
    caption?: string;
    attribution?: string;
    photoDataUrl: string;
    setAsPrimary?: boolean;
  }
) {
  const res = await fetch(`/api/admin/temples/${templeId}/media`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<{ id: number; imageUrl: string }>(res);
}

export async function adminCreateEvent(token: string, body: Record<string, unknown>) {
  const res = await fetch('/api/admin/events', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<EventRecord>(res);
}

export async function adminUpdateEvent(token: string, id: number, body: Record<string, unknown>) {
  const res = await fetch(`/api/admin/events/${id}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<EventRecord>(res);
}

export async function adminDeleteEvent(token: string, id: number) {
  const res = await fetch(`/api/admin/events/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJson<{ deletedId: number }>(res);
}

export async function adminCreateCategory(token: string, body: Record<string, unknown>) {
  const res = await fetch('/api/admin/categories', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<CategoryRecord>(res);
}

export async function adminUpdateCategory(token: string, id: number, body: Record<string, unknown>) {
  const res = await fetch(`/api/admin/categories/${id}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<CategoryRecord>(res);
}

export async function adminFetchSubmissions(
  token: string,
  status: string = 'all'
): Promise<SubmissionRecord[]> {
  const res = await fetch(`/api/admin/submissions?status=${encodeURIComponent(status)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson<SubmissionRecord[]>(res);
}

export async function adminReviewSubmission(
  token: string,
  id: number,
  action: 'approve' | 'reject',
  adminNotes?: string
) {
  const res = await fetch(`/api/admin/submissions/${id}/review`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ action, adminNotes }),
  });
  return parseJson<{ id: number; status: string }>(res);
}

export async function adminDiscoverOsm(
  token: string,
  taluk: string
): Promise<{ taluk: string; candidates: OsmCandidate[]; sourceEndpoint: string }> {
  const res = await fetch(`/api/admin/osm/discover?taluk=${encodeURIComponent(taluk)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res);
}

export async function adminImportOsm(token: string, items: OsmCandidate[]) {
  const res = await fetch('/api/admin/osm/import', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ items }),
  });
  return parseJson<{ importedCount: number; importedIds: number[] }>(res);
}

export async function fetchNearbyOsmTemples(
  lat: number,
  lng: number,
  radiusKm = 5
): Promise<{ candidates: OsmCandidate[]; sourceEndpoint: string }> {
  const qs = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    radius: String(radiusKm),
  });
  const res = await fetch(`/api/osm/nearby?${qs.toString()}`);
  return parseJson(res);
}

export async function fetchPersonalNotes(token: string) {
  const res = await fetch('/api/personal-notes', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson<import('../types/directory').PersonalNoteRecord[]>(res);
}

export async function createPersonalNoteApi(
  token: string,
  body: {
    noteDate: string;
    title: string;
    noteType: string;
    amount?: string | null;
    content?: string | null;
    templeId?: number | null;
  }
) {
  const res = await fetch('/api/personal-notes', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<import('../types/directory').PersonalNoteRecord>(res);
}

export async function updatePersonalNoteApi(
  token: string,
  id: number,
  body: {
    noteDate: string;
    title: string;
    noteType: string;
    amount?: string | null;
    content?: string | null;
    templeId?: number | null;
  }
) {
  const res = await fetch(`/api/personal-notes/${id}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<import('../types/directory').PersonalNoteRecord>(res);
}

export async function deletePersonalNoteApi(token: string, id: number) {
  const res = await fetch(`/api/personal-notes/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJson<{ deletedId: number }>(res);
}

// =========================================================================
// TEMPLE REPRESENTATIVE PORTAL API HELPERS
// =========================================================================
export async function fetchRepresentativeProfile(token: string): Promise<{
  isAdmin: boolean;
  user: { id: number; uid: string; email: string; displayName: string | null; role: string };
  assignments: import('../types/directory').TempleRepresentativeRecord[];
}> {
  const res = await fetch('/api/representative/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res);
}

export async function registerTempleRepresentative(
  token: string,
  body: {
    templeId: number;
    fullName: string;
    designation: string;
    contactPhone?: string | null;
    verificationNote?: string | null;
  }
) {
  const res = await fetch('/api/representative/register', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<import('../types/directory').TempleRepresentativeRecord>(res);
}

export async function repCreateEvent(token: string, body: Record<string, unknown>) {
  const res = await fetch('/api/representative/events', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<EventRecord>(res);
}

export async function repUpdateEvent(token: string, id: number, body: Record<string, unknown>) {
  const res = await fetch(`/api/representative/events/${id}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<EventRecord>(res);
}

export async function repDeleteEvent(token: string, id: number) {
  const res = await fetch(`/api/representative/events/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJson<{ deletedId: number }>(res);
}

export async function adminFetchRepresentatives(
  token: string
): Promise<import('../types/directory').TempleRepresentativeRecord[]> {
  const res = await fetch('/api/admin/representatives', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res);
}

export async function adminUpdateRepresentative(
  token: string,
  id: number,
  body: { status?: 'active' | 'suspended'; verifiedByAdmin?: boolean }
) {
  const res = await fetch(`/api/admin/representatives/${id}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return parseJson<import('../types/directory').TempleRepresentativeRecord>(res);
}

export async function adminDeleteRepresentative(token: string, id: number) {
  const res = await fetch(`/api/admin/representatives/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJson<{ deletedId: number }>(res);
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('Please select an image smaller than 4 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}
