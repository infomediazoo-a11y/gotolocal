import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowRight, MapPin, Search, X } from 'lucide-react';
import {
  getPlaceDisplaySlug,
  PlaceRow,
  resolveFallbackPlaceImage,
  TagInfo,
} from '../services/placeEngine';
import {
  formatDistance,
  haversineDistanceKm,
  UserLocation,
} from '../services/locationService';

interface PlaceMapViewProps {
  parentPlace: PlaceRow;
  childrenPlaces: PlaceRow[];
  childThemesById: Record<string, TagInfo[]>;
  userLocation: UserLocation | null;
  onSelectPlace: (slug: string) => void;
  onCloseMap: () => void;
}

function createPinIcon(active: boolean) {
  const fill = active ? '#0f766e' : '#2563eb';
  const size = active ? 34 : 28;
  return L.divIcon({
    className: 'gotolocal-map-pin',
    html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="#ffffff" stroke-width="1.8" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.35)); transform: translate(-50%, -100%);"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -size + 4],
  });
}

function createUserLocationIcon() {
  return L.divIcon({
    className: 'gotolocal-user-dot',
    html: `<div style="width:16px;height:16px;border-radius:9999px;background:#0f766e;border:3px solid #ffffff;box-shadow:0 0 0 4px rgba(15,118,110,0.28);transform:translate(-50%,-50%);"></div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function PlaceMapView({
  parentPlace,
  childrenPlaces,
  childThemesById,
  userLocation,
  onSelectPlace,
  onCloseMap,
}: PlaceMapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<string, L.Marker>>(new Map());

  const [query, setQuery] = useState('');
  const [selectedThemeId, setSelectedThemeId] = useState<string>('ALL');
  const [activePlaceId, setActivePlaceId] = useState<string | null>(null);

  // Kootaan teemat alipaikoista filtteripillereitä varten
  const availableThemes = useMemo(() => {
    const map = new Map<string, TagInfo>();
    childrenPlaces.forEach((p) => {
      const list =
        childThemesById[p.id] ||
        (p.place_id ? childThemesById[p.place_id] : undefined) ||
        [];
      list.forEach((t) => {
        if (!map.has(t.tag_id)) map.set(t.tag_id, t);
      });
    });
    return Array.from(map.values()).slice(0, 8);
  }, [childrenPlaces, childThemesById]);

  const mappablePlaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = childrenPlaces
      .filter((p) => {
        if (selectedThemeId !== 'ALL') {
          const themes =
            childThemesById[p.id] ||
            (p.place_id ? childThemesById[p.place_id] : undefined) ||
            [];
          if (!themes.some((t) => t.tag_id === selectedThemeId)) return false;
        }
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.place_type || p.type || '').toLowerCase().includes(q) ||
          (p.short_description || p.description || '').toLowerCase().includes(q)
        );
      })
      .map((p) => {
        const hasCoords = typeof p.lat === 'number' && typeof p.lon === 'number';
        const distanceKm =
          userLocation && hasCoords
            ? haversineDistanceKm(
                userLocation.lat,
                userLocation.lon,
                p.lat as number,
                p.lon as number,
              )
            : null;
        return { place: p, hasCoords, distanceKm };
      });

    if (userLocation) {
      list.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }
    return list;
  }, [childrenPlaces, childThemesById, query, selectedThemeId, userLocation]);

  // Alustetaan Leaflet-kartta kerran
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const initialCenter: [number, number] =
      typeof parentPlace.lat === 'number' && typeof parentPlace.lon === 'number'
        ? [parentPlace.lat, parentPlace.lon]
        : [62.414, 25.951];

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    markersLayerRef.current = layer;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Päivitetään markkerit ja rajaus kun suodatus tai paikat muuttuvat
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markerMapRef.current.clear();

    const boundsPoints: [number, number][] = [];

    mappablePlaces.forEach(({ place: p, hasCoords, distanceKm }) => {
      if (!hasCoords) return;
      const lat = p.lat as number;
      const lon = p.lon as number;
      boundsPoints.push([lat, lon]);

      const marker = L.marker([lat, lon], {
        icon: createPinIcon(p.id === activePlaceId),
      }).addTo(layer);

      const slug = getPlaceDisplaySlug(p);
      const distText =
        distanceKm !== null ? ` · ${formatDistance(distanceKm)}` : '';
      const imgUrl = resolveFallbackPlaceImage(p);

      const popupEl = document.createElement('div');
      popupEl.style.width = '210px';
      popupEl.innerHTML = `
        <div style="font-family: system-ui, sans-serif;">
          <img src="${imgUrl}" alt="" style="width:100%;height:92px;object-fit:cover;border-radius:8px;margin-bottom:6px;" />
          <div style="font-size:11px;color:#0f766e;font-weight:600;">${p.place_type || p.type || 'Kohde'}${distText}</div>
          <div style="font-size:13px;font-weight:700;color:#0f172a;margin:2px 0 6px;">${p.name}</div>
          <button type="button" data-open-slug="${slug}" style="width:100%;padding:6px 10px;border:none;border-radius:8px;background:#0f766e;color:#fff;font-size:12px;font-weight:600;cursor:pointer;">Avaa kohde &rarr;</button>
        </div>
      `;
      const btn = popupEl.querySelector('[data-open-slug]');
      if (btn) {
        btn.addEventListener('click', () => onSelectPlace(slug));
      }

      marker.bindPopup(popupEl);
      marker.on('click', () => setActivePlaceId(p.id));
      markerMapRef.current.set(p.id, marker);
    });

    if (userLocation) {
      L.marker([userLocation.lat, userLocation.lon], {
        icon: createUserLocationIcon(),
      })
        .bindPopup(`<strong>${userLocation.label}</strong>`)
        .addTo(layer);
    }

    if (boundsPoints.length > 1) {
      map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 14 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 13);
    } else if (
      typeof parentPlace.lat === 'number' &&
      typeof parentPlace.lon === 'number'
    ) {
      map.setView([parentPlace.lat, parentPlace.lon], 12);
    }
  }, [mappablePlaces, userLocation, parentPlace, activePlaceId, onSelectPlace]);

  const handleCardFocus = (p: PlaceRow) => {
    setActivePlaceId(p.id);
    const map = mapInstanceRef.current;
    const marker = markerMapRef.current.get(p.id);
    if (map && typeof p.lat === 'number' && typeof p.lon === 'number') {
      map.panTo([p.lat, p.lon], { animate: true });
      if (marker) marker.openPopup();
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
      {/* Split-View: Vasen korttilista + Oikea kartta (mobiilissa kartta ylhäällä, kortit alla) */}
      <div className="flex flex-col-reverse lg:grid lg:grid-cols-12 lg:h-[680px]">
        {/* Vasen sivupaneeli */}
        <aside className="lg:col-span-5 xl:col-span-4 border-t lg:border-t-0 lg:border-r border-slate-200 flex flex-col bg-white lg:h-full overflow-hidden">
          <div className="p-4 border-b border-slate-100 space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                  Alueen karttanäkymä
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  {parentPlace.name} ({mappablePlaces.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={onCloseMap}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                title="Palaa paikkasivulle"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Suodata kohteita..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            {availableThemes.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedThemeId('ALL')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                    selectedThemeId === 'ALL'
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Kaikki
                </button>
                {availableThemes.map((t) => (
                  <button
                    key={t.tag_id}
                    type="button"
                    onClick={() =>
                      setSelectedThemeId(
                        selectedThemeId === t.tag_id ? 'ALL' : t.tag_id,
                      )
                    }
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                      selectedThemeId === t.tag_id
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {mappablePlaces.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Ei kohteita valituilla suodattimilla.
              </div>
            ) : (
              mappablePlaces.map(({ place: p, hasCoords, distanceKm }) => {
                const isActive = activePlaceId === p.id;
                const slug = getPlaceDisplaySlug(p);
                return (
                  <div
                    key={p.id}
                    onClick={() => handleCardFocus(p)}
                    className={`rounded-2xl border p-3 transition-all cursor-pointer space-y-2 ${
                      isActive
                        ? 'border-teal-600 bg-teal-50/40 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-teal-400'
                    }`}
                  >
                    <div className="h-28 w-full rounded-xl overflow-hidden bg-slate-100 relative">
                      <img
                        src={resolveFallbackPlaceImage(p)}
                        alt={p.name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      {distanceKm !== null && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/75 text-white text-[10px] font-semibold">
                          {formatDistance(distanceKm)}
                        </span>
                      )}
                      {!hasCoords && (
                        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-amber-900/75 text-white text-[10px]">
                          Ei koordinaatteja
                        </span>
                      )}
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-medium text-teal-700 flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          <span>{p.place_type || p.type || 'Kohde'}</span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">{p.name}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPlace(slug);
                        }}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-medium hover:bg-teal-700 transition-colors"
                      >
                        Avaa <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>

                    {(p.short_description || p.description) && (
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {p.short_description || p.description}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Oikea kartta-alue */}
        <div className="lg:col-span-7 xl:col-span-8 h-[320px] sm:h-[400px] lg:h-full relative bg-slate-100">
          <div ref={mapContainerRef} className="w-full h-full z-10" />
        </div>
      </div>
    </div>
  );
}

