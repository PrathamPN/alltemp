import type { OsmCandidate } from '../types/directory.ts';

// Predefined Dakshina Kannada taluk bounding boxes (south, west, north, east)
// Strictly server-side allowlisted to prevent SSRF or arbitrary external queries.
export const TALUK_BBOXES: Record<string, [number, number, number, number]> = {
  Mangaluru: [12.82, 74.80, 13.07, 74.94],
  Ullal: [12.73, 74.83, 12.84, 74.95],
  Bantwal: [12.83, 74.94, 13.02, 75.15],
  Moodbidri: [13.02, 74.93, 13.15, 75.08],
  Belthangady: [12.90, 75.16, 13.12, 75.46],
  Puttur: [12.68, 75.10, 12.88, 75.34],
  Kadaba: [12.61, 75.34, 12.82, 75.66],
  Sullia: [12.48, 75.28, 12.66, 75.56],
};

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

function inferCategorySlug(name: string, religion?: string, denomination?: string): string {
  const lower = `${name} ${religion || ''} ${denomination || ''}`.toLowerCase();
  if (lower.includes('basadi') || lower.includes('jain')) return 'jain-basadis';
  if (lower.includes('nagabana') || lower.includes('naga ') || lower.includes('subrahmanya') || lower.includes('subramanya')) {
    return 'nagabana-naga-temples';
  }
  if (lower.includes('kola') || lower.includes('nema')) return 'bhoota-kola-locations';
  if (
    lower.includes('daiva') ||
    lower.includes('garodi') ||
    lower.includes('garadi') ||
    lower.includes('panjurli') ||
    lower.includes('koragajja') ||
    lower.includes('guliga') ||
    lower.includes('kordabbu') ||
    lower.includes('bobbar') ||
    lower.includes('ullalthi')
  ) {
    return 'daivasthanas';
  }
  if (lower.includes('matha') || lower.includes('mutt') || lower.includes('ashram')) {
    return 'local-spiritual-places';
  }
  return 'hindu-temples';
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export async function discoverOsmPlaces(
  taluk: string,
  existingOsmIds: Set<string>,
  limit = 40
): Promise<{ candidates: OsmCandidate[]; sourceEndpoint: string }> {
  const bbox = TALUK_BBOXES[taluk] ?? TALUK_BBOXES.Mangaluru;
  const [south, west, north, east] = bbox;
  const safeLimit = Math.min(Math.max(limit, 10), 60);

  const query = `
[out:json][timeout:20];
(
  node["amenity"="place_of_worship"]["name"]["religion"~"hindu|jain",i](${south},${west},${north},${east});
  way["amenity"="place_of_worship"]["name"]["religion"~"hindu|jain",i](${south},${west},${north},${east});
  node["amenity"="place_of_worship"]["name"~"Temple|Devasthana|Daivasthana|Garodi|Garadi|Basadi|Nagabana|Kshetra|Matha",i](${south},${west},${north},${east});
  way["amenity"="place_of_worship"]["name"~"Temple|Devasthana|Daivasthana|Garodi|Garadi|Basadi|Nagabana|Kshetra|Matha",i](${south},${west},${north},${east});
);
out center ${safeLimit};
  `.trim();

  let lastError: unknown = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 16000);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'TulunaduDevasthanaDirectory/1.0',
        },
        body: new URLSearchParams({ data: query }).toString(),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        lastError = new Error(`Overpass responded with HTTP ${response.status}`);
        continue;
      }

      const json = (await response.json()) as { elements?: OverpassElement[] };
      const elements = Array.isArray(json.elements) ? json.elements : [];

      const seen = new Set<string>();
      const candidates: OsmCandidate[] = [];

      for (const el of elements) {
        const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
        const lon = typeof el.lon === 'number' ? el.lon : el.center?.lon;
        const name = el.tags?.name?.trim();

        if (!name || typeof lat !== 'number' || typeof lon !== 'number') continue;

        const osmId = `${el.type}/${el.id}`;
        if (seen.has(osmId)) continue;
        seen.add(osmId);

        const addressParts = [
          el.tags?.['addr:street'],
          el.tags?.['addr:suburb'] || el.tags?.['addr:village'] || el.tags?.['addr:city'],
          el.tags?.['addr:postcode'],
        ].filter(Boolean);

        candidates.push({
          osmId,
          name,
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lon.toFixed(6)),
          religion: el.tags?.religion ?? null,
          denomination: el.tags?.denomination ?? null,
          address: addressParts.length > 0 ? addressParts.join(', ') : null,
          villageTown:
            el.tags?.['addr:suburb'] || el.tags?.['addr:village'] || el.tags?.['addr:city'] || taluk,
          taluk,
          suggestedCategorySlug: inferCategorySlug(name, el.tags?.religion, el.tags?.denomination),
          alreadyImported: existingOsmIds.has(osmId),
        });
      }

      return { candidates, sourceEndpoint: endpoint };
    } catch (err) {
      lastError = err;
    }
  }

  throw new Error('Unable to reach OpenStreetMap Overpass API right now. Please try again shortly.', {
    cause: lastError,
  });
}

function guessNearestTaluk(lat: number, lng: number): string {
  for (const [taluk, [s, w, n, e]] of Object.entries(TALUK_BBOXES)) {
    if (lat >= s && lat <= n && lng >= w && lng <= e) {
      return taluk;
    }
  }
  return 'Mangaluru';
}

function calcDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Number((6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

export async function discoverOsmNearby(
  lat: number,
  lng: number,
  radiusKm: number,
  existingOsmIds: Set<string>,
  limit = 35
): Promise<{ candidates: OsmCandidate[]; sourceEndpoint: string }> {
  const clampedRadiusMeters = Math.round(Math.min(Math.max(radiusKm, 1), 12) * 1000);
  const safeLimit = Math.min(Math.max(limit, 10), 50);

  const query = `
[out:json][timeout:18];
(
  node["amenity"="place_of_worship"]["name"]["religion"~"hindu|jain",i](around:${clampedRadiusMeters},${lat},${lng});
  way["amenity"="place_of_worship"]["name"]["religion"~"hindu|jain",i](around:${clampedRadiusMeters},${lat},${lng});
  node["amenity"="place_of_worship"]["name"~"Temple|Devasthana|Daivasthana|Garodi|Garadi|Basadi|Nagabana|Kshetra|Matha|Bana|Gudi|Sannidhi",i](around:${clampedRadiusMeters},${lat},${lng});
  way["amenity"="place_of_worship"]["name"~"Temple|Devasthana|Daivasthana|Garodi|Garadi|Basadi|Nagabana|Kshetra|Matha|Bana|Gudi|Sannidhi",i](around:${clampedRadiusMeters},${lat},${lng});
);
out center ${safeLimit};
  `.trim();

  let lastError: unknown = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 16000);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'TulunaduDevasthanaDirectory/1.0',
        },
        body: new URLSearchParams({ data: query }).toString(),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        lastError = new Error(`Overpass responded with HTTP ${response.status}`);
        continue;
      }

      const json = (await response.json()) as { elements?: OverpassElement[] };
      const elements = Array.isArray(json.elements) ? json.elements : [];

      const seen = new Set<string>();
      const candidates: OsmCandidate[] = [];

      for (const el of elements) {
        const elLat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
        const elLon = typeof el.lon === 'number' ? el.lon : el.center?.lon;
        const name = el.tags?.name?.trim();
        if (!name || typeof elLat !== 'number' || typeof elLon !== 'number') continue;

        const osmId = `${el.type}/${el.id}`;
        if (seen.has(osmId)) continue;
        seen.add(osmId);

        const addressParts = [
          el.tags?.['addr:street'],
          el.tags?.['addr:suburb'] || el.tags?.['addr:village'] || el.tags?.['addr:city'],
          el.tags?.['addr:postcode'],
        ].filter(Boolean);

        const inferredTaluk = guessNearestTaluk(elLat, elLon);

        candidates.push({
          osmId,
          name,
          latitude: Number(elLat.toFixed(6)),
          longitude: Number(elLon.toFixed(6)),
          religion: el.tags?.religion ?? null,
          denomination: el.tags?.denomination ?? null,
          address: addressParts.length > 0 ? addressParts.join(', ') : null,
          villageTown:
            el.tags?.['addr:suburb'] ||
            el.tags?.['addr:village'] ||
            el.tags?.['addr:city'] ||
            inferredTaluk,
          taluk: inferredTaluk,
          suggestedCategorySlug: inferCategorySlug(name, el.tags?.religion, el.tags?.denomination),
          alreadyImported: existingOsmIds.has(osmId),
          distanceKm: calcDistanceKm(lat, lng, elLat, elLon),
        });
      }

      candidates.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
      return { candidates, sourceEndpoint: endpoint };
    } catch (err) {
      lastError = err;
    }
  }

  throw new Error('Unable to discover nearby OpenStreetMap places right now. Please try again shortly.', {
    cause: lastError,
  });
}
