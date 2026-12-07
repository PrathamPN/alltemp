import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  ExternalLink,
  Info,
  Lock,
  MapPin,
  Navigation,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { fetchEvents, fetchTemples } from '../lib/api';
import {
  DAKSHINA_KANNADA_TALUKS,
  EVENT_CATEGORIES,
  EventRecord,
  EventStatus,
  formatVerificationLabel,
  googleMapsDirectionsUrl,
  PERSONAL_NOTE_TYPES,
  PersonalNoteRecord,
  safeExternalUrl,
  TempleRecord,
} from '../types/directory';
import { HeritageImage } from '../components/HeritageImage';
import { usePersonalNotes } from '../hooks/usePersonalNotes';
import { useAuth } from '../context/AuthContext';

type CalendarViewMode = 'month' | 'week' | 'agenda' | 'list' | 'combined';

function statusMeta(status: EventStatus) {
  switch (status) {
    case 'ongoing':
      return {
        label: 'Ongoing Now',
        textClass: 'text-[#1F6B48]',
        barClass: 'bg-[#1F6B48] text-white',
      };
    case 'upcoming':
      return {
        label: 'Yet to Happen',
        textClass: 'text-[#8A4B16]',
        barClass: 'bg-[#7C1D26] text-[#FAF7F2]',
      };
    default:
      return {
        label: 'Recently Happened',
        textClass: 'text-[#6B625B]',
        barClass: 'bg-[#D8CCBA] text-[#1E1815]',
      };
  }
}

function noteTypeLabel(type: string): string {
  const found = PERSONAL_NOTE_TYPES.find((t) => t.id === type);
  return found ? found.label : 'General Note';
}

function eventOccursOnDate(ev: EventRecord, isoDate: string): boolean {
  return isoDate >= ev.startDate && isoDate <= ev.endDate;
}

export function EventsCalendarPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialEventId = searchParams.get('event');
  const initialTempleId = searchParams.get('templeId') || 'all';

  const { signInWithGoogle } = useAuth();

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [selectedDateIso, setSelectedDateIso] = useState<string>(() =>
    format(new Date(), 'yyyy-MM-dd')
  );

  const [events, setEvents] = useState<EventRecord[]>([]);
  const [temples, setTemples] = useState<TempleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [talukFilter, setTalukFilter] = useState('all');
  const [templeFilter, setTempleFilter] = useState(initialTempleId);
  const [statusFilter, setStatusFilter] = useState<'all' | EventStatus>('all');
  const [activeEvent, setActiveEvent] = useState<EventRecord | null>(null);

  // Personal Private Notepad hook
  const {
    notes,
    error: notesError,
    isCloudSynced,
    addNote,
    editNote,
    removeNote,
  } = usePersonalNotes(temples);

  // Notepad form state
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | number | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteType, setNoteType] = useState<string>('payment');
  const [noteAmount, setNoteAmount] = useState('');
  const [noteTempleId, setNoteTempleId] = useState<string>('');
  const [noteContent, setNoteContent] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteFormError, setNoteFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchEvents(), fetchTemples({ sort: 'name' })])
      .then(([evs, temps]) => {
        if (!active) return;
        setEvents(evs);
        setTemples(temps);

        if (initialEventId && /^\d+$/.test(initialEventId)) {
          const found = evs.find((e) => e.id === Number(initialEventId));
          if (found) {
            setActiveEvent(found);
            setSelectedDateIso(found.startDate);
            const parsed = parseISO(found.startDate);
            if (!Number.isNaN(parsed.getTime())) setCurrentDate(parsed);
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load temple events.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialEventId]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
      if (talukFilter !== 'all' && ev.taluk.toLowerCase() !== talukFilter.toLowerCase()) {
        return false;
      }
      if (templeFilter !== 'all' && String(ev.templeId ?? '') !== templeFilter) return false;
      if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
      if (q) {
        const hay = [ev.title, ev.category, ev.location, ev.taluk, ev.templeName, ev.description]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, categoryFilter, talukFilter, templeFilter, statusFilter, search]);

  // Selected temple overview (when pressing/selecting any temple)
  const selectedTemple = useMemo(() => {
    if (templeFilter === 'all') return null;
    return temples.find((t) => String(t.id) === templeFilter) ?? null;
  }, [temples, templeFilter]);

  const selectedTempleEventGroups = useMemo(() => {
    if (!selectedTemple) return null;
    const allForTemple = events.filter((ev) => ev.templeId === selectedTemple.id);
    const ongoing = allForTemple
      .filter((ev) => ev.status === 'ongoing')
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    const upcoming = allForTemple
      .filter((ev) => ev.status === 'upcoming')
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    const past = allForTemple
      .filter((ev) => ev.status === 'past')
      .sort((a, b) => b.endDate.localeCompare(a.endDate));
    return { total: allForTemple.length, ongoing, upcoming, past };
  }, [selectedTemple, events]);

  // Index personal notes by date for O(1) lookup across month/week/list views
  const notesByDate = useMemo(() => {
    const map = new Map<string, PersonalNoteRecord[]>();
    for (const n of notes) {
      const list = map.get(n.noteDate) ?? [];
      list.push(n);
      map.set(n.noteDate, list);
    }
    return map;
  }, [notes]);

  const selectedDayEvents = useMemo(
    () => filteredEvents.filter((ev) => eventOccursOnDate(ev, selectedDateIso)),
    [filteredEvents, selectedDateIso]
  );

  const selectedDayNotes = useMemo(
    () => notesByDate.get(selectedDateIso) ?? [],
    [notesByDate, selectedDateIso]
  );

  // Unified Festivals + Personal Notepad Rows by Date (for the dedicated column & overview)
  const combinedScheduleRows = useMemo(() => {
    const dateSet = new Set<string>();
    for (const ev of filteredEvents) {
      dateSet.add(ev.startDate);
    }
    for (const n of notes) {
      if (templeFilter !== 'all' && n.templeId && String(n.templeId) !== templeFilter) {
        continue;
      }
      dateSet.add(n.noteDate);
    }

    const sortedDates = Array.from(dateSet).sort((a, b) => a.localeCompare(b));
    return sortedDates.map((iso) => {
      const dayFestivals = filteredEvents.filter((ev) => ev.startDate === iso);
      const dayNotes = (notesByDate.get(iso) ?? []).filter(
        (n) => templeFilter === 'all' || !n.templeId || String(n.templeId) === templeFilter
      );
      return {
        dateIso: iso,
        festivals: dayFestivals,
        personalNotes: dayNotes,
      };
    });
  }, [filteredEvents, notes, notesByDate, templeFilter]);

  // Month grid cells
  const monthDays = useMemo(() => {
    const mStart = startOfMonth(currentDate);
    const mEnd = endOfMonth(currentDate);
    const gridStart = startOfWeek(mStart, { weekStartsOn: 0 });
    const gridEnd = endOfWeek(mEnd, { weekStartsOn: 0 });
    const days: Date[] = [];
    let cursor = gridStart;
    while (cursor <= gridEnd) {
      days.push(cursor);
      cursor = addDays(cursor, 1);
    }
    return days;
  }, [currentDate]);

  // Week view days
  const weekDays = useMemo(() => {
    const wStart = startOfWeek(currentDate, { weekStartsOn: 0 });
    return Array.from({ length: 7 }, (_, i) => addDays(wStart, i));
  }, [currentDate]);

  // Agenda grouped by month
  const agendaGroups = useMemo(() => {
    const sorted = [...filteredEvents].sort((a, b) => a.startDate.localeCompare(b.startDate));
    const map = new Map<string, EventRecord[]>();
    for (const ev of sorted) {
      const monthKey = ev.startDate.slice(0, 7);
      const list = map.get(monthKey) ?? [];
      list.push(ev);
      map.set(monthKey, list);
    }
    return Array.from(map.entries());
  }, [filteredEvents]);

  const handleSelectTemple = (templeId: string) => {
    setTempleFilter(templeId);
    const next = new URLSearchParams(searchParams);
    if (templeId === 'all') {
      next.delete('templeId');
    } else {
      next.set('templeId', templeId);
    }
    setSearchParams(next, { replace: true });
  };

  const handleOpenEvent = (ev: EventRecord) => {
    setActiveEvent(ev);
    const next = new URLSearchParams(searchParams);
    next.set('event', String(ev.id));
    setSearchParams(next, { replace: true });
  };

  const handleCloseEvent = () => {
    setActiveEvent(null);
    const next = new URLSearchParams(searchParams);
    next.delete('event');
    setSearchParams(next, { replace: true });
  };

  const handlePrevPeriod = () => {
    setCurrentDate((prev) => (viewMode === 'week' ? subWeeks(prev, 1) : subMonths(prev, 1)));
  };

  const handleNextPeriod = () => {
    setCurrentDate((prev) => (viewMode === 'week' ? addWeeks(prev, 1) : addMonths(prev, 1)));
  };

  const handleToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDateIso(format(now, 'yyyy-MM-dd'));
  };

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setTalukFilter('all');
    handleSelectTemple('all');
    setStatusFilter('all');
  };

  const openNewNoteForm = (dateIso?: string) => {
    if (dateIso) {
      setSelectedDateIso(dateIso);
    }
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteType('payment');
    setNoteAmount('');
    setNoteTempleId(templeFilter !== 'all' ? templeFilter : '');
    setNoteContent('');
    setNoteFormError(null);
    setShowNoteForm(true);
  };

  const openEditNoteForm = (note: PersonalNoteRecord) => {
    setSelectedDateIso(note.noteDate);
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteType(note.noteType || 'personal');
    setNoteAmount(note.amount || '');
    setNoteTempleId(note.templeId ? String(note.templeId) : '');
    setNoteContent(note.content || '');
    setNoteFormError(null);
    setShowNoteForm(true);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) {
      setNoteFormError('Please enter a short note title (for example, "Paid seva receipt" or "Committee meeting").');
      return;
    }
    setNoteSaving(true);
    setNoteFormError(null);
    try {
      const payload = {
        noteDate: selectedDateIso,
        title: noteTitle.trim(),
        noteType,
        amount: noteAmount.trim() || null,
        content: noteContent.trim() || null,
        templeId: noteTempleId ? Number(noteTempleId) : null,
      };
      if (editingNoteId !== null) {
        await editNote(editingNoteId, payload);
      } else {
        await addNote(payload);
      }
      setShowNoteForm(false);
      setEditingNoteId(null);
      setNoteTitle('');
      setNoteAmount('');
      setNoteContent('');
    } catch (err: any) {
      setNoteFormError(err.message || 'Could not save your personal note.');
    } finally {
      setNoteSaving(false);
    }
  };

  const handleJumpToDateAndNote = (dateIso: string) => {
    setSelectedDateIso(dateIso);
    const parsed = parseISO(dateIso);
    if (!Number.isNaN(parsed.getTime())) {
      setCurrentDate(parsed);
    }
    setViewMode('month');
    openNewNoteForm(dateIso);
  };

  const todayIso = format(new Date(), 'yyyy-MM-dd');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-7 border-b border-[#E2D9CB]">
        <div>
          <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
            Dakshina Kannada Religious Calendar &amp; Personal Diary
          </p>
          <h1 className="mt-1.5 font-serif text-4xl sm:text-5xl font-semibold text-[#1E1815]">
            Temple Festivals, Jathre &amp; Personal Calendar Notepad
          </h1>
          <p className="mt-2 text-sm text-[#5C514A] max-w-2xl">
            Select any temple to inspect its recent past, ongoing, and upcoming events. Press any
            date to keep private personal notes — such as seva payments, committee meetings, or
            reminders visible only to you.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setViewMode('combined');
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1E1815] bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <NotebookPen className="w-4 h-4 text-[#9A6B2F]" />
            <span>Festivals &amp; My Notes ({notes.length})</span>
          </button>
          <Link
            to={templeFilter !== 'all' ? `/representative?templeId=${templeFilter}` : '/representative'}
            className="px-4 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md transition-colors whitespace-nowrap"
          >
            Temple Representative Portal
          </Link>
        </div>
      </div>

      {/* Filters & View Switcher */}
      <div className="mt-6 p-4 sm:p-5 bg-[#F2ECE2]/65 border border-[#E2D9CB] rounded-md space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3 relative">
            <Search className="w-4 h-4 text-[#5C514A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search festival or temple..."
              aria-label="Search events"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={templeFilter}
              onChange={(e) => handleSelectTemple(e.target.value)}
              aria-label="Select temple to inspect recent and upcoming events"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
            >
              <option value="all">Press / Select a Temple (All Temples)</option>
              {temples.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter events by category"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
            >
              <option value="all">All Event Categories</option>
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={talukFilter}
              onChange={(e) => setTalukFilter(e.target.value)}
              aria-label="Filter events by taluk"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
            >
              <option value="all">All Taluks / Locations</option>
              {DAKSHINA_KANNADA_TALUKS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Filter + View Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E2D9CB]">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-0.5 bg-[#E9DEC9]/70 rounded-md text-xs">
              {(['all', 'ongoing', 'upcoming', 'past'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === status
                      ? 'bg-white text-[#1E1815] shadow-xs'
                      : 'text-[#5C514A] hover:text-[#1E1815]'
                  }`}
                >
                  {status === 'all' ? 'All Statuses' : status}
                </button>
              ))}
            </div>

            {(search ||
              categoryFilter !== 'all' ||
              talukFilter !== 'all' ||
              templeFilter !== 'all' ||
              statusFilter !== 'all') && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-[#7C1D26] hover:underline cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>

          {/* Month / Week / Agenda / List / Festivals & My Notes Switcher */}
          <div className="inline-flex flex-wrap items-center p-0.5 bg-[#E9DEC9]/70 rounded-md text-xs">
            {(
              [
                { id: 'month', label: 'Month' },
                { id: 'week', label: 'Week' },
                { id: 'agenda', label: 'Agenda' },
                { id: 'list', label: 'List View' },
                { id: 'combined', label: 'Festivals & My Notes' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === tab.id
                    ? 'bg-white text-[#1E1815] shadow-xs'
                    : 'text-[#5C514A] hover:text-[#1E1815]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Temple Selector Strip */}
        {temples.length > 0 && (
          <div className="pt-3 border-t border-[#E2D9CB]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#5C514A]">
                Press Any Temple to View Recent &amp; Upcoming Events
              </p>
              {selectedTemple && (
                <button
                  type="button"
                  onClick={() => handleSelectTemple('all')}
                  className="text-xs font-medium text-[#7C1D26] hover:underline cursor-pointer"
                >
                  Show All Temples
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {temples.slice(0, 14).map((t) => {
                const active = templeFilter === String(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTemple(active ? 'all' : String(t.id))}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#7C1D26] text-[#FAF7F2] border-[#7C1D26]'
                        : 'bg-white text-[#1E1815] border-[#D8CCBA] hover:border-[#9A6B2F]'
                    }`}
                  >
                    {t.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* SELECTED TEMPLE EVENTS OVERVIEW PANEL (Recent, Ongoing, Yet to Happen) */}
      {selectedTemple && selectedTempleEventGroups && (
        <section className="mt-6 bg-white border border-[#E2D9CB] rounded-md p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-5 border-b border-[#E2D9CB]">
            <div>
              <p className="text-xs font-medium text-[#5C514A]">
                <span className="font-semibold text-[#7C1D26]">
                  {selectedTemple.categoryName}
                </span>{' '}
                · {selectedTemple.villageTown ? `${selectedTemple.villageTown}, ` : ''}
                {selectedTemple.taluk} Taluk
              </p>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#1E1815]">
                {selectedTemple.name}
              </h2>
              <p className="mt-1 text-xs text-[#5C514A]">
                Deity: <span className="text-[#1E1815]">{selectedTemple.mainDeity || 'Information not available'}</span>
                {selectedTemple.timings ? ` · Timings: ${selectedTemple.timings}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to={`/temples/${selectedTemple.slug}`}
                className="px-3.5 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md transition-colors"
              >
                Full Temple Details
              </Link>
              <button
                type="button"
                onClick={() => handleSelectTemple('all')}
                className="px-3 py-2 text-xs font-medium text-[#1E1815] bg-[#FAF7F2] border border-[#D8CCBA] hover:border-[#9A6B2F] rounded-md cursor-pointer"
              >
                Close Temple View
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Ongoing */}
            <div className="p-4 bg-[#FAF7F2] border border-[#E2D9CB] rounded-md">
              <div className="flex items-center justify-between pb-2 border-b border-[#E2D9CB]">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1F6B48]">
                  Ongoing Now
                </h3>
                <span className="text-xs font-mono tabular-nums text-[#5C514A]">
                  {selectedTempleEventGroups.ongoing.length}
                </span>
              </div>
              {selectedTempleEventGroups.ongoing.length === 0 ? (
                <p className="mt-3 text-xs text-[#5C514A]">
                  No ongoing festival recorded right now.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {selectedTempleEventGroups.ongoing.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => handleOpenEvent(ev)}
                      className="w-full text-left p-2.5 bg-white border border-[#E2D9CB] hover:border-[#1F6B48] rounded transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-[#1E1815]">{ev.title}</p>
                      <p className="mt-1 text-[11px] font-mono tabular-nums text-[#5C514A]">
                        {ev.startDate}
                        {ev.endDate !== ev.startDate ? ` – ${ev.endDate}` : ''} · {ev.category}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Yet to Happen (Upcoming) */}
            <div className="p-4 bg-[#FAF7F2] border border-[#E2D9CB] rounded-md">
              <div className="flex items-center justify-between pb-2 border-b border-[#E2D9CB]">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A4B16]">
                  Yet to Happen (Upcoming)
                </h3>
                <span className="text-xs font-mono tabular-nums text-[#5C514A]">
                  {selectedTempleEventGroups.upcoming.length}
                </span>
              </div>
              {selectedTempleEventGroups.upcoming.length === 0 ? (
                <p className="mt-3 text-xs text-[#5C514A]">
                  No upcoming dated events recorded yet. Annual festivals:{' '}
                  {selectedTemple.annualFestivals || 'Information not available'}.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {selectedTempleEventGroups.upcoming.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => handleOpenEvent(ev)}
                      className="w-full text-left p-2.5 bg-white border border-[#E2D9CB] hover:border-[#9A6B2F] rounded transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-[#1E1815]">{ev.title}</p>
                      <p className="mt-1 text-[11px] font-mono tabular-nums text-[#5C514A]">
                        {ev.startDate}
                        {ev.endDate !== ev.startDate ? ` – ${ev.endDate}` : ''} · {ev.category}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Recently Happened (Past) */}
            <div className="p-4 bg-[#FAF7F2] border border-[#E2D9CB] rounded-md">
              <div className="flex items-center justify-between pb-2 border-b border-[#E2D9CB]">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C514A]">
                  Recently Happened (Past)
                </h3>
                <span className="text-xs font-mono tabular-nums text-[#5C514A]">
                  {selectedTempleEventGroups.past.length}
                </span>
              </div>
              {selectedTempleEventGroups.past.length === 0 ? (
                <p className="mt-3 text-xs text-[#5C514A]">
                  No past festival records logged for this temple yet.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {selectedTempleEventGroups.past.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => handleOpenEvent(ev)}
                      className="w-full text-left p-2.5 bg-white border border-[#E2D9CB] hover:border-[#9A6B2F] rounded transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-[#1E1815]">{ev.title}</p>
                      <p className="mt-1 text-[11px] font-mono tabular-nums text-[#5C514A]">
                        {ev.startDate}
                        {ev.endDate !== ev.startDate ? ` – ${ev.endDate}` : ''} · {ev.category}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Status & Private Notes Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#5C514A]">
        <div className="flex flex-wrap items-center gap-5">
          <span className="font-semibold text-[#1F6B48]">Ongoing</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-[#8A4B16]">Yet to Happen (Upcoming)</span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-[#6B625B]">Recently Happened (Past)</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-[#9A6B2F]">My Private Notes ({notes.length})</span>
        </div>
        <span className="tabular-nums">
          {filteredEvents.length} {filteredEvents.length === 1 ? 'festival' : 'festivals'} matching
          filters
        </span>
      </div>

      {error && (
        <div className="mt-6 p-4 border border-[#7C1D26]/30 bg-[#7C1D26]/5 rounded-md text-sm text-[#7C1D26]">
          {error}
        </div>
      )}

      {/* Calendar Navigation Header for Month & Week views */}
      {(viewMode === 'month' || viewMode === 'week') && (
        <div className="mt-6 flex items-center justify-between gap-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1E1815]">
            {viewMode === 'month'
              ? format(currentDate, 'MMMM yyyy')
              : `${format(weekDays[0], 'MMM d')} – ${format(weekDays[6], 'MMM d, yyyy')}`}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToday}
              className="px-3 py-1.5 text-xs font-medium text-[#1E1815] bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded-md cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handlePrevPeriod}
              aria-label="Previous period"
              className="p-2 bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded-md cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextPeriod}
              aria-label="Next period"
              className="p-2 bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded-md cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* VIEW 1: MONTH VIEW + DATE SCHEDULE & PRIVATE PERSONAL NOTEPAD */}
      {viewMode === 'month' && (
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white border border-[#E2D9CB] rounded-md overflow-hidden">
            <div className="grid grid-cols-7 border-b border-[#E2D9CB] bg-[#F2ECE2]/60 text-center text-xs font-semibold text-[#5C514A]">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-2.5">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-[#EFE7DA]">
              {monthDays.map((day) => {
                const iso = format(day, 'yyyy-MM-dd');
                const inMonth = isSameMonth(day, currentDate);
                const isSelected = iso === selectedDateIso;
                const isToday = iso === todayIso;
                const dayEvents = filteredEvents.filter((ev) => eventOccursOnDate(ev, iso));
                const dayNotes = notesByDate.get(iso) ?? [];

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      setSelectedDateIso(iso);
                      setShowNoteForm(false);
                    }}
                    className={`min-h-[92px] sm:min-h-[112px] p-1.5 sm:p-2 text-left flex flex-col justify-start transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#7C1D26]/8 ring-1 ring-inset ring-[#7C1D26]'
                        : inMonth
                          ? 'bg-white hover:bg-[#FAF7F2]'
                          : 'bg-[#FAF7F2]/60 text-[#8A7F76]'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded ${
                          isToday
                            ? 'bg-[#7C1D26] text-[#FAF7F2] font-semibold'
                            : inMonth
                              ? 'text-[#1E1815] font-medium'
                              : 'text-[#9B9189]'
                        }`}
                      >
                        {format(day, 'd')}
                      </span>
                      {(dayEvents.length > 0 || dayNotes.length > 0) && (
                        <span className="text-[10px] font-mono tabular-nums text-[#5C514A]">
                          {dayEvents.length > 0 ? dayEvents.length : ''}
                          {dayNotes.length > 0
                            ? `${dayEvents.length > 0 ? ' · ' : ''}${dayNotes.length}N`
                            : ''}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 space-y-1 w-full">
                      {dayEvents.slice(0, 2).map((ev) => {
                        const meta = statusMeta(ev.status);
                        return (
                          <div
                            key={ev.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDateIso(iso);
                              handleOpenEvent(ev);
                            }}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium truncate ${meta.barClass}`}
                            title={ev.title}
                          >
                            {ev.title}
                          </div>
                        );
                      })}
                      {dayNotes.slice(0, dayEvents.length >= 2 ? 1 : 2).map((n) => (
                        <div
                          key={String(n.id)}
                          className="px-1.5 py-0.5 rounded text-[10px] font-medium truncate bg-[#F5E9D3] text-[#6E4511] border border-[#DFC9A1]"
                          title={`Private Note: ${n.title}`}
                        >
                          Note: {n.title}
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <span className="block text-[10px] text-[#7C1D26] font-medium pl-1">
                          +{dayEvents.length - 2} more
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Date Inspector + Private Personal Notepad */}
          <aside className="lg:col-span-4 space-y-5">
            {/* Festivals on Selected Date */}
            <div className="bg-white border border-[#E2D9CB] rounded-md p-5">
              <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
                Selected Date Schedule
              </p>
              <h3 className="mt-1 font-serif text-2xl font-semibold text-[#1E1815]">
                {format(parseISO(selectedDateIso), 'EEEE, d MMMM yyyy')}
              </h3>

              {selectedDayEvents.length === 0 ? (
                <div className="mt-4 pt-4 border-t border-[#F2ECE2] text-sm text-[#5C514A]">
                  No public temple festivals recorded on this date under your active filters.
                </div>
              ) : (
                <div className="mt-4 divide-y divide-[#F2ECE2] border-t border-[#F2ECE2]">
                  {selectedDayEvents.map((ev) => {
                    const meta = statusMeta(ev.status);
                    return (
                      <div
                        key={ev.id}
                        className="py-3.5 hover:bg-[#FAF7F2] -mx-2 px-2 rounded transition-colors"
                      >
                        <div className="flex items-center gap-2 text-xs">
                          <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#5C514A]">{ev.category}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenEvent(ev)}
                          className="mt-1 text-left font-serif text-xl font-semibold text-[#1E1815] hover:text-[#7C1D26] cursor-pointer"
                        >
                          {ev.title}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5C514A]">
                          <span>{ev.location}</span>
                          {ev.templeId && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => handleSelectTemple(String(ev.templeId))}
                                className="text-[#7C1D26] font-medium hover:underline cursor-pointer"
                              >
                                View temple events
                              </button>
                            </>
                          )}
                        </div>
                        {(ev.startTime || ev.endTime) && (
                          <p className="mt-1.5 text-xs font-mono tabular-nums text-[#5C514A] inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#9A6B2F]" />
                            {ev.startTime || '00:00'} – {ev.endTime || '23:59'}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Private Personal Notepad Card */}
            <div className="bg-white border border-[#E2D9CB] rounded-md p-5">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E2D9CB]">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#7C1D26]">
                    <Lock className="w-3.5 h-3.5" />
                    <span>My Private Notepad</span>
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
                    onClick={() => openNewNoteForm(selectedDateIso)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Note</span>
                  </button>
                )}
              </div>

              {!isCloudSynced && (
                <div className="mt-3 p-2.5 bg-[#FAF7F2] border border-[#E2D9CB] rounded text-[11px] text-[#5C514A] flex items-center justify-between gap-2">
                  <span>Sign in with Google to back up your private notes across devices.</span>
                  <button
                    type="button"
                    onClick={() => signInWithGoogle()}
                    className="text-[#7C1D26] font-semibold hover:underline cursor-pointer shrink-0"
                  >
                    Sign In
                  </button>
                </div>
              )}

              {notesError && (
                <p className="mt-3 text-xs text-[#7C1D26]">{notesError}</p>
              )}

              {/* Existing Notes on Selected Date */}
              {selectedDayNotes.length === 0 && !showNoteForm ? (
                <div className="mt-4 text-xs text-[#5C514A]">
                  <p>
                    No personal notes for{' '}
                    <span className="font-mono text-[#1E1815]">{selectedDateIso}</span>. Use this
                    notepad to record payments, seva receipts, committee meetings, or personal
                    reminders.
                  </p>
                </div>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {selectedDayNotes.map((n) => (
                    <div
                      key={String(n.id)}
                      className="p-3 bg-[#FAF7F2] border border-[#E2D9CB] rounded-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-[11px] text-[#9A6B2F] font-semibold">
                          {noteTypeLabel(n.noteType)}
                          {n.amount ? (
                            <span className="ml-2 font-mono text-[#1E1815]">· {n.amount}</span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditNoteForm(n)}
                            aria-label="Edit note"
                            className="p-1 text-[#5C514A] hover:text-[#1E1815] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeNote(n.id)}
                            aria-label="Delete note"
                            className="p-1 text-[#5C514A] hover:text-[#7C1D26] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#1E1815]">{n.title}</p>
                      {n.templeName && (
                        <p className="mt-0.5 text-[11px] text-[#7C1D26]">
                          Temple: {n.templeName}
                        </p>
                      )}
                      {n.content && (
                        <p className="mt-1.5 text-xs text-[#2C2521] whitespace-pre-wrap leading-relaxed">
                          {n.content}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Add / Edit Personal Note Form */}
              {showNoteForm && (
                <form
                  onSubmit={handleSaveNote}
                  className="mt-4 pt-4 border-t border-[#E2D9CB] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#1E1815]">
                      {editingNoteId !== null ? 'Edit Private Note' : 'New Private Note'} (
                      <span className="font-mono">{selectedDateIso}</span>)
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowNoteForm(false)}
                      className="text-xs text-[#5C514A] hover:text-[#1E1815] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  {noteFormError && (
                    <p className="text-xs text-[#7C1D26]">{noteFormError}</p>
                  )}

                  <div>
                    <label className="block text-[11px] font-medium text-[#5C514A] mb-1">
                      Note Title *
                    </label>
                    <input
                      type="text"
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                      placeholder="e.g., Paid seva ₹500 or Temple committee meeting"
                      className="w-full px-3 py-2 text-xs bg-white border border-[#D8CCBA] rounded focus:outline-none focus:border-[#7C1D26]"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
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
                      Link to Temple (Optional)
                    </label>
                    <select
                      value={noteTempleId}
                      onChange={(e) => setNoteTempleId(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs bg-white border border-[#D8CCBA] rounded focus:outline-none focus:border-[#7C1D26]"
                    >
                      <option value="">Not linked to a specific temple</option>
                      {temples.map((t) => (
                        <option key={t.id} value={String(t.id)}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#5C514A] mb-1">
                      Details / Receipt / Meeting Notes
                    </label>
                    <textarea
                      rows={3}
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="Write any personal details, receipt number, meeting time, or reminders..."
                      className="w-full px-3 py-2 text-xs bg-white border border-[#D8CCBA] rounded focus:outline-none focus:border-[#7C1D26]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={noteSaving}
                    className="w-full py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] disabled:opacity-60 rounded cursor-pointer"
                  >
                    {noteSaving
                      ? 'Saving Private Note...'
                      : editingNoteId !== null
                        ? 'Update Private Note'
                        : 'Save to My Notepad'}
                  </button>
                </form>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* VIEW 2: WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const iso = format(day, 'yyyy-MM-dd');
            const isToday = iso === todayIso;
            const dayEvents = filteredEvents.filter((ev) => eventOccursOnDate(ev, iso));
            const dayNotes = notesByDate.get(iso) ?? [];

            return (
              <div
                key={iso}
                className={`bg-white border rounded-md p-3 min-h-[250px] flex flex-col ${
                  isToday ? 'border-[#7C1D26]' : 'border-[#E2D9CB]'
                }`}
              >
                <div className="pb-2.5 border-b border-[#F2ECE2] flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5C514A]">{format(day, 'EEE')}</span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-sm font-mono tabular-nums font-semibold ${
                        isToday ? 'text-[#7C1D26]' : 'text-[#1E1815]'
                      }`}
                    >
                      {format(day, 'd MMM')}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleJumpToDateAndNote(iso)}
                      title={`Add personal note for ${iso}`}
                      className="p-0.5 text-[#9A6B2F] hover:text-[#7C1D26] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 space-y-2 flex-1">
                  {dayEvents.length === 0 && dayNotes.length === 0 ? (
                    <p className="text-xs text-[#9B9189] italic">No events or notes</p>
                  ) : (
                    <>
                      {dayEvents.map((ev) => {
                        const meta = statusMeta(ev.status);
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => handleOpenEvent(ev)}
                            className="w-full text-left p-2.5 rounded border border-[#E2D9CB] bg-[#FAF7F2] hover:border-[#9A6B2F] transition-colors cursor-pointer"
                          >
                            <p className={`text-[10px] font-semibold ${meta.textClass}`}>
                              {meta.label}
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-[#1E1815] leading-snug">
                              {ev.title}
                            </p>
                            <p className="mt-1 text-[11px] text-[#5C514A] truncate">{ev.taluk}</p>
                          </button>
                        );
                      })}
                      {dayNotes.map((n) => (
                        <button
                          key={String(n.id)}
                          type="button"
                          onClick={() => {
                            setSelectedDateIso(iso);
                            setViewMode('month');
                          }}
                          className="w-full text-left p-2 rounded border border-[#DFC9A1] bg-[#F5E9D3]/60 hover:border-[#9A6B2F] transition-colors cursor-pointer"
                        >
                          <p className="text-[10px] font-semibold text-[#6E4511]">
                            My Note{n.amount ? ` · ${n.amount}` : ''}
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-[#1E1815] truncate">
                            {n.title}
                          </p>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: AGENDA VIEW */}
      {viewMode === 'agenda' && (
        <div className="mt-6 space-y-8">
          {loading ? (
            <div className="h-48 bg-[#F2ECE2] rounded-md animate-pulse" />
          ) : agendaGroups.length === 0 ? (
            <div className="p-10 text-center bg-white border border-[#E2D9CB] rounded-md text-sm text-[#5C514A]">
              No events found matching your active filters.
            </div>
          ) : (
            agendaGroups.map(([monthKey, items]) => (
              <section key={monthKey}>
                <h2 className="font-serif text-2xl font-semibold text-[#1E1815] pb-2 border-b border-[#E2D9CB]">
                  {format(parseISO(`${monthKey}-01`), 'MMMM yyyy')}
                </h2>
                <div className="mt-4 space-y-4">
                  {items.map((ev) => {
                    const meta = statusMeta(ev.status);
                    return (
                      <article
                        key={ev.id}
                        onClick={() => handleOpenEvent(ev)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') handleOpenEvent(ev);
                        }}
                        className="p-5 bg-white border border-[#E2D9CB] hover:border-[#9A6B2F] rounded-md flex flex-col sm:flex-row gap-5 cursor-pointer transition-colors"
                      >
                        <div className="sm:w-44 shrink-0 font-mono tabular-nums text-xs text-[#5C514A]">
                          <p className="font-semibold text-[#1E1815] text-sm">
                            {format(parseISO(ev.startDate), 'd MMM yyyy')}
                          </p>
                          {ev.endDate !== ev.startDate && (
                            <p className="mt-0.5">to {format(parseISO(ev.endDate), 'd MMM yyyy')}</p>
                          )}
                          {(ev.startTime || ev.endTime) && (
                            <p className="mt-1.5 text-[11px]">
                              {ev.startTime || ''}
                              {ev.endTime ? ` – ${ev.endTime}` : ''}
                            </p>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#7C1D26] font-medium">{ev.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#5C514A]">{ev.taluk} Taluk</span>
                          </div>
                          <h3 className="mt-1.5 font-serif text-2xl font-semibold text-[#1E1815]">
                            {ev.title}
                          </h3>
                          <p className="mt-1 text-xs text-[#5C514A]">{ev.location}</p>
                          {ev.description && (
                            <p className="mt-2 text-sm text-[#5C514A] line-clamp-2">
                              {ev.description}
                            </p>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {/* VIEW 4: LIST VIEW (Includes My Notepad Info Column) */}
      {viewMode === 'list' && (
        <div className="mt-6 bg-white border border-[#E2D9CB] rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2D9CB] bg-[#F2ECE2]/60 text-xs font-semibold text-[#5C514A]">
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Festival &amp; Temple</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Dates &amp; Timings</th>
                <th className="py-3 px-4">My Notepad Info</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2ECE2]">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#5C514A]">
                    No events match your selected filters.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => {
                  const meta = statusMeta(ev.status);
                  const matchingNotes = notes.filter(
                    (n) =>
                      (n.noteDate >= ev.startDate && n.noteDate <= ev.endDate) ||
                      (ev.templeId && n.templeId === ev.templeId && n.noteDate === ev.startDate)
                  );
                  return (
                    <tr
                      key={ev.id}
                      onClick={() => handleOpenEvent(ev)}
                      className="hover:bg-[#FAF7F2] cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`text-xs font-semibold ${meta.textClass}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-serif text-lg font-semibold text-[#1E1815] leading-snug">
                          {ev.title}
                        </p>
                        <p className="text-xs text-[#5C514A]">{ev.location}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#5C514A] whitespace-nowrap">
                        {ev.category}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-[#1E1815] whitespace-nowrap">
                        <div>
                          {ev.startDate}
                          {ev.endDate !== ev.startDate ? ` – ${ev.endDate}` : ''}
                        </div>
                        {(ev.startTime || ev.endTime) && (
                          <div className="text-[#5C514A]">
                            {ev.startTime || ''}
                            {ev.endTime ? ` – ${ev.endTime}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        {matchingNotes.length === 0 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleJumpToDateAndNote(ev.startDate);
                            }}
                            className="text-[#9A6B2F] hover:underline cursor-pointer"
                          >
                            + Add personal note
                          </button>
                        ) : (
                          <div className="space-y-1">
                            {matchingNotes.slice(0, 2).map((n) => (
                              <div key={String(n.id)} className="text-[#1E1815]">
                                <span className="font-semibold text-[#9A6B2F]">
                                  {noteTypeLabel(n.noteType)}
                                  {n.amount ? ` (${n.amount})` : ''}:
                                </span>{' '}
                                {n.title}
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenEvent(ev);
                          }}
                          className="text-xs font-semibold text-[#7C1D26] hover:underline cursor-pointer"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* VIEW 5: DEDICATED UNIFIED "FESTIVALS & MY NOTES" COLUMN LEDGER */}
      {viewMode === 'combined' && (
        <section className="mt-6 bg-white border border-[#E2D9CB] rounded-md overflow-hidden">
          <div className="px-5 py-4 bg-[#F2ECE2]/60 border-b border-[#E2D9CB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
                Personal &amp; Festival Ledger
              </p>
              <h2 className="mt-0.5 font-serif text-2xl font-semibold text-[#1E1815]">
                All Temple Festivals &amp; My Personal Notepad Column
              </h2>
            </div>
            <button
              type="button"
              onClick={() => handleJumpToDateAndNote(selectedDateIso)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Note for {selectedDateIso}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2D9CB] bg-[#FAF7F2] text-xs font-semibold text-[#5C514A]">
                  <th className="py-3 px-4 w-40">Date</th>
                  <th className="py-3 px-4">Temple Festivals &amp; Events</th>
                  <th className="py-3 px-4">My Personal Notepad Info (Private)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE2]">
                {combinedScheduleRows.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-10 text-center text-[#5C514A]">
                      No festivals or personal notes recorded yet. Press any date on the calendar to
                      add a private note.
                    </td>
                  </tr>
                ) : (
                  combinedScheduleRows.map((row) => (
                    <tr key={row.dateIso} className="align-top hover:bg-[#FAF7F2]/60">
                      <td className="py-4 px-4 whitespace-nowrap">
                        <p className="font-mono tabular-nums text-xs font-semibold text-[#1E1815]">
                          {format(parseISO(row.dateIso), 'd MMM yyyy')}
                        </p>
                        <p className="text-[11px] text-[#5C514A]">
                          {format(parseISO(row.dateIso), 'EEEE')}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleJumpToDateAndNote(row.dateIso)}
                          className="mt-1.5 text-[11px] font-medium text-[#7C1D26] hover:underline cursor-pointer"
                        >
                          + Add note
                        </button>
                      </td>

                      {/* Column: Festivals */}
                      <td className="py-4 px-4">
                        {row.festivals.length === 0 ? (
                          <span className="text-xs text-[#8A7F76]">
                            No public festival scheduled
                          </span>
                        ) : (
                          <div className="space-y-3">
                            {row.festivals.map((ev) => {
                              const meta = statusMeta(ev.status);
                              return (
                                <div key={ev.id}>
                                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                    <span className={`font-semibold ${meta.textClass}`}>
                                      {meta.label}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#7C1D26] font-medium">{ev.category}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#5C514A]">{ev.taluk}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEvent(ev)}
                                    className="mt-0.5 text-left font-serif text-lg font-semibold text-[#1E1815] hover:text-[#7C1D26] cursor-pointer"
                                  >
                                    {ev.title}
                                  </button>
                                  <p className="text-xs text-[#5C514A]">{ev.location}</p>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </td>

                      {/* Column: User Personal Notepad Info */}
                      <td className="py-4 px-4">
                        {row.personalNotes.length === 0 ? (
                          <span className="text-xs text-[#8A7F76]">No personal notes</span>
                        ) : (
                          <div className="space-y-2.5">
                            {row.personalNotes.map((n) => (
                              <div
                                key={String(n.id)}
                                className="p-3 bg-[#FAF7F2] border border-[#E2D9CB] rounded-md"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="text-[11px] font-semibold text-[#9A6B2F]">
                                    {noteTypeLabel(n.noteType)}
                                    {n.amount ? (
                                      <span className="ml-1.5 font-mono text-[#1E1815]">
                                        · {n.amount}
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setViewMode('month');
                                        openEditNoteForm(n);
                                      }}
                                      aria-label="Edit personal note"
                                      className="p-1 text-[#5C514A] hover:text-[#1E1815] cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeNote(n.id)}
                                      aria-label="Delete personal note"
                                      className="p-1 text-[#5C514A] hover:text-[#7C1D26] cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                                <p className="mt-0.5 text-sm font-semibold text-[#1E1815]">
                                  {n.title}
                                </p>
                                {n.templeName && (
                                  <p className="mt-0.5 text-[11px] text-[#7C1D26]">
                                    Linked temple: {n.templeName}
                                  </p>
                                )}
                                {n.content && (
                                  <p className="mt-1 text-xs text-[#2C2521] whitespace-pre-wrap">
                                    {n.content}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Always-Accessible Unified Summary Strip Below Month & Week Views */}
      {(viewMode === 'month' || viewMode === 'week') && (
        <section className="mt-10 pt-8 border-t border-[#E2D9CB]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
                Combined User Column
              </p>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#1E1815]">
                Festivals &amp; My Personal Notepad Summary
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setViewMode('combined')}
              className="text-xs font-semibold text-[#7C1D26] hover:underline cursor-pointer self-start sm:self-auto"
            >
              Open Full Ledger View →
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Festivals Column */}
            <div className="bg-white border border-[#E2D9CB] rounded-md p-5">
              <div className="flex items-center justify-between pb-3 border-b border-[#E2D9CB]">
                <h3 className="font-serif text-xl font-semibold text-[#1E1815]">
                  Upcoming &amp; Recent Festivals
                </h3>
                <span className="text-xs font-mono tabular-nums text-[#5C514A]">
                  {filteredEvents.length} total
                </span>
              </div>
              <div className="divide-y divide-[#F2ECE2]">
                {filteredEvents.slice(0, 6).map((ev) => {
                  const meta = statusMeta(ev.status);
                  return (
                    <div key={ev.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[#5C514A]">{ev.startDate}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenEvent(ev)}
                          className="mt-0.5 text-left font-serif text-lg font-semibold text-[#1E1815] hover:text-[#7C1D26] cursor-pointer"
                        >
                          {ev.title}
                        </button>
                        <p className="text-xs text-[#5C514A] truncate">{ev.location}</p>
                      </div>
                      {ev.templeId && (
                        <button
                          type="button"
                          onClick={() => handleSelectTemple(String(ev.templeId))}
                          className="text-[11px] font-medium text-[#7C1D26] hover:underline shrink-0 cursor-pointer"
                        >
                          Temple Info
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* My Personal Notepad Column */}
            <div className="bg-white border border-[#E2D9CB] rounded-md p-5">
              <div className="flex items-center justify-between pb-3 border-b border-[#E2D9CB]">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#7C1D26]" />
                  <h3 className="font-serif text-xl font-semibold text-[#1E1815]">
                    My Personal Notepad Entries
                  </h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#5C514A]">
                  {notes.length} saved
                </span>
              </div>
              {notes.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#5C514A]">
                  <p>You have not added any personal calendar notes yet.</p>
                  <p className="mt-1">
                    Press any date above to record a seva payment, committee meeting, or personal
                    reminder.
                  </p>
                  <button
                    type="button"
                    onClick={() => openNewNoteForm(selectedDateIso)}
                    className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Write First Note ({selectedDateIso})</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#F2ECE2]">
                  {notes.slice(0, 6).map((n) => (
                    <div key={String(n.id)} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="font-mono font-semibold text-[#1E1815]">
                            {n.noteDate}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#9A6B2F]">
                            {noteTypeLabel(n.noteType)}
                          </span>
                          {n.amount && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-[#1E1815]">{n.amount}</span>
                            </>
                          )}
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-[#1E1815]">{n.title}</p>
                        {n.templeName && (
                          <p className="text-[11px] text-[#7C1D26]">{n.templeName}</p>
                        )}
                        {n.content && (
                          <p className="mt-0.5 text-xs text-[#5C514A] line-clamp-2">{n.content}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditNoteForm(n)}
                        className="text-[11px] font-medium text-[#7C1D26] hover:underline shrink-0 cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Event Detail Drawer / Modal */}
      {activeEvent && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1815]/60 backdrop-blur-xs flex justify-end"
          onClick={handleCloseEvent}
          role="dialog"
          aria-modal="true"
          aria-label="Event details"
        >
          <div
            className="w-full max-w-xl bg-[#FAF7F2] h-full overflow-y-auto border-l border-[#E2D9CB] shadow-xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 px-6 py-4 bg-[#FAF7F2] border-b border-[#E2D9CB] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs">
                <span className={`font-semibold ${statusMeta(activeEvent.status).textClass}`}>
                  {statusMeta(activeEvent.status).label}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#5C514A]">{activeEvent.category}</span>
              </div>
              <button
                type="button"
                onClick={handleCloseEvent}
                aria-label="Close event details"
                className="p-1.5 rounded hover:bg-[#F2ECE2] text-[#1E1815] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              {activeEvent.posterUrl && (
                <div className="rounded-md overflow-hidden border border-[#E2D9CB]">
                  <HeritageImage
                    src={activeEvent.posterUrl}
                    alt={activeEvent.title}
                    title={activeEvent.title}
                    aspectClassName="aspect-[16/9]"
                  />
                </div>
              )}

              <div>
                <h2 className="font-serif text-3xl font-semibold text-[#1E1815] leading-snug">
                  {activeEvent.title}
                </h2>
                <p className="mt-2 text-xs text-[#5C514A]">
                  {formatVerificationLabel(activeEvent.verificationStatus)} · Last verified:{' '}
                  <span className="font-mono tabular-nums">
                    {activeEvent.lastVerifiedAt || 'Pending verification'}
                  </span>
                </p>
              </div>

              <dl className="divide-y divide-[#E2D9CB] border-y border-[#E2D9CB] text-sm">
                <div className="py-3 grid grid-cols-3 gap-3">
                  <dt className="text-xs font-medium text-[#5C514A]">Dates</dt>
                  <dd className="col-span-2 font-mono tabular-nums text-xs text-[#1E1815] inline-flex items-center gap-1.5">
                    <CalendarIcon className="w-3.5 h-3.5 text-[#9A6B2F]" />
                    {activeEvent.startDate}
                    {activeEvent.endDate !== activeEvent.startDate
                      ? ` to ${activeEvent.endDate}`
                      : ''}
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-3 gap-3">
                  <dt className="text-xs font-medium text-[#5C514A]">Timings</dt>
                  <dd className="col-span-2 font-mono tabular-nums text-xs text-[#1E1815]">
                    {activeEvent.startTime || activeEvent.endTime
                      ? `${activeEvent.startTime || '—'} to ${activeEvent.endTime || '—'}`
                      : 'Information not available'}
                  </dd>
                </div>
                <div className="py-3 grid grid-cols-3 gap-3">
                  <dt className="text-xs font-medium text-[#5C514A]">Location</dt>
                  <dd className="col-span-2 text-[#1E1815]">
                    {activeEvent.location} ({activeEvent.taluk} Taluk)
                  </dd>
                </div>
                {activeEvent.templeSlug && (
                  <div className="py-3 grid grid-cols-3 gap-3">
                    <dt className="text-xs font-medium text-[#5C514A]">Associated Temple</dt>
                    <dd className="col-span-2 space-y-1.5">
                      <div>
                        <Link
                          to={`/temples/${activeEvent.templeSlug}`}
                          onClick={handleCloseEvent}
                          className="font-medium text-[#7C1D26] hover:underline inline-flex items-center gap-1"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          {activeEvent.templeName}
                        </Link>
                      </div>
                      {activeEvent.templeId && (
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectTemple(String(activeEvent.templeId));
                            handleCloseEvent();
                          }}
                          className="text-xs font-medium text-[#9A6B2F] hover:underline cursor-pointer"
                        >
                          Show all past &amp; upcoming events for this temple
                        </button>
                      )}
                    </dd>
                  </div>
                )}
                <div className="py-3 grid grid-cols-3 gap-3">
                  <dt className="text-xs font-medium text-[#5C514A]">Source</dt>
                  <dd className="col-span-2 text-xs text-[#5C514A]">
                    {safeExternalUrl(activeEvent.sourceUrl) ? (
                      <a
                        href={safeExternalUrl(activeEvent.sourceUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#7C1D26] hover:underline inline-flex items-center gap-1"
                      >
                        {activeEvent.sourceName || 'Verified Reference'}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      activeEvent.sourceName || 'Information not available'
                    )}
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className="font-serif text-xl font-semibold text-[#1E1815]">Description</h3>
                <p className="mt-2 text-sm text-[#2C2521] leading-relaxed">
                  {activeEvent.description || 'Information not available.'}
                </p>
              </div>

              {/* Panchanga Annual Date Variability Notice */}
              <div className="p-4 bg-[#F2ECE2] border border-[#E2D9CB] rounded-md flex items-start gap-3 text-xs text-[#5C514A]">
                <Info className="w-4 h-4 text-[#9A6B2F] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  {activeEvent.dateVariabilityNote ||
                    'Recurring festival dates in coastal Karnataka follow the lunar-solar Panchanga and change each Gregorian year. Always verify final dates locally.'}
                </p>
              </div>

              {/* Action Row */}
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const d = activeEvent.startDate;
                    handleCloseEvent();
                    handleJumpToDateAndNote(d);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1E1815] bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded-md transition-colors cursor-pointer"
                >
                  <NotebookPen className="w-3.5 h-3.5 text-[#9A6B2F]" />
                  <span>Add Private Note for {activeEvent.startDate}</span>
                </button>
                {activeEvent.templeLatitude && activeEvent.templeLongitude && (
                  <a
                    href={googleMapsDirectionsUrl(
                      activeEvent.templeLatitude,
                      activeEvent.templeLongitude,
                      activeEvent.templeName || activeEvent.location
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Get Directions
                  </a>
                )}
                <Link
                  to={`/contribute?type=event_correction&eventId=${activeEvent.id}`}
                  onClick={handleCloseEvent}
                  className="px-4 py-2 text-xs font-medium text-[#1E1815] bg-white border border-[#D8CCBA] hover:border-[#9A6B2F] rounded-md transition-colors"
                >
                  Report Date Correction
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
