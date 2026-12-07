import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('contributor'), // 'admin' | 'contributor'
  createdAt: timestamp('created_at').defaultNow(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  markerColor: text('marker_color').notNull().default('#7C1D26'),
  iconKey: text('icon_key').notNull().default('landmark'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const temples = pgTable('temples', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  categoryId: integer('category_id')
    .references(() => categories.id)
    .notNull(),
  mainDeity: text('main_deity'),
  address: text('address'),
  villageTown: text('village_town'),
  taluk: text('taluk').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  contactInfo: text('contact_info'),
  historicalBackground: text('historical_background'),
  culturalSignificance: text('cultural_significance'),
  architecture: text('architecture'),
  rituals: text('rituals'),
  annualFestivals: text('annual_festivals'),
  timings: text('timings'),
  specialPoojas: text('special_poojas'),
  imageUrl: text('image_url'),
  verificationStatus: text('verification_status').notNull().default('unverified'), // 'verified' | 'unverified' | 'community_verified'
  sourceName: text('source_name'),
  sourceUrl: text('source_url'),
  lastVerifiedAt: text('last_verified_at'), // YYYY-MM-DD
  osmId: text('osm_id').unique(),
  isFeatured: boolean('is_featured').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const templeMedia = pgTable('temple_media', {
  id: serial('id').primaryKey(),
  templeId: integer('temple_id').references(() => temples.id, { onDelete: 'cascade' }),
  eventId: integer('event_id'),
  mediaType: text('media_type').notNull().default('temple'), // 'temple' | 'festival' | 'historical'
  caption: text('caption'),
  attribution: text('attribution'),
  imageUrl: text('image_url'),
  mimeType: text('mime_type'),
  dataBase64: text('data_base64'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  templeId: integer('temple_id').references(() => temples.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  category: text('category').notNull(),
  startDate: text('start_date').notNull(), // YYYY-MM-DD
  endDate: text('end_date').notNull(), // YYYY-MM-DD
  startTime: text('start_time'), // HH:mm
  endTime: text('end_time'), // HH:mm
  description: text('description'),
  location: text('location').notNull(),
  taluk: text('taluk').notNull(),
  posterUrl: text('poster_url'),
  verificationStatus: text('verification_status').notNull().default('verified'), // 'verified' | 'unverified' | 'community_verified'
  sourceName: text('source_name'),
  sourceUrl: text('source_url'),
  lastVerifiedAt: text('last_verified_at'), // YYYY-MM-DD
  dateVariabilityNote: text('date_variability_note'),
  createdByUid: text('created_by_uid'),
  createdByName: text('created_by_name'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const submissions = pgTable('submissions', {
  id: serial('id').primaryKey(),
  submissionType: text('submission_type').notNull(), // 'new_temple' | 'temple_edit' | 'new_event' | 'event_correction' | 'photo'
  targetTempleId: integer('target_temple_id').references(() => temples.id, { onDelete: 'set null' }),
  targetEventId: integer('target_event_id').references(() => events.id, { onDelete: 'set null' }),
  submitterName: text('submitter_name').notNull(),
  submitterContact: text('submitter_contact'),
  payloadJson: text('payload_json').notNull(),
  photoMimeType: text('photo_mime_type'),
  photoDataBase64: text('photo_data_base64'),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  adminNotes: text('admin_notes'),
  reviewedByUid: text('reviewed_by_uid'),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const personalNotes = pgTable('personal_notes', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').notNull(),
  noteDate: text('note_date').notNull(), // YYYY-MM-DD
  title: text('title').notNull(),
  noteType: text('note_type').notNull().default('personal'), // 'payment' | 'meeting' | 'seva' | 'reminder' | 'personal'
  amount: text('amount'),
  content: text('content'),
  templeId: integer('temple_id').references(() => temples.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const templeRepresentatives = pgTable('temple_representatives', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').notNull(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  designation: text('designation').notNull(), // e.g., Trustee, Archaka, Committee Secretary
  contactPhone: text('contact_phone'),
  verificationNote: text('verification_note'),
  templeId: integer('temple_id')
    .references(() => temples.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status').notNull().default('active'), // 'active' | 'suspended'
  verifiedByAdmin: boolean('verified_by_admin').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const categoriesRelations = relations(categories, ({ many }) => ({
  temples: many(temples),
}));

export const templesRelations = relations(temples, ({ one, many }) => ({
  category: one(categories, {
    fields: [temples.categoryId],
    references: [categories.id],
  }),
  media: many(templeMedia),
  events: many(events),
  personalNotes: many(personalNotes),
  representatives: many(templeRepresentatives),
}));

export const templeMediaRelations = relations(templeMedia, ({ one }) => ({
  temple: one(temples, {
    fields: [templeMedia.templeId],
    references: [temples.id],
  }),
}));

export const eventsRelations = relations(events, ({ one }) => ({
  temple: one(temples, {
    fields: [events.templeId],
    references: [temples.id],
  }),
}));

export const personalNotesRelations = relations(personalNotes, ({ one }) => ({
  temple: one(temples, {
    fields: [personalNotes.templeId],
    references: [temples.id],
  }),
}));

export const templeRepresentativesRelations = relations(templeRepresentatives, ({ one }) => ({
  temple: one(temples, {
    fields: [templeRepresentatives.templeId],
    references: [temples.id],
  }),
}));
