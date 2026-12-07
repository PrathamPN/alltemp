import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LayoutGrid, List, MapPin, Search, X } from 'lucide-react';
import { fetchCategories, fetchTemples } from '../lib/api';
import {
  CategoryRecord,
  DAKSHINA_KANNADA_TALUKS,
  formatVerificationLabel,
  googleMapsDirectionsUrl,
  TempleRecord,
} from '../types/directory';
import { HeritageImage } from '../components/HeritageImage';

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [taluk, setTaluk] = useState(searchParams.get('taluk') || 'all');
  const [town, setTown] = useState(searchParams.get('town') || 'all');
  const [verification, setVerification] = useState(searchParams.get('verification') || 'all');
  const [sort, setSort] = useState<'name' | 'location' | 'recent'>(
    (searchParams.get('sort') as 'name' | 'location' | 'recent') || 'name'
  );
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [temples, setTemples] = useState<TempleRecord[]>([]);
  const [allTowns, setAllTowns] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
  }, []);

  // Load distinct towns for dropdown
  useEffect(() => {
    fetchTemples({ taluk: taluk !== 'all' ? taluk : undefined })
      .then((rows) => {
        const towns = Array.from(
          new Set(rows.map((r) => r.villageTown).filter((v): v is string => Boolean(v && v.trim())))
        ).sort((a, b) => a.localeCompare(b));
        setAllTowns(towns);
      })
      .catch(() => {});
  }, [taluk]);

  // Sync URL query params and fetch filtered temples
  useEffect(() => {
    const nextParams = new URLSearchParams();
    if (search.trim()) nextParams.set('search', search.trim());
    if (category !== 'all') nextParams.set('category', category);
    if (taluk !== 'all') nextParams.set('taluk', taluk);
    if (town !== 'all') nextParams.set('town', town);
    if (verification !== 'all') nextParams.set('verification', verification);
    if (sort !== 'name') nextParams.set('sort', sort);
    setSearchParams(nextParams, { replace: true });

    let active = true;
    setLoading(true);
    setError(null);

    fetchTemples({
      search: search.trim() || undefined,
      category: category !== 'all' ? category : undefined,
      taluk: taluk !== 'all' ? taluk : undefined,
      town: town !== 'all' ? town : undefined,
      verificationStatus: verification !== 'all' ? verification : undefined,
      sort,
    })
      .then((rows) => {
        if (!active) return;
        setTemples(rows);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load directory.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, category, taluk, town, verification, sort, setSearchParams]);

  const hasFilters = useMemo(
    () =>
      Boolean(search.trim()) ||
      category !== 'all' ||
      taluk !== 'all' ||
      town !== 'all' ||
      verification !== 'all',
    [search, category, taluk, town, verification]
  );

  const resetFilters = () => {
    setSearch('');
    setCategory('all');
    setTaluk('all');
    setTown('all');
    setVerification('all');
    setSort('name');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E2D9CB]">
        <div>
          <p className="text-xs font-medium tracking-widest uppercase text-[#9A6B2F]">
            Dakshina Kannada Directory
          </p>
          <h1 className="mt-1.5 font-serif text-4xl sm:text-5xl font-semibold text-[#1E1815]">
            Explore Temples &amp; Daivasthanas
          </h1>
          <p className="mt-2 text-sm text-[#5C514A] max-w-2xl">
            Browse sacred places across Mangaluru, Bantwal, Puttur, Sullia, Belthangady, Moodbidri,
            Kadaba, and Ullal.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/map"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#1E1815] bg-white border border-[#E2D9CB] hover:border-[#9A6B2F] rounded-md transition-colors whitespace-nowrap"
          >
            <MapPin className="w-4 h-4 text-[#7C1D26]" />
            <span>View on Map</span>
          </Link>
        </div>
      </div>

      {/* Filter & Sort Toolbar */}
      <div className="mt-6 p-4 sm:p-5 bg-[#F2ECE2]/65 border border-[#E2D9CB] rounded-md space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search */}
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-[#5C514A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, deity, or village..."
              aria-label="Search temples by name, deity, or village"
              className="w-full pl-10 pr-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
            />
          </div>

          {/* Category */}
          <div className="md:col-span-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Taluk */}
          <div className="md:col-span-2">
            <select
              value={taluk}
              onChange={(e) => {
                setTaluk(e.target.value);
                setTown('all');
              }}
              aria-label="Filter by taluk"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
            >
              <option value="all">All Taluks</option>
              {DAKSHINA_KANNADA_TALUKS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* Town / Village */}
          <div className="md:col-span-3">
            <select
              value={town}
              onChange={(e) => setTown(e.target.value)}
              aria-label="Filter by village or town"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
            >
              <option value="all">All Villages / Towns</option>
              {allTowns.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Second Row: Verification, Sort, Count, Grid/List toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2D9CB]">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={verification}
              onChange={(e) => setVerification(e.target.value)}
              aria-label="Filter by verification status"
              className="px-3 py-1.5 text-xs bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
            >
              <option value="all">All Verification States</option>
              <option value="verified">Verified Records Only</option>
              <option value="community_verified">Community Verified</option>
              <option value="unverified">Unverified Drafts (OSM)</option>
            </select>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as 'name' | 'location' | 'recent')}
              aria-label="Sort temples"
              className="px-3 py-1.5 text-xs bg-white border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
            >
              <option value="name">Sort: Name (A–Z)</option>
              <option value="location">Sort: Location (Taluk &amp; Town)</option>
              <option value="recent">Sort: Recently Added</option>
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#7C1D26] hover:underline cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Clear Filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xs text-[#5C514A] tabular-nums">
              {loading ? 'Loading...' : `${temples.length} ${temples.length === 1 ? 'site' : 'sites'}`}
            </span>

            <div className="inline-flex items-center p-0.5 bg-[#E9DEC9]/70 rounded-md">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#1E1815] shadow-xs'
                    : 'text-[#5C514A] hover:text-[#1E1815]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white text-[#1E1815] shadow-xs'
                    : 'text-[#5C514A] hover:text-[#1E1815]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      {error && (
        <div className="mt-6 p-4 border border-[#7C1D26]/30 bg-[#7C1D26]/5 rounded-md text-sm text-[#7C1D26]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-80 bg-[#F2ECE2] rounded-md animate-pulse" />
          ))}
        </div>
      ) : temples.length === 0 ? (
        <div className="mt-10 p-10 text-center bg-white border border-[#E2D9CB] rounded-md">
          <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
            No matching temples or Daivasthanas found
          </h2>
          <p className="mt-2 text-sm text-[#5C514A] max-w-md mx-auto">
            Try clearing a filter, searching another taluk, or help expand the archive by submitting
            a site from your village.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-sm font-medium text-[#1E1815] border border-[#D8CCBA] rounded-md hover:bg-[#F2ECE2] cursor-pointer"
              >
                Reset Filters
              </button>
            )}
            <Link
              to="/contribute"
              className="px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md"
            >
              Suggest a Site
            </Link>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {temples.map((temple) => (
            <article
              key={temple.id}
              className="flex flex-col bg-white border border-[#E2D9CB] rounded-md overflow-hidden hover:border-[#9A6B2F] transition-colors"
            >
              <Link to={`/temples/${temple.slug}`} className="block">
                <HeritageImage
                  src={temple.imageUrl}
                  alt={temple.name}
                  title={temple.name}
                  subtitle={`${temple.taluk} Taluk`}
                  aspectClassName="aspect-[16/10]"
                />
              </Link>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5C514A]">
                    <span className="font-medium" style={{ color: temple.markerColor || '#7C1D26' }}>
                      {temple.categoryName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatVerificationLabel(temple.verificationStatus)}</span>
                  </div>
                  <h2 className="mt-2 font-serif text-2xl font-semibold text-[#1E1815] leading-snug">
                    <Link
                      to={`/temples/${temple.slug}`}
                      className="hover:text-[#7C1D26] transition-colors"
                    >
                      {temple.name}
                    </Link>
                  </h2>
                  <p className="mt-1.5 text-xs text-[#5C514A]">
                    {temple.villageTown ? `${temple.villageTown}, ` : ''}
                    {temple.taluk} Taluk
                  </p>
                  <p className="mt-2.5 text-sm text-[#5C514A] line-clamp-2">
                    {temple.mainDeity
                      ? `Deity / Daiva: ${temple.mainDeity}`
                      : temple.historicalBackground || 'Information not available.'}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#F2ECE2] flex items-center justify-between gap-3">
                  <Link
                    to={`/temples/${temple.slug}`}
                    className="px-3.5 py-1.5 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded transition-colors whitespace-nowrap"
                  >
                    View Details
                  </Link>
                  <div className="flex items-center gap-3 text-xs font-medium text-[#5C514A]">
                    <Link
                      to={`/map?temple=${temple.id}`}
                      className="hover:text-[#7C1D26] whitespace-nowrap"
                    >
                      On Map
                    </Link>
                    <a
                      href={googleMapsDirectionsUrl(temple.latitude, temple.longitude, temple.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#7C1D26] whitespace-nowrap"
                    >
                      Directions
                    </a>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-8 divide-y divide-[#E2D9CB] border-y border-[#E2D9CB] bg-white">
          {temples.map((temple) => (
            <article
              key={temple.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-5 hover:bg-[#FAF7F2]/60 transition-colors"
            >
              <Link to={`/temples/${temple.slug}`} className="w-full sm:w-40 shrink-0 rounded overflow-hidden">
                <HeritageImage
                  src={temple.imageUrl}
                  alt={temple.name}
                  title={temple.name}
                  aspectClassName="aspect-[16/10]"
                />
              </Link>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C514A]">
                  <span className="font-medium" style={{ color: temple.markerColor || '#7C1D26' }}>
                    {temple.categoryName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {temple.villageTown ? `${temple.villageTown}, ` : ''}
                    {temple.taluk} Taluk
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatVerificationLabel(temple.verificationStatus)}</span>
                </div>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1E1815]">
                  <Link
                    to={`/temples/${temple.slug}`}
                    className="hover:text-[#7C1D26] transition-colors"
                  >
                    {temple.name}
                  </Link>
                </h2>
                <p className="mt-1 text-sm text-[#5C514A] line-clamp-2">
                  {temple.mainDeity
                    ? `${temple.mainDeity}${temple.address ? ` — ${temple.address}` : ''}`
                    : temple.address || 'Information not available.'}
                </p>
                <p className="mt-1.5 text-xs font-mono tabular-nums text-[#8A7F76]">
                  {temple.latitude.toFixed(4)}° N, {temple.longitude.toFixed(4)}° E
                </p>
              </div>
              <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0 w-full sm:w-auto">
                <Link
                  to={`/temples/${temple.slug}`}
                  className="px-4 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded whitespace-nowrap"
                >
                  View Details
                </Link>
                <a
                  href={googleMapsDirectionsUrl(temple.latitude, temple.longitude, temple.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-[#5C514A] hover:text-[#7C1D26] whitespace-nowrap"
                >
                  Google Maps Directions
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
