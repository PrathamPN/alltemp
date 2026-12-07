import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, Compass, MapPin, Search } from 'lucide-react';
import { fetchCategories, fetchEvents, fetchTemples } from '../lib/api';
import type { CategoryRecord, EventRecord, TempleRecord } from '../types/directory';
import { formatVerificationLabel } from '../types/directory';
import { HeritageImage } from '../components/HeritageImage';
import { LeafletMapView } from '../components/LeafletMapView';

function formatShortDate(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [temples, setTemples] = useState<TempleRecord[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchCategories(), fetchTemples({ sort: 'recent' }), fetchEvents()])
      .then(([cats, temps, evs]) => {
        if (!active) return;
        setCategories(cats);
        setTemples(temps);
        setEvents(evs);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load directory records.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const featuredTemples = useMemo(
    () => temples.filter((t) => t.isFeatured).slice(0, 5),
    [temples]
  );

  const recentlyAdded = useMemo(() => temples.slice(0, 5), [temples]);

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((e) => e.status === 'ongoing' || e.status === 'upcoming')
        .sort((a, b) => {
          if (a.status === 'ongoing' && b.status !== 'ongoing') return -1;
          if (b.status === 'ongoing' && a.status !== 'ongoing') return 1;
          return a.startDate.localeCompare(b.startDate);
        })
        .slice(0, 4),
    [events]
  );

  const instantMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return temples
      .filter((t) =>
        [t.name, t.mainDeity, t.villageTown, t.taluk, t.categoryName]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 5);
  }, [searchQuery, temples]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/explore?search=${encodeURIComponent(q)}` : '/explore');
  };

  const leadTemple = featuredTemples[0] ?? temples[0];
  const secondaryFeatured = featuredTemples.slice(1, 5);

  return (
    <div>
      {/* Editorial Heritage Hero with Search & Live Mangalore Mini-Map Preview */}
      <section className="border-b border-[#E2D9CB] bg-[#FAF7F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            {/* Left Editorial Column */}
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
                Mangalore &amp; Dakshina Kannada Sacred Heritage Atlas
              </p>
              <h1 className="mt-3 font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.08] tracking-tight text-[#1E1815]">
                Tulunadu Devasthana &amp; Daivasthana Directory
              </h1>
              <p className="mt-5 text-base sm:text-lg text-[#5C514A] leading-relaxed max-w-2xl">
                Explore verified historical temples, Daivasthanas, Nagabanas, Jain Basadis, and
                regional festival calendars across all eight taluks of Dakshina Kannada — anchored
                on an interactive district map.
              </p>

              {/* Prominent Universal Search Bar */}
              <form onSubmit={handleSearchSubmit} className="mt-8 relative max-w-xl">
                <label htmlFor="home-directory-search" className="sr-only">
                  Search temples, Daivasthanas, or locations
                </label>
                <div className="flex items-stretch bg-white border border-[#D8CCBA] rounded-md shadow-xs focus-within:border-[#7C1D26] focus-within:ring-2 focus-within:ring-[#7C1D26]/15 transition-all">
                  <div className="pl-4 flex items-center text-[#5C514A]">
                    <Search className="w-4 h-4" />
                  </div>
                  <input
                    id="home-directory-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search temples, Daivasthanas, or locations..."
                    className="flex-1 min-w-0 px-3 py-3.5 text-sm text-[#1E1815] placeholder:text-[#8A7F76] bg-transparent focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 m-1 text-sm font-medium text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Search
                  </button>
                </div>

                {/* Live Typeahead Dropdown */}
                {instantMatches.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1.5 bg-white border border-[#E2D9CB] rounded-md shadow-lg z-30 divide-y divide-[#F2ECE2]">
                    {instantMatches.map((match) => (
                      <Link
                        key={match.id}
                        to={`/temples/${match.slug}`}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#FAF7F2] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#1E1815] truncate">{match.name}</p>
                          <p className="text-xs text-[#5C514A] truncate">
                            {match.categoryName} · {match.villageTown || match.taluk}, {match.taluk}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#9A6B2F] shrink-0" />
                      </Link>
                    ))}
                  </div>
                )}
              </form>

              {/* Primary Discovery Links */}
              <div className="mt-7 flex flex-wrap items-center gap-6 text-sm font-medium">
                <Link
                  to="/map"
                  className="inline-flex items-center gap-2 text-[#7C1D26] hover:text-[#5F141C] transition-colors"
                >
                  <MapPin className="w-4 h-4" />
                  <span>Open Full Interactive Map</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/calendar"
                  className="inline-flex items-center gap-2 text-[#1E1815] hover:text-[#7C1D26] transition-colors"
                >
                  <Calendar className="w-4 h-4 text-[#9A6B2F]" />
                  <span>Browse Events Calendar</span>
                </Link>
              </div>
            </div>

            {/* Right Column: Live Interactive Mangalore Mini-Map Preview */}
            <div className="lg:col-span-5 flex flex-col">
              <div className="flex-1 min-h-[340px] lg:min-h-[420px] flex flex-col bg-white border border-[#E2D9CB] rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E2D9CB] bg-[#F2ECE2]/60 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1E1815] truncate">
                      Dakshina Kannada Interactive Atlas
                    </p>
                    <p className="text-[11px] text-[#5C514A] tabular-nums">
                      {temples.length} registered sacred sites · Click any marker
                    </p>
                  </div>
                  <Link
                    to="/map"
                    className="text-xs font-semibold text-[#7C1D26] hover:underline whitespace-nowrap shrink-0"
                  >
                    Expand Map
                  </Link>
                </div>
                <div className="flex-1 min-h-[290px]">
                  <LeafletMapView
                    temples={temples}
                    center={[12.88, 74.98]}
                    zoom={10}
                    className="h-full w-full min-h-[290px]"
                    fitAllBounds
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <div className="p-4 border border-[#7C1D26]/30 bg-[#7C1D26]/5 rounded-md text-sm text-[#7C1D26]">
            {error}
          </div>
        </div>
      )}

      {/* Upcoming & Ongoing Temple Festivals Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-[#E2D9CB]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
              Regional Festival Calendar
            </p>
            <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-[#1E1815]">
              Ongoing &amp; Upcoming Festivals
            </h2>
          </div>
          <Link
            to="/calendar"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#7C1D26] hover:underline whitespace-nowrap"
          >
            <span>View Full Monthly Calendar</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-44 rounded-md bg-[#F2ECE2] animate-pulse" />
            ))}
          </div>
        ) : upcomingEvents.length === 0 ? (
          <div className="mt-8 p-8 bg-[#F2ECE2]/50 border border-[#E2D9CB] rounded-md text-sm text-[#5C514A]">
            No upcoming festivals are scheduled yet.{' '}
            <Link to="/contribute" className="text-[#7C1D26] font-medium hover:underline">
              Submit a verified temple festival date
            </Link>
            .
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {upcomingEvents.map((ev) => (
              <Link
                key={ev.id}
                to={`/calendar?event=${ev.id}`}
                className="group flex flex-col justify-between p-5 bg-white border border-[#E2D9CB] rounded-md hover:border-[#9A6B2F] transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#5C514A]">
                    <span
                      className={
                        ev.status === 'ongoing'
                          ? 'font-semibold text-[#1F6B48]'
                          : 'font-semibold text-[#8A4B16]'
                      }
                    >
                      {ev.status === 'ongoing' ? 'Ongoing Now' : 'Upcoming'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{ev.category}</span>
                  </div>
                  <h3 className="mt-2.5 font-serif text-xl font-semibold text-[#1E1815] group-hover:text-[#7C1D26] transition-colors leading-snug">
                    {ev.title}
                  </h3>
                  <p className="mt-2 text-xs text-[#5C514A] line-clamp-2">{ev.location}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#F2ECE2] flex items-center justify-between text-xs font-mono tabular-nums text-[#5C514A]">
                  <span>
                    {formatShortDate(ev.startDate)}
                    {ev.endDate !== ev.startDate ? ` – ${formatShortDate(ev.endDate)}` : ''}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured Historical Temples (Editorial 3-Tier Salience) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-[#E2D9CB]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
              Curated Archival Highlights
            </p>
            <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-[#1E1815]">
              Featured Historical Temples &amp; Kshetras
            </h2>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#7C1D26] hover:underline whitespace-nowrap"
          >
            <span>Explore Full Directory</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 h-96 bg-[#F2ECE2] rounded-md animate-pulse" />
            <div className="lg:col-span-5 space-y-4">
              <div className="h-28 bg-[#F2ECE2] rounded-md animate-pulse" />
              <div className="h-28 bg-[#F2ECE2] rounded-md animate-pulse" />
              <div className="h-28 bg-[#F2ECE2] rounded-md animate-pulse" />
            </div>
          </div>
        ) : leadTemple ? (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Lead Story Feature */}
            <Link
              to={`/temples/${leadTemple.slug}`}
              className="lg:col-span-7 group block bg-white border border-[#E2D9CB] rounded-md overflow-hidden hover:border-[#9A6B2F] transition-colors"
            >
              <HeritageImage
                src={leadTemple.imageUrl}
                alt={leadTemple.name}
                title={leadTemple.name}
                subtitle={`${leadTemple.taluk} Taluk`}
                aspectClassName="aspect-[16/10]"
              />
              <div className="p-6 sm:p-7">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C514A]">
                  <span className="font-medium text-[#7C1D26]">{leadTemple.categoryName}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {leadTemple.villageTown || leadTemple.taluk}, {leadTemple.taluk}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatVerificationLabel(leadTemple.verificationStatus)}</span>
                </div>
                <h3 className="mt-2 font-serif text-3xl font-semibold text-[#1E1815] group-hover:text-[#7C1D26] transition-colors">
                  {leadTemple.name}
                </h3>
                <p className="mt-3 text-sm text-[#5C514A] leading-relaxed line-clamp-3">
                  {leadTemple.historicalBackground || 'Information not available.'}
                </p>
                <div className="mt-5 flex items-center justify-between text-xs text-[#5C514A] pt-4 border-t border-[#F2ECE2]">
                  <span>Presiding Deity: {leadTemple.mainDeity || 'Information not available'}</span>
                  <span className="font-medium text-[#7C1D26] inline-flex items-center gap-1">
                    Read Archive <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </Link>

            {/* Secondary Featured Stack */}
            <div className="lg:col-span-5 divide-y divide-[#E2D9CB] border-y border-[#E2D9CB]">
              {secondaryFeatured.map((temple) => (
                <Link
                  key={temple.id}
                  to={`/temples/${temple.slug}`}
                  className="group py-4 flex items-start gap-4 hover:bg-[#F2ECE2]/40 px-2 -mx-2 rounded transition-colors"
                >
                  <div className="w-24 shrink-0 rounded overflow-hidden">
                    <HeritageImage
                      src={temple.imageUrl}
                      alt={temple.name}
                      title={temple.name}
                      aspectClassName="aspect-[4/3]"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-[#5C514A]">
                      <span className="font-medium text-[#9A6B2F]">{temple.categoryName}</span> ·{' '}
                      {temple.taluk}
                    </p>
                    <h3 className="mt-1 font-serif text-xl font-semibold text-[#1E1815] group-hover:text-[#7C1D26] transition-colors leading-snug">
                      {temple.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#5C514A] line-clamp-2">
                      {temple.mainDeity || temple.address || 'Information not available'}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* Explore by Category */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-[#E2D9CB]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
              Sacred Typologies
            </p>
            <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl font-semibold text-[#1E1815]">
              Explore by Category
            </h2>
          </div>
          <Link
            to="/map"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#7C1D26] hover:underline whitespace-nowrap"
          >
            <Compass className="w-4 h-4" />
            <span>Filter All Categories on Map</span>
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/explore?category=${encodeURIComponent(cat.slug)}`}
              className="group p-5 bg-white border border-[#E2D9CB] rounded-md hover:border-[#7C1D26]/60 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: cat.markerColor }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-mono tabular-nums text-[#5C514A]">
                    {cat.templeCount ?? 0} {cat.templeCount === 1 ? 'site' : 'sites'}
                  </span>
                </div>
                <h3 className="mt-3 font-serif text-xl font-semibold text-[#1E1815] group-hover:text-[#7C1D26] transition-colors">
                  {cat.name}
                </h3>
                <p className="mt-1.5 text-xs text-[#5C514A] leading-relaxed line-clamp-3">
                  {cat.description || 'Sacred places documented across Dakshina Kannada.'}
                </p>
              </div>
              <span className="mt-4 text-xs font-medium text-[#7C1D26] inline-flex items-center gap-1">
                Browse <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Recently Added & Community Stewardship */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8">
            <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
              Latest Directory Entries
            </p>
            <h2 className="mt-1.5 font-serif text-3xl font-semibold text-[#1E1815]">
              Recently Added Temples &amp; Shrines
            </h2>

            <div className="mt-6 divide-y divide-[#E2D9CB] border-y border-[#E2D9CB]">
              {recentlyAdded.map((temple) => (
                <div
                  key={temple.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C514A]">
                      <span className="font-medium text-[#7C1D26]">{temple.categoryName}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {temple.villageTown || temple.taluk}, {temple.taluk} Taluk
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatVerificationLabel(temple.verificationStatus)}</span>
                    </div>
                    <Link
                      to={`/temples/${temple.slug}`}
                      className="mt-1 block font-serif text-xl font-semibold text-[#1E1815] hover:text-[#7C1D26] transition-colors"
                    >
                      {temple.name}
                    </Link>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 text-xs font-medium">
                    <Link
                      to={`/map?temple=${temple.id}`}
                      className="text-[#5C514A] hover:text-[#1E1815] whitespace-nowrap"
                    >
                      Locate on Map
                    </Link>
                    <Link
                      to={`/temples/${temple.slug}`}
                      className="text-[#7C1D26] hover:underline whitespace-nowrap"
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Community Contribution Callout */}
          <aside className="lg:col-span-4 bg-[#F2ECE2] border border-[#E2D9CB] rounded-md p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
                Community Stewardship
              </p>
              <h3 className="mt-2 font-serif text-2xl font-semibold text-[#1E1815]">
                Help Document Tulunadu Heritage
              </h3>
              <p className="mt-3 text-sm text-[#5C514A] leading-relaxed">
                Know a village Daivasthana, ancient Nagabana, missing historical background, or
                upcoming annual Jathre date? Submit verified details or photographs for review by
                our directory administrators.
              </p>
            </div>
            <div className="mt-6 pt-5 border-t border-[#E2D9CB] space-y-3">
              <Link
                to="/contribute"
                className="block w-full text-center px-4 py-2.5 text-sm font-medium text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md transition-colors"
              >
                Suggest a Site or Festival
              </Link>
              <Link
                to="/about"
                className="block w-full text-center px-4 py-2 text-xs font-medium text-[#5C514A] hover:text-[#1E1815] transition-colors"
              >
                Read Data Verification Standards
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
