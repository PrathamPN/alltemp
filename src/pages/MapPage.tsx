import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Crosshair,
  Filter,
  Navigation,
  Plus,
  Radar,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  adminCreateTemple,
  createSubmission,
  fetchCategories,
  fetchNearbyOsmTemples,
  fetchTemples,
} from '../lib/api';
import {
  CategoryRecord,
  DAKSHINA_KANNADA_TALUKS,
  formatVerificationLabel,
  googleMapsDirectionsUrl,
  haversineDistanceKm,
  OsmCandidate,
  TempleRecord,
} from '../types/directory';
import { LeafletMapView } from '../components/LeafletMapView';

const INITIAL_LOCAL_FORM = {
  name: '',
  categoryId: 1,
  mainDeity: '',
  address: '',
  villageTown: '',
  taluk: 'Mangaluru',
  latitude: 12.8703,
  longitude: 74.8408,
  contactInfo: '',
  timings: '',
  historicalBackground: '',
  culturalSignificance: '',
  architecture: '',
  rituals: '',
  annualFestivals: '',
  specialPoojas: '',
  sourceName: 'Local Map Discovery',
  sourceUrl: '',
  submitterName: '',
};

export function MapPage() {
  const [searchParams] = useSearchParams();
  const initialTempleParam = searchParams.get('temple');
  const { profile, getIdToken } = useAuth();

  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [temples, setTemples] = useState<TempleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [selectedTaluk, setSelectedTaluk] = useState('all');
  const [selectedVerification, setSelectedVerification] = useState('all');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedTempleId, setSelectedTempleId] = useState<number | null>(
    initialTempleParam && /^\d+$/.test(initialTempleParam) ? Number(initialTempleParam) : null
  );
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  // Near Me & Live Local Area Scan
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [viewportCenter, setViewportCenter] = useState<{ lat: number; lng: number }>({
    lat: 12.875,
    lng: 74.85,
  });
  const [flyToTarget, setFlyToTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    seq: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [scanningLocal, setScanningLocal] = useState(false);
  const [nearbyCandidates, setNearbyCandidates] = useState<OsmCandidate[]>([]);
  const [sidebarMode, setSidebarMode] = useState<'directory' | 'nearby'>('directory');

  // Add Local Temple with Full Details Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [localForm, setLocalForm] = useState(INITIAL_LOCAL_FORM);
  const [savingLocal, setSavingLocal] = useState(false);

  const loadDirectory = useCallback(async () => {
    try {
      const [cats, temps] = await Promise.all([fetchCategories(), fetchTemples({ sort: 'name' })]);
      setCategories(cats);
      setTemples(temps);
    } catch (err: any) {
      setError(err.message || 'Unable to load map locations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const scanAroundCoords = useCallback(
    async (lat: number, lng: number, radiusKm = 5) => {
      setScanningLocal(true);
      setError(null);
      try {
        const res = await fetchNearbyOsmTemples(lat, lng, radiusKm);
        setNearbyCandidates(res.candidates);
        setSidebarMode('nearby');
        if (res.candidates.length === 0) {
          setNotice(
            `No additional OpenStreetMap shrines found within ${radiusKm} km. Try panning or adding a local temple directly.`
          );
        } else {
          setNotice(
            `Discovered ${res.candidates.length} local temples & shrines within ${radiusKm} km on the map. Click any site to add full details.`
          );
        }
      } catch (err: any) {
        setError(err.message || 'Unable to scan local temples on map right now.');
      } finally {
        setScanningLocal(false);
      }
    },
    []
  );

  const handleFindNearMe = () => {
    if (!navigator.geolocation) {
      setError('Location access is not available in this browser. Pan the map and use "Scan Map Area".');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setUserLocation({ lat, lng });
        setViewportCenter({ lat, lng });
        setFlyToTarget({ lat, lng, zoom: 13, seq: Date.now() });
        setLocating(false);
        scanAroundCoords(lat, lng, 6);
      },
      () => {
        setLocating(false);
        // Fallback gracefully to scanning central Mangalore area on map
        setNotice(
          'Location permission unavailable — scanning local temples around the visible map center instead.'
        );
        scanAroundCoords(viewportCenter.lat, viewportCenter.lng, 5);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const openAddLocalModal = useCallback(
    (candidate?: OsmCandidate) => {
      const matchedCat = candidate
        ? categories.find((c) => c.slug === candidate.suggestedCategorySlug)
        : categories[0];

      setLocalForm({
        ...INITIAL_LOCAL_FORM,
        name: candidate?.name || '',
        categoryId: matchedCat?.id ?? categories[0]?.id ?? 1,
        address: candidate?.address || '',
        villageTown: candidate?.villageTown || '',
        taluk: candidate?.taluk || 'Mangaluru',
        latitude: candidate?.latitude ?? viewportCenter.lat,
        longitude: candidate?.longitude ?? viewportCenter.lng,
        sourceName: candidate
          ? `OpenStreetMap (${candidate.osmId}) + Local Details`
          : 'Local Map Contribution',
        sourceUrl: candidate ? `https://www.openstreetmap.org/${candidate.osmId}` : '',
        submitterName: profile?.displayName || profile?.email || '',
      });
      setAddModalOpen(true);
    },
    [categories, viewportCenter, profile]
  );

  const handleSaveLocalTemple = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLocal(true);
    setError(null);
    try {
      if (profile?.role === 'admin') {
        const token = await getIdToken();
        if (token) {
          const created = await adminCreateTemple(token, {
            ...localForm,
            verificationStatus: 'community_verified',
            lastVerifiedAt: new Date().toISOString().slice(0, 10),
            isFeatured: false,
          });
          setAddModalOpen(false);
          setNotice(`Added "${created.name}" directly to the live map and directory.`);
          await loadDirectory();
          setSelectedTempleId(created.id);
          setSidebarMode('directory');
          return;
        }
      }

      // Public / contributor flow -> submits full temple details to review queue
      const res = await createSubmission({
        submissionType: 'new_temple',
        submitterName: localForm.submitterName.trim() || 'Local Map Contributor',
        payload: {
          name: localForm.name.trim(),
          categoryId: localForm.categoryId,
          mainDeity: localForm.mainDeity.trim() || null,
          address: localForm.address.trim() || null,
          villageTown: localForm.villageTown.trim() || null,
          taluk: localForm.taluk,
          latitude: Number(localForm.latitude),
          longitude: Number(localForm.longitude),
          contactInfo: localForm.contactInfo.trim() || null,
          timings: localForm.timings.trim() || null,
          historicalBackground: localForm.historicalBackground.trim() || null,
          culturalSignificance: localForm.culturalSignificance.trim() || null,
          architecture: localForm.architecture.trim() || null,
          rituals: localForm.rituals.trim() || null,
          annualFestivals: localForm.annualFestivals.trim() || null,
          specialPoojas: localForm.specialPoojas.trim() || null,
          sourceUrl: localForm.sourceUrl.trim() || null,
        },
      });
      setAddModalOpen(false);
      setNotice(res.message);
    } catch (err: any) {
      setError(err.message || 'Could not save local temple details.');
    } finally {
      setSavingLocal(false);
    }
  };

  const toggleCategory = (slug: string) => {
    setSelectedCategories((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const filteredTemples = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = temples.filter((t) => {
      if (selectedCategories.length > 0 && !selectedCategories.includes(t.categorySlug || '')) {
        return false;
      }
      if (selectedTaluk !== 'all' && t.taluk.toLowerCase() !== selectedTaluk.toLowerCase()) {
        return false;
      }
      if (selectedVerification !== 'all' && t.verificationStatus !== selectedVerification) {
        return false;
      }
      if (q) {
        const hay = [t.name, t.mainDeity, t.villageTown, t.taluk, t.address, t.categoryName]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (userLocation) {
      return [...list].sort(
        (a, b) =>
          haversineDistanceKm(userLocation.lat, userLocation.lng, a.latitude, a.longitude) -
          haversineDistanceKm(userLocation.lat, userLocation.lng, b.latitude, b.longitude)
      );
    }
    return list;
  }, [temples, selectedCategories, selectedTaluk, selectedVerification, search, userLocation]);

  const resetFilters = () => {
    setSearch('');
    setSelectedTaluk('all');
    setSelectedVerification('all');
    setSelectedCategories([]);
    setSelectedTempleId(null);
  };

  const hasFilters =
    Boolean(search.trim()) ||
    selectedTaluk !== 'all' ||
    selectedVerification !== 'all' ||
    selectedCategories.length > 0;

  return (
    <div className="relative flex flex-col lg:flex-row h-[calc(100vh-4rem)] overflow-hidden bg-[#FAF7F2]">
      {/* Mobile Filter Bar Trigger */}
      <div className="lg:hidden flex items-center justify-between gap-3 px-4 py-2.5 bg-white border-b border-[#E2D9CB] z-20">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#1E1815] truncate">
            Dakshina Kannada Sacred Map
          </p>
          <p className="text-[11px] text-[#5C514A] tabular-nums">
            Showing {filteredTemples.length} directory sites
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobilePanelOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E1815] bg-[#F2ECE2] border border-[#D8CCBA] rounded-md cursor-pointer"
        >
          <Filter className="w-3.5 h-3.5" />
          <span>{mobilePanelOpen ? 'Show Map' : 'Filters & Nearby'}</span>
        </button>
      </div>

      {/* Left Sidebar: Near Me, Local Discovery, Filters & Directory List */}
      <aside
        className={`${
          mobilePanelOpen ? 'flex' : 'hidden'
        } lg:flex flex-col w-full lg:w-[415px] xl:w-[445px] shrink-0 bg-[#FAF7F2] border-r border-[#E2D9CB] h-full overflow-hidden z-20`}
      >
        <div className="p-4 sm:p-5 border-b border-[#E2D9CB] bg-white space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="font-serif text-2xl font-semibold text-[#1E1815]">
                Interactive Regional Map
              </h1>
              <p className="text-xs text-[#5C514A] tabular-nums">
                {loading
                  ? 'Loading sacred locations...'
                  : `${filteredTemples.length} registered · ${nearbyCandidates.length} local map finds`}
              </p>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#7C1D26] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>

          {/* Near Me & Local Map Discovery Action Bar */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={locating || scanningLocal}
              onClick={handleFindNearMe}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] disabled:opacity-60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{locating ? 'Locating...' : 'Near Me'}</span>
            </button>
            <button
              type="button"
              disabled={scanningLocal}
              onClick={() => scanAroundCoords(viewportCenter.lat, viewportCenter.lng, 5)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1E1815] bg-[#F2ECE2] hover:bg-[#E9DEC9] border border-[#D8CCBA] disabled:opacity-60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Radar className="w-3.5 h-3.5 text-[#9A6B2F]" />
              <span>{scanningLocal ? 'Scanning...' : 'Scan Map Area'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => openAddLocalModal()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#7C1D26] bg-white hover:bg-[#FAF7F2] border border-[#7C1D26]/35 rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add a Local Temple at Map Center (Full Details)</span>
          </button>

          {/* Directory vs Local Map Finds Tabs */}
          <div className="flex items-center p-0.5 bg-[#E9DEC9]/70 rounded-md text-xs">
            <button
              type="button"
              onClick={() => setSidebarMode('directory')}
              className={`flex-1 py-1.5 rounded font-medium transition-colors cursor-pointer ${
                sidebarMode === 'directory'
                  ? 'bg-white text-[#1E1815] shadow-xs'
                  : 'text-[#5C514A] hover:text-[#1E1815]'
              }`}
            >
              Directory ({filteredTemples.length})
            </button>
            <button
              type="button"
              onClick={() => setSidebarMode('nearby')}
              className={`flex-1 py-1.5 rounded font-medium transition-colors cursor-pointer ${
                sidebarMode === 'nearby'
                  ? 'bg-white text-[#1E1815] shadow-xs'
                  : 'text-[#5C514A] hover:text-[#1E1815]'
              }`}
            >
              Local Nearby ({nearbyCandidates.length})
            </button>
          </div>

          {sidebarMode === 'directory' && (
            <>
              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#5C514A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search temples, Daivasthanas, villages..."
                  aria-label="Search map locations"
                  className="w-full pl-9 pr-8 py-2 text-sm bg-[#FAF7F2] border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5C514A] hover:text-[#1E1815] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Taluk + Verification Row */}
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={selectedTaluk}
                  onChange={(e) => setSelectedTaluk(e.target.value)}
                  aria-label="Filter map by taluk"
                  className="px-2.5 py-1.5 text-xs bg-[#FAF7F2] border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                >
                  <option value="all">All Taluks</option>
                  {DAKSHINA_KANNADA_TALUKS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedVerification}
                  onChange={(e) => setSelectedVerification(e.target.value)}
                  aria-label="Filter map by verification status"
                  className="px-2.5 py-1.5 text-xs bg-[#FAF7F2] border border-[#D8CCBA] rounded-md focus:outline-none focus:border-[#7C1D26]"
                >
                  <option value="all">All Verification</option>
                  <option value="verified">Verified Only</option>
                  <option value="community_verified">Community Verified</option>
                  <option value="unverified">Unverified Drafts</option>
                </select>
              </div>

              {/* Interactive Category Filter Buttons */}
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => {
                  const active = selectedCategories.includes(cat.slug);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.slug)}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] rounded border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#1E1815] text-[#FAF7F2] border-[#1E1815]'
                          : 'bg-[#FAF7F2] text-[#1E1815] border-[#D8CCBA] hover:border-[#9A6B2F]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0 border border-white/60"
                        style={{ backgroundColor: cat.markerColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate max-w-[140px]">{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Notifications */}
        {notice && (
          <div className="px-4 py-2.5 bg-[#F2ECE2] border-b border-[#E2D9CB] text-xs text-[#1E1815] flex items-start justify-between gap-2">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-[#5C514A] hover:text-[#1E1815] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {error && (
          <div className="px-4 py-2.5 bg-[#7C1D26]/8 border-b border-[#7C1D26]/20 text-xs text-[#7C1D26]">
            {error}
          </div>
        )}

        {/* Scrollable Sidebar List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#E2D9CB]">
          {sidebarMode === 'directory' ? (
            !loading && filteredTemples.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#5C514A]">
                No directory locations match your active map filters.
              </div>
            ) : (
              filteredTemples.map((temple) => {
                const isSelected = temple.id === selectedTempleId;
                const distKm = userLocation
                  ? haversineDistanceKm(
                      userLocation.lat,
                      userLocation.lng,
                      temple.latitude,
                      temple.longitude
                    )
                  : null;
                return (
                  <div
                    key={temple.id}
                    onClick={() => {
                      setSelectedTempleId(temple.id);
                      setMobilePanelOpen(false);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedTempleId(temple.id);
                        setMobilePanelOpen(false);
                      }
                    }}
                    className={`p-4 cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#F2ECE2]' : 'bg-[#FAF7F2] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#5C514A]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: temple.markerColor || '#7C1D26' }}
                          aria-hidden="true"
                        />
                        <span className="font-medium truncate">{temple.categoryName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{formatVerificationLabel(temple.verificationStatus)}</span>
                      </div>
                      {distKm !== null && (
                        <span className="font-mono tabular-nums font-semibold text-[#7C1D26] shrink-0">
                          {distKm} km
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 font-serif text-lg font-semibold text-[#1E1815] leading-snug">
                      {temple.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#5C514A]">
                      {temple.villageTown ? `${temple.villageTown}, ` : ''}
                      {temple.taluk} Taluk
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      <span className="font-mono tabular-nums text-[11px] text-[#8A7F76]">
                        {temple.latitude.toFixed(4)}° N, {temple.longitude.toFixed(4)}° E
                      </span>
                      <div className="flex items-center gap-3">
                        <a
                          href={googleMapsDirectionsUrl(temple.latitude, temple.longitude, temple.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[#5C514A] hover:text-[#7C1D26]"
                        >
                          <Navigation className="w-3 h-3" />
                          Directions
                        </a>
                        <Link
                          to={`/temples/${temple.slug}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-semibold text-[#7C1D26] hover:underline"
                        >
                          View Details
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })
            )
          ) : nearbyCandidates.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-[#5C514A]">
                Click <strong>Near Me</strong> or pan the map to your neighborhood and press{' '}
                <strong>Scan Map Area</strong> to discover local temples and Daivasthanas mapped on
                OpenStreetMap.
              </p>
              <button
                type="button"
                onClick={() => scanAroundCoords(viewportCenter.lat, viewportCenter.lng, 5)}
                className="px-4 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] rounded-md cursor-pointer"
              >
                Scan Current Map Area
              </button>
            </div>
          ) : (
            nearbyCandidates.map((cand) => (
              <div
                key={cand.osmId}
                onClick={() => {
                  setFlyToTarget({
                    lat: cand.latitude,
                    lng: cand.longitude,
                    zoom: 15,
                    seq: Date.now(),
                  });
                  setMobilePanelOpen(false);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setFlyToTarget({
                      lat: cand.latitude,
                      lng: cand.longitude,
                      zoom: 15,
                      seq: Date.now(),
                    });
                  }
                }}
                className="p-4 bg-[#FAF7F2] hover:bg-white cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#9A6B2F]">
                  <span>Local OpenStreetMap Find · {cand.taluk}</span>
                  {typeof cand.distanceKm === 'number' && (
                    <span className="font-mono tabular-nums font-semibold">{cand.distanceKm} km</span>
                  )}
                </div>
                <h2 className="mt-1 font-serif text-lg font-semibold text-[#1E1815] leading-snug">
                  {cand.name}
                </h2>
                <p className="mt-0.5 text-xs text-[#5C514A]">
                  {cand.address || cand.villageTown || `${cand.taluk} Taluk`}
                </p>
                <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                  {cand.alreadyImported ? (
                    <span className="text-[#1F6B48] font-medium">Already in Directory</span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openAddLocalModal(cand);
                      }}
                      className="px-3 py-1 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded cursor-pointer"
                    >
                      Add Full Details
                    </button>
                  )}
                  <a
                    href={googleMapsDirectionsUrl(cand.latitude, cand.longitude, cand.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-[#5C514A] hover:text-[#7C1D26]"
                  >
                    <Navigation className="w-3 h-3" />
                    Directions
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Right Full Interactive Leaflet Map */}
      <section className="flex-1 relative h-full min-h-[360px]">
        <LeafletMapView
          temples={filteredTemples}
          selectedTempleId={selectedTempleId}
          onSelectTemple={(temple) => setSelectedTempleId(temple.id)}
          nearbyCandidates={nearbyCandidates}
          onAddNearbyCandidate={(cand) => openAddLocalModal(cand)}
          userLocation={userLocation}
          flyToTarget={flyToTarget}
          onViewportCenterChange={(lat, lng) => setViewportCenter({ lat, lng })}
          center={[12.885, 74.92]}
          zoom={11}
          className="h-full w-full"
          fitAllBounds={!selectedTempleId && !userLocation}
        />
      </section>

      {/* Add Local Temple with Full Details Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1815]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAddModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Add local temple details"
        >
          <form
            onSubmit={handleSaveLocalTemple}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#FAF7F2] border border-[#E2D9CB] rounded-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2D9CB]">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[#9A6B2F]">
                  Local Map Documentation
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
                  Add Local Temple &amp; Complete Details
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1.5 hover:bg-[#F2ECE2] rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Temple / Daivasthana Name *</label>
                <input
                  type="text"
                  required
                  value={localForm.name}
                  onChange={(e) => setLocalForm({ ...localForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Category *</label>
                <select
                  value={localForm.categoryId}
                  onChange={(e) =>
                    setLocalForm({ ...localForm, categoryId: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Main Deity / Daiva</label>
                <input
                  type="text"
                  value={localForm.mainDeity}
                  onChange={(e) => setLocalForm({ ...localForm, mainDeity: e.target.value })}
                  placeholder="e.g., Lord Shiva, Panjurli Daiva"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Village / Town</label>
                <input
                  type="text"
                  value={localForm.villageTown}
                  onChange={(e) => setLocalForm({ ...localForm, villageTown: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Taluk *</label>
                <select
                  value={localForm.taluk}
                  onChange={(e) => setLocalForm({ ...localForm, taluk: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                >
                  {DAKSHINA_KANNADA_TALUKS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold mb-1">Latitude *</label>
                <input
                  type="number"
                  step="0.000001"
                  required
                  value={localForm.latitude}
                  onChange={(e) =>
                    setLocalForm({ ...localForm, latitude: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 font-mono text-xs bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold mb-1">Longitude *</label>
                <input
                  type="number"
                  step="0.000001"
                  required
                  value={localForm.longitude}
                  onChange={(e) =>
                    setLocalForm({ ...localForm, longitude: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 font-mono text-xs bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold mb-1">Temple Timings</label>
                <input
                  type="text"
                  value={localForm.timings}
                  onChange={(e) => setLocalForm({ ...localForm, timings: e.target.value })}
                  placeholder="e.g., 6:00 AM – 1:00 PM"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Full Address</label>
                <input
                  type="text"
                  value={localForm.address}
                  onChange={(e) => setLocalForm({ ...localForm, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Contact Info (Optional)</label>
                <input
                  type="text"
                  value={localForm.contactInfo}
                  onChange={(e) => setLocalForm({ ...localForm, contactInfo: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Historical Background</label>
              <textarea
                rows={2}
                value={localForm.historicalBackground}
                onChange={(e) =>
                  setLocalForm({ ...localForm, historicalBackground: e.target.value })
                }
                placeholder="Origin, local history, or lineage..."
                className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Cultural Significance</label>
                <textarea
                  rows={2}
                  value={localForm.culturalSignificance}
                  onChange={(e) =>
                    setLocalForm({ ...localForm, culturalSignificance: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Architecture</label>
                <textarea
                  rows={2}
                  value={localForm.architecture}
                  onChange={(e) => setLocalForm({ ...localForm, architecture: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Rituals &amp; Practices</label>
                <textarea
                  rows={2}
                  value={localForm.rituals}
                  onChange={(e) => setLocalForm({ ...localForm, rituals: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Important Annual Festivals</label>
                <textarea
                  rows={2}
                  value={localForm.annualFestivals}
                  onChange={(e) =>
                    setLocalForm({ ...localForm, annualFestivals: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Special Poojas &amp; Offerings</label>
                <textarea
                  rows={2}
                  value={localForm.specialPoojas}
                  onChange={(e) => setLocalForm({ ...localForm, specialPoojas: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
            </div>

            {profile?.role !== 'admin' && (
              <div>
                <label className="block text-xs font-semibold mb-1">Your Name (for verification credit) *</label>
                <input
                  type="text"
                  required
                  value={localForm.submitterName}
                  onChange={(e) => setLocalForm({ ...localForm, submitterName: e.target.value })}
                  placeholder="Your name"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CCBA] rounded-md"
                />
              </div>
            )}

            <div className="pt-3 border-t border-[#E2D9CB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#5C514A]">
                {profile?.role === 'admin'
                  ? 'Signed in as Admin — this temple will publish immediately to the map.'
                  : 'Submitted details will be verified by an administrator before public listing.'}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 text-xs border border-[#D8CCBA] rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLocal}
                  className="px-5 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md cursor-pointer disabled:opacity-60"
                >
                  {savingLocal
                    ? 'Saving...'
                    : profile?.role === 'admin'
                      ? 'Publish Local Temple'
                      : 'Submit Local Temple'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
