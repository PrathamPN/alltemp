import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  createPersonalNoteApi,
  deletePersonalNoteApi,
  fetchPersonalNotes,
  updatePersonalNoteApi,
} from '../lib/api';
import type { PersonalNoteRecord, TempleRecord } from '../types/directory';

const LOCAL_STORAGE_KEY = 'tulunadu_private_calendar_notes_v1';

function readLocalNotes(): PersonalNoteRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalNotes(notes: PersonalNoteRecord[]) {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // ignore quota errors
  }
}

export interface NoteDraftInput {
  noteDate: string;
  title: string;
  noteType: string;
  amount?: string | null;
  content?: string | null;
  templeId?: number | null;
}

export function usePersonalNotes(temples: TempleRecord[] = []) {
  const { firebaseUser, getIdToken } = useAuth();
  const [notes, setNotes] = useState<PersonalNoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const enrichWithTemple = useCallback(
    (list: PersonalNoteRecord[]): PersonalNoteRecord[] => {
      if (temples.length === 0) return list;
      const map = new Map(temples.map((t) => [t.id, t]));
      return list.map((n) => {
        const host = n.templeId ? map.get(n.templeId) : undefined;
        return {
          ...n,
          templeName: n.templeName ?? host?.name ?? null,
          templeSlug: n.templeSlug ?? host?.slug ?? null,
        };
      });
    },
    [temples]
  );

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!firebaseUser) {
      setNotes(enrichWithTemple(readLocalNotes()));
      setLoading(false);
      return;
    }

    try {
      const token = await getIdToken();
      if (!token) {
        setNotes(enrichWithTemple(readLocalNotes()));
        setLoading(false);
        return;
      }
      const cloudNotes = await fetchPersonalNotes(token);
      setNotes(enrichWithTemple(cloudNotes));
    } catch (err: any) {
      setError(err.message || 'Could not load cloud notes.');
      setNotes(enrichWithTemple(readLocalNotes()));
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, getIdToken, enrichWithTemple]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const addNote = useCallback(
    async (input: NoteDraftInput) => {
      setError(null);
      if (firebaseUser) {
        const token = await getIdToken();
        if (token) {
          await createPersonalNoteApi(token, input);
          await loadNotes();
          return;
        }
      }

      const existing = readLocalNotes();
      const host = input.templeId ? temples.find((t) => t.id === input.templeId) : undefined;
      const created: PersonalNoteRecord = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        noteDate: input.noteDate,
        title: input.title.trim(),
        noteType: input.noteType || 'personal',
        amount: input.amount?.trim() || null,
        content: input.content?.trim() || null,
        templeId: input.templeId ?? null,
        templeName: host?.name ?? null,
        templeSlug: host?.slug ?? null,
        storageScope: 'local',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const next = [...existing, created].sort((a, b) => a.noteDate.localeCompare(b.noteDate));
      writeLocalNotes(next);
      setNotes(enrichWithTemple(next));
    },
    [firebaseUser, getIdToken, loadNotes, temples, enrichWithTemple]
  );

  const editNote = useCallback(
    async (id: string | number, input: NoteDraftInput) => {
      setError(null);
      if (firebaseUser && typeof id === 'number') {
        const token = await getIdToken();
        if (token) {
          await updatePersonalNoteApi(token, id, input);
          await loadNotes();
          return;
        }
      }

      const existing = readLocalNotes();
      const host = input.templeId ? temples.find((t) => t.id === input.templeId) : undefined;
      const next = existing.map((n) =>
        String(n.id) === String(id)
          ? {
              ...n,
              noteDate: input.noteDate,
              title: input.title.trim(),
              noteType: input.noteType || 'personal',
              amount: input.amount?.trim() || null,
              content: input.content?.trim() || null,
              templeId: input.templeId ?? null,
              templeName: host?.name ?? null,
              templeSlug: host?.slug ?? null,
              updatedAt: new Date().toISOString(),
            }
          : n
      );
      writeLocalNotes(next);
      setNotes(enrichWithTemple(next));
    },
    [firebaseUser, getIdToken, loadNotes, temples, enrichWithTemple]
  );

  const removeNote = useCallback(
    async (id: string | number) => {
      setError(null);
      if (firebaseUser && typeof id === 'number') {
        const token = await getIdToken();
        if (token) {
          await deletePersonalNoteApi(token, id);
          await loadNotes();
          return;
        }
      }

      const next = readLocalNotes().filter((n) => String(n.id) !== String(id));
      writeLocalNotes(next);
      setNotes(enrichWithTemple(next));
    },
    [firebaseUser, getIdToken, loadNotes, enrichWithTemple]
  );

  return {
    notes,
    loading,
    error,
    isCloudSynced: Boolean(firebaseUser),
    addNote,
    editNote,
    removeNote,
    reloadNotes: loadNotes,
  };
}
