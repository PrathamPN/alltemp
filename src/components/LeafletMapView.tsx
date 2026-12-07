import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useNavigate } from 'react-router-dom';
import type { OsmCandidate, TempleRecord } from '../types/directory';
import { formatVerificationLabel, googleMapsDirectionsUrl } from '../types/directory';

interface LeafletMapViewProps {
  temples: TempleRecord[];
  selectedTempleId?: number | null;
  onSelectTemple?: (temple: TempleRecord) => void;
  nearbyCandidates?: OsmCandidate[];
  onAddNearbyCandidate?: (candidate: OsmCandidate) => void;
  userLocation?: { lat: number; lng: number } | null;
  flyToTarget?: { lat: number; lng: number; zoom?: number; seq: number } | null;
  onViewportCenterChange?: (lat: number, lng: number) => void;
  center?: [number, number];
  zoom?: number;
  className?: string;
  interactivePicker?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (lat: number, lng: number) => void;
  fitAllBounds?: boolean;
}

const DEFAULT_MANGALORE_CENTER: [number, number] = [12.885, 74.98];

function isMapReady(map: L.Map | null): map is L.Map {
  if (!map) return false;
  const internal = map as unknown as {
    _mapPane?: HTMLElement;
    _container?: HTMLElement;
  };
  return Boolean(
    internal._mapPane &&
      internal._container &&
      document.body.contains(internal._container)
  );
}

function createCategoryIcon(color: string, isActive: boolean) {
  const safeColor = /^#[0-9A-Fa-f]{6}$/.test(color) ? color : '#7C1D26';
  return L.divIcon({
    className: 'custom-temple-marker',
    html: `<div class="temple-marker-pin ${isActive ? 'is-active' : ''}" style="background-color: ${safeColor};"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
}

function createNearbyOsmIcon() {
  return L.divIcon({
    className: 'custom-osm-nearby-marker',
    html: `<div style="width:22px;height:22px;border-radius:9999px;background:#FAF7F2;border:2.5px solid #9A6B2F;box-shadow:0 2px 8px rgba(30,24,21,0.3);display:flex;align-items:center;justify-content:center;"><span style="width:7px;height:7px;border-radius:9999px;background:#9A6B2F;display:block;"></span></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12],
  });
}

function createUserLocationIcon() {
  return L.divIcon({
    className: 'custom-user-location-marker',
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:#1E40AF;border:3px solid #FFFFFF;box-shadow:0 0 0 4px rgba(30,64,175,0.25);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function buildPopupElement(temple: TempleRecord, onNavigate: (slug: string) => void): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'overflow-hidden bg-white text-[#1E1815]';

  if (temple.imageUrl) {
    const imgWrap = document.createElement('div');
    imgWrap.className = 'h-32 w-full bg-[#EFE7DA] overflow-hidden';
    const img = document.createElement('img');
    img.src = temple.imageUrl;
    img.alt = temple.name;
    img.referrerPolicy = 'no-referrer';
    img.className = 'w-full h-full object-cover';
    img.onerror = () => {
      imgWrap.style.display = 'none';
    };
    imgWrap.appendChild(img);
    wrapper.appendChild(imgWrap);
  }

  const body = document.createElement('div');
  body.className = 'p-3.5';

  const meta = document.createElement('div');
  meta.className = 'text-[11px] font-medium text-[#5C514A] flex items-center gap-1.5 flex-wrap';
  const catSpan = document.createElement('span');
  catSpan.style.color = temple.markerColor || '#7C1D26';
  catSpan.textContent = temple.categoryName || 'Temple';
  const sep = document.createElement('span');
  sep.textContent = '·';
  const verSpan = document.createElement('span');
  verSpan.textContent = formatVerificationLabel(temple.verificationStatus);
  meta.append(catSpan, sep, verSpan);
  body.appendChild(meta);

  const title = document.createElement('h4');
  title.className = 'font-serif text-lg font-semibold leading-snug text-[#1E1815] mt-1';
  title.textContent = temple.name;
  body.appendChild(title);

  const loc = document.createElement('p');
  loc.className = 'text-xs text-[#5C514A] mt-1';
  loc.textContent = [temple.villageTown, `${temple.taluk} Taluk`].filter(Boolean).join(', ');
  body.appendChild(loc);

  const actions = document.createElement('div');
  actions.className = 'mt-3 pt-2.5 border-t border-[#E2D9CB] flex items-center justify-between gap-2';

  const detailsBtn = document.createElement('button');
  detailsBtn.type = 'button';
  detailsBtn.className =
    'flex-1 px-3 py-1.5 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded transition-colors cursor-pointer';
  detailsBtn.textContent = 'View Details';
  detailsBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onNavigate(temple.slug);
  });

  const dirLink = document.createElement('a');
  dirLink.href = googleMapsDirectionsUrl(temple.latitude, temple.longitude, temple.name);
  dirLink.target = '_blank';
  dirLink.rel = 'noopener noreferrer';
  dirLink.className =
    'px-2.5 py-1.5 text-xs font-medium text-[#1E1815] border border-[#E2D9CB] hover:bg-[#F2ECE2] rounded transition-colors whitespace-nowrap';
  dirLink.textContent = 'Directions';

  actions.append(detailsBtn, dirLink);
  body.appendChild(actions);
  wrapper.appendChild(body);
  return wrapper;
}

function buildNearbyPopupElement(
  candidate: OsmCandidate,
  onAddDetails?: (cand: OsmCandidate) => void
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'p-3.5 bg-white text-[#1E1815]';

  const kicker = document.createElement('p');
  kicker.className = 'text-[11px] font-medium text-[#9A6B2F]';
  kicker.textContent =
    typeof candidate.distanceKm === 'number'
      ? `Nearby on OpenStreetMap · ${candidate.distanceKm} km away`
      : 'Local Site Discovered via OpenStreetMap';
  wrapper.appendChild(kicker);

  const title = document.createElement('h4');
  title.className = 'font-serif text-lg font-semibold leading-snug text-[#1E1815] mt-1';
  title.textContent = candidate.name;
  wrapper.appendChild(title);

  const addr = document.createElement('p');
  addr.className = 'text-xs text-[#5C514A] mt-1';
  addr.textContent =
    candidate.address ||
    [candidate.villageTown, `${candidate.taluk} Taluk`].filter(Boolean).join(', ');
  wrapper.appendChild(addr);

  const actions = document.createElement('div');
  actions.className = 'mt-3 pt-2.5 border-t border-[#E2D9CB] flex items-center justify-between gap-2';

  if (onAddDetails && !candidate.alreadyImported) {
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className =
      'flex-1 px-3 py-1.5 text-xs font-semibold text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded transition-colors cursor-pointer';
    addBtn.textContent = 'Add Full Details';
    addBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onAddDetails(candidate);
    });
    actions.appendChild(addBtn);
  }

  const dirLink = document.createElement('a');
  dirLink.href = googleMapsDirectionsUrl(candidate.latitude, candidate.longitude, candidate.name);
  dirLink.target = '_blank';
  dirLink.rel = 'noopener noreferrer';
  dirLink.className =
    'px-2.5 py-1.5 text-xs font-medium text-[#1E1815] border border-[#E2D9CB] hover:bg-[#F2ECE2] rounded transition-colors whitespace-nowrap';
  dirLink.textContent = 'Directions';
  actions.appendChild(dirLink);

  wrapper.appendChild(actions);
  return wrapper;
}

export function LeafletMapView({
  temples,
  selectedTempleId = null,
  onSelectTemple,
  nearbyCandidates = [],
  onAddNearbyCandidate,
  userLocation = null,
  flyToTarget = null,
  onViewportCenterChange,
  center = DEFAULT_MANGALORE_CENTER,
  zoom = 10,
  className = 'h-[500px] w-full',
  interactivePicker = false,
  pickedCoords = null,
  onPickCoords,
  fitAllBounds = false,
}: LeafletMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const nearbyLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<number, { marker: L.Marker; temple: TempleRecord }>>(new Map());
  const prevSelectedIdRef = useRef<number | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const hasFitBoundsRef = useRef(false);
  const navigate = useNavigate();

  // Keep latest callbacks in refs so marker layers are not torn down mid-animation
  const onSelectTempleRef = useRef(onSelectTemple);
  onSelectTempleRef.current = onSelectTemple;
  const onAddNearbyRef = useRef(onAddNearbyCandidate);
  onAddNearbyRef.current = onAddNearbyCandidate;
  const onViewportChangeRef = useRef(onViewportCenterChange);
  onViewportChangeRef.current = onViewportCenterChange;
  const onPickCoordsRef = useRef(onPickCoords);
  onPickCoordsRef.current = onPickCoords;
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  // Initialize Leaflet map once
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    nearbyLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const handleMoveEnd = () => {
      if (!isMapReady(map) || !onViewportChangeRef.current) return;
      const c = map.getCenter();
      onViewportChangeRef.current(Number(c.lat.toFixed(6)), Number(c.lng.toFixed(6)));
    };
    map.on('moveend', handleMoveEnd);

    const resizeTimer = window.setTimeout(() => {
      if (isMapReady(map)) {
        map.invalidateSize({ animate: false });
      }
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      try {
        map.stop();
        map.closePopup();
        map.off();
        map.remove();
      } catch {
        // Ignore teardown errors if DOM node was already detached
      }
      mapRef.current = null;
      markersLayerRef.current = null;
      nearbyLayerRef.current = null;
      userLayerRef.current = null;
      markerMapRef.current.clear();
      prevSelectedIdRef.current = null;
      pickerMarkerRef.current = null;
      hasFitBoundsRef.current = false;
    };
  }, []);

  // Coordinate picker handler
  useEffect(() => {
    const map = mapRef.current;
    if (!isMapReady(map) || !interactivePicker) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (!onPickCoordsRef.current) return;
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      onPickCoordsRef.current(lat, lng);
    };

    map.on('click', handleClick);
    return () => {
      if (isMapReady(map)) {
        map.off('click', handleClick);
      }
    };
  }, [interactivePicker]);

  // Render picked coordinates pin
  useEffect(() => {
    const map = mapRef.current;
    if (!isMapReady(map) || !interactivePicker) return;

    if (pickerMarkerRef.current) {
      pickerMarkerRef.current.remove();
      pickerMarkerRef.current = null;
    }

    if (pickedCoords && Number.isFinite(pickedCoords.lat) && Number.isFinite(pickedCoords.lng)) {
      pickerMarkerRef.current = L.marker([pickedCoords.lat, pickedCoords.lng], {
        icon: createCategoryIcon('#7C1D26', true),
      }).addTo(map);
    }
  }, [interactivePicker, pickedCoords]);

  // Render user location marker + subtle radius
  useEffect(() => {
    const map = mapRef.current;
    const layer = userLayerRef.current;
    if (!isMapReady(map) || !layer) return;
    layer.clearLayers();
    if (!userLocation) return;

    L.circle([userLocation.lat, userLocation.lng], {
      radius: 3000,
      color: '#1E40AF',
      weight: 1,
      fillColor: '#1E40AF',
      fillOpacity: 0.06,
    }).addTo(layer);

    const locPopup = document.createElement('div');
    locPopup.className = 'p-2.5 text-xs font-medium text-[#1E1815]';
    locPopup.textContent = 'Your Current Location';

    L.marker([userLocation.lat, userLocation.lng], {
      icon: createUserLocationIcon(),
      title: 'Your Current Location',
    })
      .bindPopup(locPopup)
      .addTo(layer);
  }, [userLocation]);

  // Render nearby discovered OSM candidate markers
  useEffect(() => {
    const map = mapRef.current;
    const layer = nearbyLayerRef.current;
    if (!isMapReady(map) || !layer || interactivePicker) return;
    layer.clearLayers();

    nearbyCandidates.forEach((cand) => {
      if (cand.alreadyImported) return;
      const marker = L.marker([cand.latitude, cand.longitude], {
        icon: createNearbyOsmIcon(),
        title: `${cand.name} (Nearby OpenStreetMap)`,
      });
      marker.bindPopup(
        buildNearbyPopupElement(cand, (c) => {
          if (isMapReady(mapRef.current)) {
            mapRef.current.stop();
            mapRef.current.closePopup();
          }
          onAddNearbyRef.current?.(c);
        }),
        {
          maxWidth: 270,
          minWidth: 230,
          autoPan: true,
        }
      );
      marker.addTo(layer);
    });
  }, [nearbyCandidates, interactivePicker]);

  // Render registered temple markers ONLY when temples list or picker mode changes
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!isMapReady(map) || !layer || interactivePicker) return;

    map.stop();
    map.closePopup();
    layer.clearLayers();
    markerMapRef.current.clear();

    temples.forEach((temple) => {
      if (!Number.isFinite(temple.latitude) || !Number.isFinite(temple.longitude)) return;
      const isActive = temple.id === selectedTempleId;
      const marker = L.marker([temple.latitude, temple.longitude], {
        icon: createCategoryIcon(temple.markerColor || '#7C1D26', isActive),
        title: temple.name,
      });

      const popupEl = buildPopupElement(temple, (slug) => {
        if (isMapReady(mapRef.current)) {
          mapRef.current.stop();
          mapRef.current.closePopup();
        }
        navigateRef.current(`/temples/${slug}`);
      });
      marker.bindPopup(popupEl, {
        maxWidth: 280,
        minWidth: 260,
        autoPan: false,
      });

      marker.on('click', () => {
        onSelectTempleRef.current?.(temple);
      });

      marker.addTo(layer);
      markerMapRef.current.set(temple.id, { marker, temple });
    });

    if (fitAllBounds && !hasFitBoundsRef.current && temples.length > 1 && !selectedTempleId) {
      const coords = temples
        .filter((t) => Number.isFinite(t.latitude) && Number.isFinite(t.longitude))
        .map((t) => [t.latitude, t.longitude] as [number, number]);
      if (coords.length > 1 && isMapReady(map)) {
        map.fitBounds(L.latLngBounds(coords), { padding: [36, 36], maxZoom: 12, animate: false });
        hasFitBoundsRef.current = true;
      }
    } else if (temples.length === 1 && !selectedTempleId && isMapReady(map)) {
      map.setView([temples[0].latitude, temples[0].longitude], Math.max(zoom, 14), {
        animate: false,
      });
    }
  }, [temples, interactivePicker, fitAllBounds, zoom]);

  // Update active marker icon + safely pan/open popup when selectedTempleId changes
  useEffect(() => {
    const map = mapRef.current;
    if (!isMapReady(map) || interactivePicker) return;

    const prevId = prevSelectedIdRef.current;
    if (prevId !== null && prevId !== selectedTempleId) {
      const prevEntry = markerMapRef.current.get(prevId);
      if (prevEntry) {
        prevEntry.marker.setIcon(
          createCategoryIcon(prevEntry.temple.markerColor || '#7C1D26', false)
        );
      }
    }
    prevSelectedIdRef.current = selectedTempleId ?? null;

    if (!selectedTempleId) return;
    const entry = markerMapRef.current.get(selectedTempleId);
    if (!entry) return;

    entry.marker.setIcon(createCategoryIcon(entry.temple.markerColor || '#7C1D26', true));
    map.stop();
    map.setView([entry.temple.latitude, entry.temple.longitude], Math.max(map.getZoom(), 13), {
      animate: true,
      duration: 0.45,
    });
    if (!entry.marker.isPopupOpen()) {
      entry.marker.openPopup();
    }
  }, [selectedTempleId, temples, interactivePicker]);

  // Programmatic flyTo (e.g. Near Me or nearby OSM item click)
  useEffect(() => {
    const map = mapRef.current;
    if (!isMapReady(map) || !flyToTarget) return;
    map.stop();
    map.setView([flyToTarget.lat, flyToTarget.lng], flyToTarget.zoom ?? 13, {
      animate: true,
      duration: 0.5,
    });
  }, [flyToTarget]);

  return (
    <div
      ref={containerRef}
      className={`relative z-10 overflow-hidden ${className}`}
      aria-label="Interactive map of Dakshina Kannada temples and Daivasthanas"
    />
  );
}
