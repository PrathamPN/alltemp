import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  categories,
  events,
  personalNotes,
  submissions,
  templeMedia,
  templeRepresentatives,
  temples,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import { requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { discoverOsmNearby, discoverOsmPlaces, TALUK_BBOXES } from './src/server/overpass.ts';
import { computeEventStatus, DAKSHINA_KANNADA_TALUKS, EVENT_CATEGORIES } from './src/types/directory.ts';

const __filename = typeof import.meta?.url === 'string' ? fileURLToPath(import.meta.url) : '';
const __dirname = __filename ? path.dirname(__filename) : process.cwd();

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_BYTES = 4 * 1024 * 1024; // 4 MB decoded

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function sanitizeOptionalUrl(url?: string | null): string | null {
  if (!url || !url.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function parseDataUrlImage(
  dataUrl?: string | null
): { mimeType: string; dataBase64: string } | null {
  if (!dataUrl || !dataUrl.trim()) return null;
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) {
    throw new Error('Only JPEG, PNG, or WebP images are supported.');
  }
  const mimeType = match[1];
  const dataBase64 = match[2];
  if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
    throw new Error('Unsupported image format.');
  }
  const approxBytes = Math.ceil((dataBase64.length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BASE64_BYTES) {
    throw new Error('Image exceeds the 4 MB upload limit.');
  }
  return { mimeType, dataBase64 };
}

const templeInputSchema = z.object({
  name: z.string().trim().min(2).max(180),
  categoryId: z.coerce.number().int().positive(),
  mainDeity: z.string().trim().max(200).optional().nullable(),
  address: z.string().trim().max(400).optional().nullable(),
  villageTown: z.string().trim().max(120).optional().nullable(),
  taluk: z.string().trim().min(2).max(80),
  latitude: z.coerce.number().min(11.5).max(14.5),
  longitude: z.coerce.number().min(74.0).max(76.5),
  contactInfo: z.string().trim().max(200).optional().nullable(),
  historicalBackground: z.string().trim().max(4000).optional().nullable(),
  culturalSignificance: z.string().trim().max(4000).optional().nullable(),
  architecture: z.string().trim().max(3000).optional().nullable(),
  rituals: z.string().trim().max(3000).optional().nullable(),
  annualFestivals: z.string().trim().max(2000).optional().nullable(),
  timings: z.string().trim().max(500).optional().nullable(),
  specialPoojas: z.string().trim().max(2000).optional().nullable(),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  verificationStatus: z.enum(['verified', 'community_verified', 'unverified']).default('verified'),
  sourceName: z.string().trim().max(250).optional().nullable(),
  sourceUrl: z.string().trim().max(500).optional().nullable(),
  lastVerifiedAt: z.string().trim().max(30).optional().nullable(),
  isFeatured: z.boolean().optional().default(false),
});

const eventInputSchema = z.object({
  templeId: z.coerce.number().int().positive().optional().nullable(),
  title: z.string().trim().min(2).max(200),
  category: z.string().trim().min(2).max(120),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be YYYY-MM-DD'),
  startTime: z.string().trim().max(20).optional().nullable(),
  endTime: z.string().trim().max(20).optional().nullable(),
  description: z.string().trim().max(4000).optional().nullable(),
  location: z.string().trim().min(2).max(250),
  taluk: z.string().trim().min(2).max(80),
  posterUrl: z.string().trim().max(500).optional().nullable(),
  verificationStatus: z.enum(['verified', 'community_verified', 'unverified']).default('verified'),
  sourceName: z.string().trim().max(250).optional().nullable(),
  sourceUrl: z.string().trim().max(500).optional().nullable(),
  lastVerifiedAt: z.string().trim().max(30).optional().nullable(),
  dateVariabilityNote: z.string().trim().max(600).optional().nullable(),
});

const categoryInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(400).optional().nullable(),
  markerColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex code'),
  iconKey: z.string().trim().min(2).max(40).default('landmark'),
  sortOrder: z.coerce.number().int().min(0).max(100).default(10),
});

const submissionInputSchema = z.object({
  submissionType: z.enum(['new_temple', 'temple_edit', 'new_event', 'event_correction', 'photo']),
  targetTempleId: z.coerce.number().int().positive().optional().nullable(),
  targetEventId: z.coerce.number().int().positive().optional().nullable(),
  submitterName: z.string().trim().min(2).max(120),
  submitterContact: z.string().trim().max(160).optional().nullable(),
  payload: z.record(z.string(), z.unknown()),
  photoDataUrl: z.string().optional().nullable(),
});

const reviewSubmissionSchema = z.object({
  action: z.enum(['approve', 'reject']),
  adminNotes: z.string().trim().max(1000).optional().nullable(),
});

export async function createApp() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '8mb' }));

  // Health route (does not hit DB eagerly)
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Ensure initial curated records exist lazily on first public data read
  const withSeed = async (
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    try {
      await ensureSeeded();
      return next();
    } catch (err) {
      console.error('Data initialization error:', err);
      return res.status(503).json({
        error: 'Directory service is temporarily unavailable. Please try again shortly.',
      });
    }
  };

  // =========================================================================
  // AUTH STATUS
  // =========================================================================
  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({
      uid: req.dbUser?.uid,
      email: req.dbUser?.email,
      displayName: req.dbUser?.displayName,
      role: req.dbUser?.role ?? 'contributor',
    });
  });

  // =========================================================================
  // PUBLIC READ ROUTES
  // =========================================================================
  app.get('/api/categories', withSeed, async (_req, res) => {
    try {
      const [allCats, allTemples] = await Promise.all([
        db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name)),
        db.select({ id: temples.id, categoryId: temples.categoryId }).from(temples),
      ]);

      const countByCat = new Map<number, number>();
      for (const t of allTemples) {
        countByCat.set(t.categoryId, (countByCat.get(t.categoryId) ?? 0) + 1);
      }

      res.json(
        allCats.map((cat) => ({
          ...cat,
          templeCount: countByCat.get(cat.id) ?? 0,
        }))
      );
    } catch (error) {
      console.error('GET /api/categories failed:', error);
      res.status(500).json({ error: 'Unable to load temple categories.' });
    }
  });

  app.get('/api/temples', withSeed, async (req, res) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const categoryFilter = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const talukFilter = typeof req.query.taluk === 'string' ? req.query.taluk.trim().toLowerCase() : '';
      const townFilter = typeof req.query.town === 'string' ? req.query.town.trim().toLowerCase() : '';
      const verificationFilter =
        typeof req.query.verificationStatus === 'string' ? req.query.verificationStatus.trim() : '';
      const featuredOnly = req.query.featured === 'true';
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'name';

      const [allTemples, allCats] = await Promise.all([
        db.select().from(temples).orderBy(desc(temples.createdAt)),
        db.select().from(categories),
      ]);

      const catMap = new Map(allCats.map((c) => [c.id, c]));

      let result = allTemples.map((t) => {
        const cat = catMap.get(t.categoryId);
        return {
          ...t,
          categoryName: cat?.name ?? 'Temple',
          categorySlug: cat?.slug ?? 'historical-temples',
          markerColor: cat?.markerColor ?? '#7C1D26',
        };
      });

      if (search) {
        result = result.filter((t) => {
          const hay = [
            t.name,
            t.mainDeity,
            t.villageTown,
            t.taluk,
            t.address,
            t.categoryName,
            t.historicalBackground,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(search);
        });
      }

      if (categoryFilter && categoryFilter !== 'all') {
        const allowed = new Set(categoryFilter.split(',').map((s) => s.trim().toLowerCase()));
        result = result.filter(
          (t) =>
            allowed.has(t.categorySlug.toLowerCase()) ||
            allowed.has(String(t.categoryId))
        );
      }

      if (talukFilter && talukFilter !== 'all') {
        result = result.filter((t) => t.taluk.toLowerCase() === talukFilter);
      }

      if (townFilter && townFilter !== 'all') {
        result = result.filter((t) => (t.villageTown || '').toLowerCase().includes(townFilter));
      }

      if (verificationFilter && verificationFilter !== 'all') {
        result = result.filter((t) => t.verificationStatus === verificationFilter);
      }

      if (featuredOnly) {
        result = result.filter((t) => t.isFeatured);
      }

      if (sort === 'name') {
        result.sort((a, b) => a.name.localeCompare(b.name));
      } else if (sort === 'location') {
        result.sort((a, b) =>
          `${a.taluk} ${a.villageTown || ''}`.localeCompare(`${b.taluk} ${b.villageTown || ''}`)
        );
      } else if (sort === 'recent') {
        result.sort(
          (a, b) =>
            new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()
        );
      }

      res.json(result);
    } catch (error) {
      console.error('GET /api/temples failed:', error);
      res.status(500).json({ error: 'Unable to load temple directory.' });
    }
  });

  app.get('/api/temples/:idOrSlug', withSeed, async (req, res) => {
    try {
      const param = req.params.idOrSlug.trim();
      const numericId = /^\d+$/.test(param) ? Number(param) : null;

      const found = numericId
        ? await db.select().from(temples).where(eq(temples.id, numericId)).limit(1)
        : await db.select().from(temples).where(eq(temples.slug, param)).limit(1);

      if (found.length === 0) {
        return res.status(404).json({ error: 'Temple record not found.' });
      }

      const temple = found[0];
      const [catRows, mediaRows, eventRows] = await Promise.all([
        db.select().from(categories).where(eq(categories.id, temple.categoryId)).limit(1),
        db
          .select({
            id: templeMedia.id,
            templeId: templeMedia.templeId,
            eventId: templeMedia.eventId,
            mediaType: templeMedia.mediaType,
            caption: templeMedia.caption,
            attribution: templeMedia.attribution,
            imageUrl: templeMedia.imageUrl,
            mimeType: templeMedia.mimeType,
            createdAt: templeMedia.createdAt,
          })
          .from(templeMedia)
          .where(eq(templeMedia.templeId, temple.id))
          .orderBy(desc(templeMedia.createdAt)),
        db
          .select()
          .from(events)
          .where(eq(events.templeId, temple.id))
          .orderBy(asc(events.startDate)),
      ]);

      const cat = catRows[0];
      const normalizedMedia = mediaRows.map((m) => ({
        id: m.id,
        templeId: m.templeId,
        eventId: m.eventId,
        mediaType: m.mediaType,
        caption: m.caption,
        attribution: m.attribution,
        imageUrl: m.mimeType ? `/api/media/${m.id}` : m.imageUrl,
        createdAt: m.createdAt,
      }));

      const normalizedEvents = eventRows.map((ev) => ({
        ...ev,
        templeName: temple.name,
        templeSlug: temple.slug,
        templeLatitude: temple.latitude,
        templeLongitude: temple.longitude,
        status: computeEventStatus(ev.startDate, ev.endDate, ev.startTime, ev.endTime),
      }));

      res.json({
        ...temple,
        categoryName: cat?.name ?? 'Temple',
        categorySlug: cat?.slug ?? 'historical-temples',
        markerColor: cat?.markerColor ?? '#7C1D26',
        media: normalizedMedia,
        events: normalizedEvents,
      });
    } catch (error) {
      console.error('GET /api/temples/:idOrSlug failed:', error);
      res.status(500).json({ error: 'Unable to load temple details.' });
    }
  });

  app.get('/api/events', withSeed, async (req, res) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const categoryFilter = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const talukFilter = typeof req.query.taluk === 'string' ? req.query.taluk.trim().toLowerCase() : '';
      const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
      const templeIdFilter =
        typeof req.query.templeId === 'string' && /^\d+$/.test(req.query.templeId)
          ? Number(req.query.templeId)
          : null;

      const [allEvents, allTemples] = await Promise.all([
        db.select().from(events).orderBy(asc(events.startDate)),
        db
          .select({
            id: temples.id,
            name: temples.name,
            slug: temples.slug,
            latitude: temples.latitude,
            longitude: temples.longitude,
          })
          .from(temples),
      ]);

      const templeMap = new Map(allTemples.map((t) => [t.id, t]));

      let result = allEvents.map((ev) => {
        const host = ev.templeId ? templeMap.get(ev.templeId) : undefined;
        return {
          ...ev,
          templeName: host?.name ?? null,
          templeSlug: host?.slug ?? null,
          templeLatitude: host?.latitude ?? null,
          templeLongitude: host?.longitude ?? null,
          status: computeEventStatus(ev.startDate, ev.endDate, ev.startTime, ev.endTime),
        };
      });

      if (search) {
        result = result.filter((ev) => {
          const hay = [ev.title, ev.category, ev.location, ev.taluk, ev.templeName, ev.description]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(search);
        });
      }

      if (categoryFilter && categoryFilter !== 'all') {
        result = result.filter((ev) => ev.category.toLowerCase() === categoryFilter.toLowerCase());
      }

      if (talukFilter && talukFilter !== 'all') {
        result = result.filter((ev) => ev.taluk.toLowerCase() === talukFilter);
      }

      if (templeIdFilter) {
        result = result.filter((ev) => ev.templeId === templeIdFilter);
      }

      if (statusFilter && statusFilter !== 'all') {
        result = result.filter((ev) => ev.status === statusFilter);
      }

      res.json(result);
    } catch (error) {
      console.error('GET /api/events failed:', error);
      res.status(500).json({ error: 'Unable to load temple events calendar.' });
    }
  });

  app.get('/api/media/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).send('Invalid media ID.');
      }

      const rows = await db
        .select({
          mimeType: templeMedia.mimeType,
          dataBase64: templeMedia.dataBase64,
        })
        .from(templeMedia)
        .where(eq(templeMedia.id, id))
        .limit(1);

      if (rows.length === 0 || !rows[0].dataBase64 || !rows[0].mimeType) {
        return res.status(404).send('Media not found.');
      }

      const { mimeType, dataBase64 } = rows[0];
      if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
        return res.status(415).send('Unsupported media type.');
      }

      const buffer = Buffer.from(dataBase64, 'base64');
      res.setHeader('Content-Type', mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(buffer);
    } catch (error) {
      console.error('GET /api/media/:id failed:', error);
      return res.status(500).send('Unable to retrieve media.');
    }
  });

  // =========================================================================
  // PUBLIC USER CONTRIBUTION SUBMISSION
  // =========================================================================
  app.post('/api/submissions', withSeed, async (req, res) => {
    try {
      const parsed = submissionInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Please check your submission fields.',
          details: parsed.error.flatten(),
        });
      }

      let photo: { mimeType: string; dataBase64: string } | null = null;
      if (parsed.data.photoDataUrl) {
        try {
          photo = parseDataUrlImage(parsed.data.photoDataUrl);
        } catch (imgErr: any) {
          return res.status(400).json({ error: imgErr.message || 'Invalid image upload.' });
        }
      }

      const [created] = await db
        .insert(submissions)
        .values({
          submissionType: parsed.data.submissionType,
          targetTempleId: parsed.data.targetTempleId ?? null,
          targetEventId: parsed.data.targetEventId ?? null,
          submitterName: parsed.data.submitterName,
          submitterContact: parsed.data.submitterContact ?? null,
          payloadJson: JSON.stringify(parsed.data.payload),
          photoMimeType: photo?.mimeType ?? null,
          photoDataBase64: photo?.dataBase64 ?? null,
          status: 'pending',
        })
        .returning({
          id: submissions.id,
          status: submissions.status,
          createdAt: submissions.createdAt,
        });

      return res.status(201).json({
        id: created.id,
        status: created.status,
        message: 'Thank you. Your contribution has been queued for administrator verification.',
      });
    } catch (error) {
      console.error('POST /api/submissions failed:', error);
      return res.status(500).json({ error: 'Unable to save submission right now.' });
    }
  });

  // =========================================================================
  // ADMIN ROUTES (Firebase ID Token + Admin Role Verified)
  // =========================================================================
  app.post('/api/admin/temples', requireAdmin, withSeed, async (req: AuthRequest, res) => {
    try {
      const parsed = templeInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid temple data.', details: parsed.error.flatten() });
      }
      const data = parsed.data;
      const baseSlug = slugify(data.name) || `temple-${Date.now()}`;
      const uniqueSlug = `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`;

      const [created] = await db
        .insert(temples)
        .values({
          slug: uniqueSlug,
          name: data.name,
          categoryId: data.categoryId,
          mainDeity: data.mainDeity || null,
          address: data.address || null,
          villageTown: data.villageTown || null,
          taluk: data.taluk,
          latitude: data.latitude,
          longitude: data.longitude,
          contactInfo: data.contactInfo || null,
          historicalBackground: data.historicalBackground || null,
          culturalSignificance: data.culturalSignificance || null,
          architecture: data.architecture || null,
          rituals: data.rituals || null,
          annualFestivals: data.annualFestivals || null,
          timings: data.timings || null,
          specialPoojas: data.specialPoojas || null,
          imageUrl: data.imageUrl?.startsWith('/api/media/') || data.imageUrl?.startsWith('/src/assets/')
            ? data.imageUrl
            : sanitizeOptionalUrl(data.imageUrl),
          verificationStatus: data.verificationStatus,
          sourceName: data.sourceName || 'Administrator Entry',
          sourceUrl: sanitizeOptionalUrl(data.sourceUrl),
          lastVerifiedAt:
            data.verificationStatus === 'verified'
              ? data.lastVerifiedAt || new Date().toISOString().slice(0, 10)
              : data.lastVerifiedAt || null,
          isFeatured: data.isFeatured,
        })
        .returning();

      return res.status(201).json(created);
    } catch (error) {
      console.error('POST /api/admin/temples failed:', error);
      return res.status(500).json({ error: 'Failed to create temple record.' });
    }
  });

  app.put('/api/admin/temples/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid temple ID.' });
      }
      const parsed = templeInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid temple data.', details: parsed.error.flatten() });
      }
      const data = parsed.data;

      const [updated] = await db
        .update(temples)
        .set({
          name: data.name,
          categoryId: data.categoryId,
          mainDeity: data.mainDeity || null,
          address: data.address || null,
          villageTown: data.villageTown || null,
          taluk: data.taluk,
          latitude: data.latitude,
          longitude: data.longitude,
          contactInfo: data.contactInfo || null,
          historicalBackground: data.historicalBackground || null,
          culturalSignificance: data.culturalSignificance || null,
          architecture: data.architecture || null,
          rituals: data.rituals || null,
          annualFestivals: data.annualFestivals || null,
          timings: data.timings || null,
          specialPoojas: data.specialPoojas || null,
          imageUrl:
            data.imageUrl?.startsWith('/api/media/') || data.imageUrl?.startsWith('/src/assets/')
              ? data.imageUrl
              : sanitizeOptionalUrl(data.imageUrl),
          verificationStatus: data.verificationStatus,
          sourceName: data.sourceName || null,
          sourceUrl: sanitizeOptionalUrl(data.sourceUrl),
          lastVerifiedAt: data.lastVerifiedAt || new Date().toISOString().slice(0, 10),
          isFeatured: data.isFeatured,
          updatedAt: new Date(),
        })
        .where(eq(temples.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ error: 'Temple not found.' });
      }
      return res.json(updated);
    } catch (error) {
      console.error('PUT /api/admin/temples/:id failed:', error);
      return res.status(500).json({ error: 'Failed to update temple.' });
    }
  });

  app.delete('/api/admin/temples/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid temple ID.' });
      }
      const deleted = await db.delete(temples).where(eq(temples.id, id)).returning({ id: temples.id });
      if (deleted.length === 0) {
        return res.status(404).json({ error: 'Temple not found.' });
      }
      return res.json({ deletedId: id });
    } catch (error) {
      console.error('DELETE /api/admin/temples/:id failed:', error);
      return res.status(500).json({ error: 'Failed to delete temple.' });
    }
  });

  app.post('/api/admin/temples/:id/media', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const templeId = Number(req.params.id);
      if (!Number.isInteger(templeId) || templeId <= 0) {
        return res.status(400).json({ error: 'Invalid temple ID.' });
      }

      const schema = z.object({
        mediaType: z.enum(['temple', 'festival', 'historical']).default('temple'),
        caption: z.string().trim().max(300).optional().nullable(),
        attribution: z.string().trim().max(200).optional().nullable(),
        photoDataUrl: z.string().min(20),
        setAsPrimary: z.boolean().optional().default(false),
      });

      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Please provide a valid image file and caption.' });
      }

      let photo: { mimeType: string; dataBase64: string } | null = null;
      try {
        photo = parseDataUrlImage(parsed.data.photoDataUrl);
      } catch (imgErr: any) {
        return res.status(400).json({ error: imgErr.message });
      }
      if (!photo) {
        return res.status(400).json({ error: 'Invalid image payload.' });
      }

      const [created] = await db
        .insert(templeMedia)
        .values({
          templeId,
          mediaType: parsed.data.mediaType,
          caption: parsed.data.caption || null,
          attribution: parsed.data.attribution || 'Administrator Upload',
          mimeType: photo.mimeType,
          dataBase64: photo.dataBase64,
        })
        .returning({ id: templeMedia.id, mediaType: templeMedia.mediaType, caption: templeMedia.caption });

      const servedUrl = `/api/media/${created.id}`;
      if (parsed.data.setAsPrimary) {
        await db.update(temples).set({ imageUrl: servedUrl, updatedAt: new Date() }).where(eq(temples.id, templeId));
      }

      return res.status(201).json({ ...created, imageUrl: servedUrl });
    } catch (error) {
      console.error('POST /api/admin/temples/:id/media failed:', error);
      return res.status(500).json({ error: 'Failed to upload temple photograph.' });
    }
  });

  app.delete('/api/admin/media/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid media ID.' });
      }
      await db.delete(templeMedia).where(eq(templeMedia.id, id));
      return res.json({ deletedId: id });
    } catch (error) {
      console.error('DELETE /api/admin/media/:id failed:', error);
      return res.status(500).json({ error: 'Failed to delete photograph.' });
    }
  });

  app.post('/api/admin/events', requireAdmin, withSeed, async (req: AuthRequest, res) => {
    try {
      const parsed = eventInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid event details.', details: parsed.error.flatten() });
      }
      const d = parsed.data;
      if (d.endDate < d.startDate) {
        return res.status(400).json({ error: 'End date cannot precede start date.' });
      }

      const [created] = await db
        .insert(events)
        .values({
          templeId: d.templeId ?? null,
          title: d.title,
          category: d.category,
          startDate: d.startDate,
          endDate: d.endDate,
          startTime: d.startTime || null,
          endTime: d.endTime || null,
          description: d.description || null,
          location: d.location,
          taluk: d.taluk,
          posterUrl:
            d.posterUrl?.startsWith('/api/media/') || d.posterUrl?.startsWith('/src/assets/')
              ? d.posterUrl
              : sanitizeOptionalUrl(d.posterUrl),
          verificationStatus: d.verificationStatus,
          sourceName: d.sourceName || 'Administrator Verified Schedule',
          sourceUrl: sanitizeOptionalUrl(d.sourceUrl),
          lastVerifiedAt: d.lastVerifiedAt || new Date().toISOString().slice(0, 10),
          dateVariabilityNote:
            d.dateVariabilityNote ||
            'Festival dates follow the coastal Karnataka Panchanga and vary annually. Confirm exact timings with the temple office.',
        })
        .returning();

      return res.status(201).json({
        ...created,
        status: computeEventStatus(created.startDate, created.endDate, created.startTime, created.endTime),
      });
    } catch (error) {
      console.error('POST /api/admin/events failed:', error);
      return res.status(500).json({ error: 'Failed to create event.' });
    }
  });

  app.put('/api/admin/events/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid event ID.' });
      }
      const parsed = eventInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid event details.', details: parsed.error.flatten() });
      }
      const d = parsed.data;
      if (d.endDate < d.startDate) {
        return res.status(400).json({ error: 'End date cannot precede start date.' });
      }

      const [updated] = await db
        .update(events)
        .set({
          templeId: d.templeId ?? null,
          title: d.title,
          category: d.category,
          startDate: d.startDate,
          endDate: d.endDate,
          startTime: d.startTime || null,
          endTime: d.endTime || null,
          description: d.description || null,
          location: d.location,
          taluk: d.taluk,
          posterUrl:
            d.posterUrl?.startsWith('/api/media/') || d.posterUrl?.startsWith('/src/assets/')
              ? d.posterUrl
              : sanitizeOptionalUrl(d.posterUrl),
          verificationStatus: d.verificationStatus,
          sourceName: d.sourceName || null,
          sourceUrl: sanitizeOptionalUrl(d.sourceUrl),
          lastVerifiedAt: d.lastVerifiedAt || new Date().toISOString().slice(0, 10),
          dateVariabilityNote: d.dateVariabilityNote || null,
          updatedAt: new Date(),
        })
        .where(eq(events.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ error: 'Event not found.' });
      }
      return res.json({
        ...updated,
        status: computeEventStatus(updated.startDate, updated.endDate, updated.startTime, updated.endTime),
      });
    } catch (error) {
      console.error('PUT /api/admin/events/:id failed:', error);
      return res.status(500).json({ error: 'Failed to update event.' });
    }
  });

  app.delete('/api/admin/events/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid event ID.' });
      }
      await db.delete(events).where(eq(events.id, id));
      return res.json({ deletedId: id });
    } catch (error) {
      console.error('DELETE /api/admin/events/:id failed:', error);
      return res.status(500).json({ error: 'Failed to delete event.' });
    }
  });

  app.post('/api/admin/categories', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const parsed = categoryInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid category data.' });
      }
      const slug = slugify(parsed.data.name) || `category-${Date.now()}`;
      const [created] = await db
        .insert(categories)
        .values({
          slug,
          name: parsed.data.name,
          description: parsed.data.description || null,
          markerColor: parsed.data.markerColor,
          iconKey: parsed.data.iconKey,
          sortOrder: parsed.data.sortOrder,
        })
        .returning();
      return res.status(201).json(created);
    } catch (error) {
      console.error('POST /api/admin/categories failed:', error);
      return res.status(500).json({ error: 'Failed to add category. Name may already exist.' });
    }
  });

  app.put('/api/admin/categories/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid category ID.' });
      }
      const parsed = categoryInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid category data.' });
      }
      const [updated] = await db
        .update(categories)
        .set({
          name: parsed.data.name,
          description: parsed.data.description || null,
          markerColor: parsed.data.markerColor,
          iconKey: parsed.data.iconKey,
          sortOrder: parsed.data.sortOrder,
        })
        .where(eq(categories.id, id))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Category not found.' });
      return res.json(updated);
    } catch (error) {
      console.error('PUT /api/admin/categories/:id failed:', error);
      return res.status(500).json({ error: 'Failed to update category.' });
    }
  });

  // Submissions Review Queue
  app.get('/api/admin/submissions', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';
      const rows = await db
        .select({
          id: submissions.id,
          submissionType: submissions.submissionType,
          targetTempleId: submissions.targetTempleId,
          targetEventId: submissions.targetEventId,
          submitterName: submissions.submitterName,
          submitterContact: submissions.submitterContact,
          payloadJson: submissions.payloadJson,
          photoMimeType: submissions.photoMimeType,
          status: submissions.status,
          adminNotes: submissions.adminNotes,
          reviewedByUid: submissions.reviewedByUid,
          reviewedAt: submissions.reviewedAt,
          createdAt: submissions.createdAt,
        })
        .from(submissions)
        .orderBy(desc(submissions.createdAt));

      const filtered = status === 'all' ? rows : rows.filter((r) => r.status === status);
      return res.json(
        filtered.map((r) => ({
          ...r,
          hasPhoto: Boolean(r.photoMimeType),
          photoUrl: r.photoMimeType ? `/api/admin/submissions/${r.id}/photo` : null,
        }))
      );
    } catch (error) {
      console.error('GET /api/admin/submissions failed:', error);
      return res.status(500).json({ error: 'Failed to load community submissions.' });
    }
  });

  app.get('/api/admin/submissions/:id/photo', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) return res.status(400).send('Invalid ID');
      const rows = await db
        .select({
          mimeType: submissions.photoMimeType,
          dataBase64: submissions.photoDataBase64,
        })
        .from(submissions)
        .where(eq(submissions.id, id))
        .limit(1);
      if (rows.length === 0 || !rows[0].mimeType || !rows[0].dataBase64) {
        return res.status(404).send('Not found');
      }
      res.setHeader('Content-Type', rows[0].mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.send(Buffer.from(rows[0].dataBase64, 'base64'));
    } catch {
      return res.status(500).send('Error loading submission photo');
    }
  });

  app.post('/api/admin/submissions/:id/review', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid submission ID.' });
      }
      const parsed = reviewSubmissionSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid review action.' });
      }

      const found = await db.select().from(submissions).where(eq(submissions.id, id)).limit(1);
      if (found.length === 0) {
        return res.status(404).json({ error: 'Submission not found.' });
      }
      const sub = found[0];
      if (sub.status !== 'pending') {
        return res.status(409).json({ error: 'This submission has already been reviewed.' });
      }

      const today = new Date().toISOString().slice(0, 10);
      let payload: Record<string, any> = {};
      try {
        payload = JSON.parse(sub.payloadJson);
      } catch {
        payload = {};
      }

      if (parsed.data.action === 'approve') {
        if (sub.submissionType === 'new_temple') {
          const allCats = await db.select().from(categories);
          const categoryId = Number(payload.categoryId) || allCats[0]?.id;
          const lat = Number(payload.latitude);
          const lng = Number(payload.longitude);
          if (payload.name && Number.isFinite(lat) && Number.isFinite(lng) && categoryId) {
            const slug = `${slugify(String(payload.name))}-${Math.floor(1000 + Math.random() * 9000)}`;
            const [insertedTemple] = await db
              .insert(temples)
              .values({
                slug,
                name: String(payload.name).trim(),
                categoryId,
                mainDeity: payload.mainDeity ? String(payload.mainDeity).trim() : null,
                address: payload.address ? String(payload.address).trim() : null,
                villageTown: payload.villageTown ? String(payload.villageTown).trim() : null,
                taluk:
                  typeof payload.taluk === 'string' && payload.taluk.trim()
                    ? payload.taluk.trim()
                    : 'Mangaluru',
                latitude: lat,
                longitude: lng,
                contactInfo: payload.contactInfo ? String(payload.contactInfo).trim() : null,
                historicalBackground: payload.historicalBackground
                  ? String(payload.historicalBackground).trim()
                  : null,
                timings: payload.timings ? String(payload.timings).trim() : null,
                verificationStatus: 'community_verified',
                sourceName: `Community Submission by ${sub.submitterName} (Admin Approved)`,
                sourceUrl: sanitizeOptionalUrl(payload.sourceUrl),
                lastVerifiedAt: today,
                isFeatured: false,
              })
              .returning();

            if (sub.photoMimeType && sub.photoDataBase64 && insertedTemple) {
              const [mediaRow] = await db
                .insert(templeMedia)
                .values({
                  templeId: insertedTemple.id,
                  mediaType: 'temple',
                  caption: payload.photoCaption ? String(payload.photoCaption) : insertedTemple.name,
                  attribution: `Contributed by ${sub.submitterName}`,
                  mimeType: sub.photoMimeType,
                  dataBase64: sub.photoDataBase64,
                })
                .returning({ id: templeMedia.id });

              await db
                .update(temples)
                .set({ imageUrl: `/api/media/${mediaRow.id}` })
                .where(eq(temples.id, insertedTemple.id));
            }
          }
        } else if (sub.submissionType === 'temple_edit' && sub.targetTempleId) {
          const patch: Record<string, any> = {
            lastVerifiedAt: today,
            updatedAt: new Date(),
          };
          const editableKeys = [
            'mainDeity',
            'address',
            'villageTown',
            'contactInfo',
            'historicalBackground',
            'culturalSignificance',
            'architecture',
            'rituals',
            'annualFestivals',
            'timings',
            'specialPoojas',
          ];
          for (const key of editableKeys) {
            if (typeof payload[key] === 'string' && payload[key].trim()) {
              patch[key] = payload[key].trim();
            }
          }
          await db.update(temples).set(patch).where(eq(temples.id, sub.targetTempleId));
        } else if (sub.submissionType === 'new_event') {
          if (payload.title && payload.startDate && payload.endDate && payload.location) {
            await db.insert(events).values({
              templeId: sub.targetTempleId ?? (Number(payload.templeId) || null),
              title: String(payload.title).trim(),
              category:
                typeof payload.category === 'string' && EVENT_CATEGORIES.includes(payload.category as any)
                  ? payload.category
                  : 'Annual Festivals',
              startDate: String(payload.startDate).slice(0, 10),
              endDate: String(payload.endDate).slice(0, 10),
              startTime: payload.startTime ? String(payload.startTime).slice(0, 10) : null,
              endTime: payload.endTime ? String(payload.endTime).slice(0, 10) : null,
              description: payload.description ? String(payload.description).trim() : null,
              location: String(payload.location).trim(),
              taluk:
                typeof payload.taluk === 'string' && payload.taluk.trim()
                  ? payload.taluk.trim()
                  : 'Mangaluru',
              verificationStatus: 'community_verified',
              sourceName: `Community Submission by ${sub.submitterName} (Admin Approved)`,
              sourceUrl: sanitizeOptionalUrl(payload.sourceUrl),
              lastVerifiedAt: today,
              dateVariabilityNote:
                'Community-reported festival date verified by admin. Dates follow the coastal Karnataka calendar and may change annually.',
            });
          }
        } else if (sub.submissionType === 'event_correction' && sub.targetEventId) {
          const patch: Record<string, any> = {
            lastVerifiedAt: today,
            updatedAt: new Date(),
          };
          if (typeof payload.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(payload.startDate)) {
            patch.startDate = payload.startDate;
          }
          if (typeof payload.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(payload.endDate)) {
            patch.endDate = payload.endDate;
          }
          if (typeof payload.startTime === 'string' && payload.startTime.trim()) {
            patch.startTime = payload.startTime.trim();
          }
          if (typeof payload.endTime === 'string' && payload.endTime.trim()) {
            patch.endTime = payload.endTime.trim();
          }
          if (typeof payload.description === 'string' && payload.description.trim()) {
            patch.description = payload.description.trim();
          }
          await db.update(events).set(patch).where(eq(events.id, sub.targetEventId));
        } else if (sub.submissionType === 'photo' && sub.targetTempleId && sub.photoMimeType && sub.photoDataBase64) {
          await db.insert(templeMedia).values({
            templeId: sub.targetTempleId,
            mediaType:
              payload.mediaType === 'festival' || payload.mediaType === 'historical'
                ? payload.mediaType
                : 'temple',
            caption: payload.caption ? String(payload.caption).trim() : null,
            attribution: `Contributed by ${sub.submitterName}`,
            mimeType: sub.photoMimeType,
            dataBase64: sub.photoDataBase64,
          });
        }
      }

      const [updated] = await db
        .update(submissions)
        .set({
          status: parsed.data.action === 'approve' ? 'approved' : 'rejected',
          adminNotes: parsed.data.adminNotes || null,
          reviewedByUid: req.user?.uid ?? null,
          reviewedAt: new Date(),
        })
        .where(eq(submissions.id, id))
        .returning({ id: submissions.id, status: submissions.status });

      return res.json(updated);
    } catch (error) {
      console.error('POST /api/admin/submissions/:id/review failed:', error);
      return res.status(500).json({ error: 'Failed to process submission review.' });
    }
  });

  // =========================================================================
  // OPENSTREETMAP / OVERPASS DISCOVERY (Admin Only — Unverified Draft Import)
  // =========================================================================
  app.get('/api/admin/osm/discover', requireAdmin, withSeed, async (req: AuthRequest, res) => {
    try {
      const requestedTaluk =
        typeof req.query.taluk === 'string' && req.query.taluk in TALUK_BBOXES
          ? req.query.taluk
          : 'Mangaluru';

      const existingRows = await db
        .select({ osmId: temples.osmId })
        .from(temples);
      const existingSet = new Set(existingRows.map((r) => r.osmId).filter((v): v is string => Boolean(v)));

      const result = await discoverOsmPlaces(requestedTaluk, existingSet, 40);
      return res.json({
        taluk: requestedTaluk,
        availableTaluks: DAKSHINA_KANNADA_TALUKS,
        ...result,
      });
    } catch (error: any) {
      console.error('GET /api/admin/osm/discover failed:', error);
      return res.status(502).json({
        error: error.message || 'OpenStreetMap discovery temporarily unavailable.',
      });
    }
  });

  app.post('/api/admin/osm/import', requireAdmin, withSeed, async (req: AuthRequest, res) => {
    try {
      const schema = z.object({
        items: z
          .array(
            z.object({
              osmId: z.string().trim().min(3).max(60),
              name: z.string().trim().min(2).max(180),
              latitude: z.number().min(11.5).max(14.5),
              longitude: z.number().min(74.0).max(76.5),
              address: z.string().nullable().optional(),
              villageTown: z.string().nullable().optional(),
              taluk: z.string().min(2).max(80),
              suggestedCategorySlug: z.string().min(2).max(80),
            })
          )
          .min(1)
          .max(25),
      });

      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid OSM import payload.' });
      }

      const allCats = await db.select().from(categories);
      const catBySlug = new Map(allCats.map((c) => [c.slug, c.id]));
      const fallbackCatId = allCats[0]?.id;
      if (!fallbackCatId) {
        return res.status(500).json({ error: 'No categories configured.' });
      }

      const osmIds = parsed.data.items.map((i) => i.osmId);
      const alreadyExisting = await db
        .select({ osmId: temples.osmId })
        .from(temples)
        .where(inArray(temples.osmId, osmIds));
      const existingSet = new Set(alreadyExisting.map((r) => r.osmId));

      const imported: number[] = [];
      for (const item of parsed.data.items) {
        if (existingSet.has(item.osmId)) continue;
        const slug = `${slugify(item.name) || 'site'}-${item.osmId.replace('/', '-')}`;
        const [inserted] = await db
          .insert(temples)
          .values({
            slug,
            name: item.name,
            categoryId: catBySlug.get(item.suggestedCategorySlug) ?? fallbackCatId,
            address: item.address || null,
            villageTown: item.villageTown || item.taluk,
            taluk: item.taluk,
            latitude: item.latitude,
            longitude: item.longitude,
            verificationStatus: 'unverified',
            sourceName: 'OpenStreetMap (Overpass API — Unverified Import)',
            sourceUrl: `https://www.openstreetmap.org/${item.osmId}`,
            lastVerifiedAt: null,
            osmId: item.osmId,
            isFeatured: false,
          })
          .onConflictDoNothing()
          .returning({ id: temples.id });

        if (inserted) imported.push(inserted.id);
      }

      return res.status(201).json({
        importedCount: imported.length,
        importedIds: imported,
      });
    } catch (error) {
      console.error('POST /api/admin/osm/import failed:', error);
      return res.status(500).json({ error: 'Failed to import OpenStreetMap entries.' });
    }
  });

  // =========================================================================
  // PUBLIC NEARBY LOCAL TEMPLE DISCOVERY (Bounded Coastal Karnataka Radius)
  // =========================================================================
  app.get('/api/osm/nearby', withSeed, async (req, res) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      const radiusKm = Number(req.query.radius ?? 5);

      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 8 || lat > 20 || lng < 72 || lng > 80) {
        return res.status(400).json({ error: 'Please provide valid regional latitude and longitude.' });
      }

      const existingRows = await db.select({ osmId: temples.osmId }).from(temples);
      const existingSet = new Set(
        existingRows.map((r) => r.osmId).filter((v): v is string => Boolean(v))
      );

      const result = await discoverOsmNearby(lat, lng, Number.isFinite(radiusKm) ? radiusKm : 5, existingSet, 35);
      return res.json(result);
    } catch (error: any) {
      console.error('GET /api/osm/nearby failed:', error);
      return res.status(502).json({
        error: error.message || 'Unable to scan nearby OpenStreetMap sites right now.',
      });
    }
  });

  // =========================================================================
  // PRIVATE PERSONAL CALENDAR NOTEPAD (Strictly Scoped to req.user.uid)
  // =========================================================================
  const personalNoteSchema = z.object({
    noteDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
    title: z.string().trim().min(1).max(180),
    noteType: z.enum(['payment', 'meeting', 'seva', 'reminder', 'personal']).default('personal'),
    amount: z.string().trim().max(60).optional().nullable(),
    content: z.string().trim().max(2500).optional().nullable(),
    templeId: z.coerce.number().int().positive().optional().nullable(),
  });

  app.get('/api/personal-notes', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Unauthorized' });

      const [rows, allTemples] = await Promise.all([
        db
          .select()
          .from(personalNotes)
          .where(eq(personalNotes.userUid, uid))
          .orderBy(asc(personalNotes.noteDate), desc(personalNotes.createdAt)),
        db.select({ id: temples.id, name: temples.name, slug: temples.slug }).from(temples),
      ]);

      const tMap = new Map(allTemples.map((t) => [t.id, t]));
      return res.json(
        rows.map((r) => {
          const t = r.templeId ? tMap.get(r.templeId) : undefined;
          return {
            id: r.id,
            noteDate: r.noteDate,
            title: r.title,
            noteType: r.noteType,
            amount: r.amount,
            content: r.content,
            templeId: r.templeId,
            templeName: t?.name ?? null,
            templeSlug: t?.slug ?? null,
            storageScope: 'cloud',
            createdAt: r.createdAt,
            updatedAt: r.updatedAt,
          };
        })
      );
    } catch (error) {
      console.error('GET /api/personal-notes failed:', error);
      return res.status(500).json({ error: 'Unable to load your personal notes.' });
    }
  });

  app.post('/api/personal-notes', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Unauthorized' });

      const parsed = personalNoteSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Please provide a valid date and note title.' });
      }
      const d = parsed.data;

      const [created] = await db
        .insert(personalNotes)
        .values({
          userUid: uid,
          noteDate: d.noteDate,
          title: d.title,
          noteType: d.noteType,
          amount: d.amount || null,
          content: d.content || null,
          templeId: d.templeId ?? null,
        })
        .returning();

      return res.status(201).json({ ...created, storageScope: 'cloud' });
    } catch (error) {
      console.error('POST /api/personal-notes failed:', error);
      return res.status(500).json({ error: 'Unable to save personal note.' });
    }
  });

  app.put('/api/personal-notes/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Unauthorized' });
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid note ID.' });
      }

      const parsed = personalNoteSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Please provide valid note details.' });
      }
      const d = parsed.data;

      const [updated] = await db
        .update(personalNotes)
        .set({
          noteDate: d.noteDate,
          title: d.title,
          noteType: d.noteType,
          amount: d.amount || null,
          content: d.content || null,
          templeId: d.templeId ?? null,
          updatedAt: new Date(),
        })
        .where(and(eq(personalNotes.id, id), eq(personalNotes.userUid, uid)))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Note not found.' });
      return res.json({ ...updated, storageScope: 'cloud' });
    } catch (error) {
      console.error('PUT /api/personal-notes/:id failed:', error);
      return res.status(500).json({ error: 'Unable to update personal note.' });
    }
  });

  app.delete('/api/personal-notes/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Unauthorized' });
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid note ID.' });
      }

      const deleted = await db
        .delete(personalNotes)
        .where(and(eq(personalNotes.id, id), eq(personalNotes.userUid, uid)))
        .returning({ id: personalNotes.id });

      if (deleted.length === 0) return res.status(404).json({ error: 'Note not found.' });
      return res.json({ deletedId: id });
    } catch (error) {
      console.error('DELETE /api/personal-notes/:id failed:', error);
      return res.status(500).json({ error: 'Unable to delete personal note.' });
    }
  });

  // =========================================================================
  // TEMPLE REPRESENTATIVE PORTAL (Authenticated & Temple-Scoped)
  // =========================================================================
  const repRegistrationSchema = z.object({
    templeId: z.coerce.number().int().positive(),
    fullName: z.string().trim().min(2).max(120),
    designation: z.string().trim().min(2).max(120),
    contactPhone: z.string().trim().max(40).optional().nullable(),
    verificationNote: z.string().trim().max(500).optional().nullable(),
  });

  const repEventSchema = z.object({
    templeId: z.coerce.number().int().positive(),
    title: z.string().trim().min(3).max(200),
    category: z.enum(EVENT_CATEGORIES),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be YYYY-MM-DD'),
    startTime: z.string().trim().max(10).optional().nullable(),
    endTime: z.string().trim().max(10).optional().nullable(),
    description: z.string().trim().max(3000).optional().nullable(),
    location: z.string().trim().max(260).optional().nullable(),
    posterUrl: z.string().trim().max(500).optional().nullable(),
    posterDataUrl: z.string().optional().nullable(),
    dateVariabilityNote: z.string().trim().max(400).optional().nullable(),
  });

  app.get('/api/representative/me', requireAuth, withSeed, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Unauthorized' });

      const [assignments, allTemples] = await Promise.all([
        db
          .select()
          .from(templeRepresentatives)
          .where(eq(templeRepresentatives.userUid, uid))
          .orderBy(desc(templeRepresentatives.createdAt)),
        db
          .select({ id: temples.id, name: temples.name, slug: temples.slug, taluk: temples.taluk })
          .from(temples),
      ]);

      const tMap = new Map(allTemples.map((t) => [t.id, t]));
      return res.json({
        isAdmin: req.dbUser?.role === 'admin',
        user: req.dbUser,
        assignments: assignments.map((a) => {
          const t = tMap.get(a.templeId);
          return {
            ...a,
            templeName: t?.name ?? null,
            templeSlug: t?.slug ?? null,
            templeTaluk: t?.taluk ?? null,
          };
        }),
      });
    } catch (error) {
      console.error('GET /api/representative/me failed:', error);
      return res.status(500).json({ error: 'Unable to load temple representative profile.' });
    }
  });

  app.post('/api/representative/register', requireAuth, withSeed, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Unauthorized' });

      const parsed = repRegistrationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Please select a temple and enter your full name and designation.',
        });
      }
      const d = parsed.data;

      const targetTemples = await db
        .select({ id: temples.id, name: temples.name, slug: temples.slug, taluk: temples.taluk })
        .from(temples)
        .where(eq(temples.id, d.templeId))
        .limit(1);

      if (targetTemples.length === 0) {
        return res.status(404).json({ error: 'Selected temple was not found.' });
      }
      const targetTemple = targetTemples[0];

      const existing = await db
        .select()
        .from(templeRepresentatives)
        .where(
          and(
            eq(templeRepresentatives.userUid, uid),
            eq(templeRepresentatives.templeId, d.templeId)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        if (existing[0].status === 'suspended') {
          return res.status(403).json({
            error: 'Your representative access for this temple has been suspended by an administrator.',
          });
        }
        const [updated] = await db
          .update(templeRepresentatives)
          .set({
            fullName: d.fullName,
            designation: d.designation,
            contactPhone: d.contactPhone || null,
            verificationNote: d.verificationNote || null,
            updatedAt: new Date(),
          })
          .where(eq(templeRepresentatives.id, existing[0].id))
          .returning();

        return res.json({
          ...updated,
          templeName: targetTemple.name,
          templeSlug: targetTemple.slug,
          templeTaluk: targetTemple.taluk,
        });
      }

      const isAdmin = req.dbUser?.role === 'admin';
      const [created] = await db
        .insert(templeRepresentatives)
        .values({
          userUid: uid,
          email: req.dbUser?.email || req.user?.email || '',
          fullName: d.fullName,
          designation: d.designation,
          contactPhone: d.contactPhone || null,
          verificationNote: d.verificationNote || null,
          templeId: d.templeId,
          status: 'active',
          verifiedByAdmin: isAdmin,
        })
        .returning();

      return res.status(201).json({
        ...created,
        templeName: targetTemple.name,
        templeSlug: targetTemple.slug,
        templeTaluk: targetTemple.taluk,
      });
    } catch (error) {
      console.error('POST /api/representative/register failed:', error);
      return res.status(500).json({ error: 'Unable to register as a temple representative.' });
    }
  });

  app.post('/api/representative/events', requireAuth, withSeed, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Unauthorized' });

      const parsed = repEventSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Please fill in all required event fields with valid dates.',
          details: parsed.error.flatten(),
        });
      }
      const d = parsed.data;
      if (d.endDate < d.startDate) {
        return res.status(400).json({ error: 'End date cannot be earlier than start date.' });
      }

      const isAdmin = req.dbUser?.role === 'admin';
      const repRows = await db
        .select()
        .from(templeRepresentatives)
        .where(
          and(
            eq(templeRepresentatives.userUid, uid),
            eq(templeRepresentatives.templeId, d.templeId)
          )
        )
        .limit(1);
      const rep = repRows[0] ?? null;

      if (!isAdmin) {
        if (!rep) {
          return res.status(403).json({
            error: 'Please register as a representative for this temple before posting events.',
          });
        }
        if (rep.status !== 'active') {
          return res.status(403).json({
            error: 'Your representative access for this temple is currently suspended.',
          });
        }
      }

      const targetTemples = await db
        .select()
        .from(temples)
        .where(eq(temples.id, d.templeId))
        .limit(1);
      if (targetTemples.length === 0) {
        return res.status(404).json({ error: 'Associated temple not found.' });
      }
      const temple = targetTemples[0];

      let resolvedPosterUrl: string | null =
        d.posterUrl?.startsWith('/api/media/') || d.posterUrl?.startsWith('/src/assets/')
          ? d.posterUrl
          : sanitizeOptionalUrl(d.posterUrl);

      if (d.posterDataUrl) {
        let photo: { mimeType: string; dataBase64: string } | null = null;
        try {
          photo = parseDataUrlImage(d.posterDataUrl);
        } catch (imgErr: any) {
          return res.status(400).json({ error: imgErr.message });
        }
        if (photo) {
          const [mediaRow] = await db
            .insert(templeMedia)
            .values({
              templeId: temple.id,
              mediaType: 'festival',
              caption: d.title,
              attribution: rep
                ? `${rep.fullName} (${rep.designation})`
                : req.dbUser?.displayName || 'Temple Representative',
              mimeType: photo.mimeType,
              dataBase64: photo.dataBase64,
            })
            .returning({ id: templeMedia.id });
          resolvedPosterUrl = `/api/media/${mediaRow.id}`;
        }
      }

      const authorName = rep
        ? `${rep.fullName} (${rep.designation})`
        : req.dbUser?.displayName || req.dbUser?.email || 'Directory Administrator';

      const [created] = await db
        .insert(events)
        .values({
          templeId: temple.id,
          title: d.title,
          category: d.category,
          startDate: d.startDate,
          endDate: d.endDate,
          startTime: d.startTime || null,
          endTime: d.endTime || null,
          description: d.description || null,
          location:
            d.location && d.location.trim()
              ? d.location.trim()
              : `${temple.name}, ${temple.villageTown || temple.taluk}`,
          taluk: temple.taluk,
          posterUrl: resolvedPosterUrl,
          verificationStatus: isAdmin || rep?.verifiedByAdmin ? 'verified' : 'community_verified',
          sourceName: rep
            ? `Temple Representative: ${rep.fullName} (${rep.designation})`
            : 'Temple Office / Directory Administrator',
          sourceUrl: null,
          lastVerifiedAt: new Date().toISOString().slice(0, 10),
          dateVariabilityNote:
            d.dateVariabilityNote ||
            'Published via the Temple Representative Portal. Timings and Panchanga dates are maintained directly by the temple office.',
          createdByUid: uid,
          createdByName: authorName,
        })
        .returning();

      return res.status(201).json({
        ...created,
        templeName: temple.name,
        templeSlug: temple.slug,
        templeLatitude: temple.latitude,
        templeLongitude: temple.longitude,
        status: computeEventStatus(created.startDate, created.endDate, created.startTime, created.endTime),
      });
    } catch (error) {
      console.error('POST /api/representative/events failed:', error);
      return res.status(500).json({ error: 'Unable to publish temple event.' });
    }
  });

  app.put('/api/representative/events/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Unauthorized' });

      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid event ID.' });
      }

      const existingRows = await db.select().from(events).where(eq(events.id, id)).limit(1);
      if (existingRows.length === 0) {
        return res.status(404).json({ error: 'Event not found.' });
      }
      const existing = existingRows[0];
      if (!existing.templeId) {
        return res.status(403).json({ error: 'This event is not linked to a managed temple.' });
      }

      const parsed = repEventSchema.safeParse({ ...req.body, templeId: existing.templeId });
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid event details.', details: parsed.error.flatten() });
      }
      const d = parsed.data;
      if (d.endDate < d.startDate) {
        return res.status(400).json({ error: 'End date cannot precede start date.' });
      }

      const isAdmin = req.dbUser?.role === 'admin';
      const repRows = await db
        .select()
        .from(templeRepresentatives)
        .where(
          and(
            eq(templeRepresentatives.userUid, uid),
            eq(templeRepresentatives.templeId, existing.templeId)
          )
        )
        .limit(1);
      const rep = repRows[0] ?? null;

      const canEdit =
        isAdmin ||
        (rep &&
          rep.status === 'active' &&
          (existing.createdByUid === uid || rep.verifiedByAdmin === true));

      if (!canEdit) {
        return res.status(403).json({
          error:
            'Forbidden: Only the event author, a verified representative for this temple, or an administrator can edit this event.',
        });
      }

      let resolvedPosterUrl = existing.posterUrl;
      if (d.posterDataUrl) {
        let photo: { mimeType: string; dataBase64: string } | null = null;
        try {
          photo = parseDataUrlImage(d.posterDataUrl);
        } catch (imgErr: any) {
          return res.status(400).json({ error: imgErr.message });
        }
        if (photo) {
          const [mediaRow] = await db
            .insert(templeMedia)
            .values({
              templeId: existing.templeId,
              mediaType: 'festival',
              caption: d.title,
              attribution: rep
                ? `${rep.fullName} (${rep.designation})`
                : req.dbUser?.displayName || 'Temple Representative',
              mimeType: photo.mimeType,
              dataBase64: photo.dataBase64,
            })
            .returning({ id: templeMedia.id });
          resolvedPosterUrl = `/api/media/${mediaRow.id}`;
        }
      } else if (d.posterUrl !== undefined) {
        resolvedPosterUrl =
          d.posterUrl?.startsWith('/api/media/') || d.posterUrl?.startsWith('/src/assets/')
            ? d.posterUrl
            : sanitizeOptionalUrl(d.posterUrl);
      }

      const [updated] = await db
        .update(events)
        .set({
          title: d.title,
          category: d.category,
          startDate: d.startDate,
          endDate: d.endDate,
          startTime: d.startTime || null,
          endTime: d.endTime || null,
          description: d.description || null,
          location: d.location && d.location.trim() ? d.location.trim() : existing.location,
          posterUrl: resolvedPosterUrl,
          dateVariabilityNote: d.dateVariabilityNote ?? existing.dateVariabilityNote,
          lastVerifiedAt: new Date().toISOString().slice(0, 10),
          updatedAt: new Date(),
        })
        .where(eq(events.id, id))
        .returning();

      return res.json({
        ...updated,
        status: computeEventStatus(updated.startDate, updated.endDate, updated.startTime, updated.endTime),
      });
    } catch (error) {
      console.error('PUT /api/representative/events/:id failed:', error);
      return res.status(500).json({ error: 'Unable to update temple event.' });
    }
  });

  app.delete('/api/representative/events/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Unauthorized' });

      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid event ID.' });
      }

      const existingRows = await db.select().from(events).where(eq(events.id, id)).limit(1);
      if (existingRows.length === 0) {
        return res.status(404).json({ error: 'Event not found.' });
      }
      const existing = existingRows[0];

      const isAdmin = req.dbUser?.role === 'admin';
      const repRows = existing.templeId
        ? await db
            .select()
            .from(templeRepresentatives)
            .where(
              and(
                eq(templeRepresentatives.userUid, uid),
                eq(templeRepresentatives.templeId, existing.templeId)
              )
            )
            .limit(1)
        : [];
      const rep = repRows[0] ?? null;

      const canDelete =
        isAdmin ||
        (rep &&
          rep.status === 'active' &&
          (existing.createdByUid === uid || rep.verifiedByAdmin === true));

      if (!canDelete) {
        return res.status(403).json({
          error:
            'Forbidden: Only the event author, a verified representative for this temple, or an administrator can delete this event.',
        });
      }

      await db.delete(events).where(eq(events.id, id));
      return res.json({ deletedId: id });
    } catch (error) {
      console.error('DELETE /api/representative/events/:id failed:', error);
      return res.status(500).json({ error: 'Unable to delete temple event.' });
    }
  });

  // Admin Management of Temple Representatives
  app.get('/api/admin/representatives', requireAdmin, async (_req: AuthRequest, res) => {
    try {
      const [rows, allTemples] = await Promise.all([
        db.select().from(templeRepresentatives).orderBy(desc(templeRepresentatives.createdAt)),
        db
          .select({ id: temples.id, name: temples.name, slug: temples.slug, taluk: temples.taluk })
          .from(temples),
      ]);
      const tMap = new Map(allTemples.map((t) => [t.id, t]));
      return res.json(
        rows.map((r) => {
          const t = tMap.get(r.templeId);
          return {
            ...r,
            templeName: t?.name ?? null,
            templeSlug: t?.slug ?? null,
            templeTaluk: t?.taluk ?? null,
          };
        })
      );
    } catch (error) {
      console.error('GET /api/admin/representatives failed:', error);
      return res.status(500).json({ error: 'Unable to load temple representatives.' });
    }
  });

  app.put('/api/admin/representatives/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid representative ID.' });
      }
      const schema = z.object({
        status: z.enum(['active', 'suspended']).optional(),
        verifiedByAdmin: z.boolean().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid update values.' });
      }

      const patch: Record<string, any> = { updatedAt: new Date() };
      if (parsed.data.status !== undefined) patch.status = parsed.data.status;
      if (parsed.data.verifiedByAdmin !== undefined) {
        patch.verifiedByAdmin = parsed.data.verifiedByAdmin;
      }

      const [updated] = await db
        .update(templeRepresentatives)
        .set(patch)
        .where(eq(templeRepresentatives.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Representative record not found.' });
      return res.json(updated);
    } catch (error) {
      console.error('PUT /api/admin/representatives/:id failed:', error);
      return res.status(500).json({ error: 'Unable to update representative status.' });
    }
  });

  app.delete('/api/admin/representatives/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid representative ID.' });
      }
      await db.delete(templeRepresentatives).where(eq(templeRepresentatives.id, id));
      return res.json({ deletedId: id });
    } catch (error) {
      console.error('DELETE /api/admin/representatives/:id failed:', error);
      return res.status(500).json({ error: 'Unable to remove representative.' });
    }
  });

  return app;
}

async function startServer() {
  const app = await createApp();
  const PORT = Number(process.env.PORT) || 3000;

  // =========================================================================
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC ASSETS
  // =========================================================================
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tulunadu Devasthana Directory running on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.NETLIFY && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
  startServer();
}
