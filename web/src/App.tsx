import { useEffect, useMemo, useState } from 'react';
import logoUrl from './assets/gotolocal-logo.png';
import { PlaceMapView } from './components/PlaceMapView';
import { CardDetailView } from './components/CardDetailView';
import { CompanyDetailView } from './components/CompanyDetailView';
import { RouteDetailView } from './components/RouteDetailView';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarPlus,
  ChevronRight,
  ExternalLink,
  FileText,
  Footprints,
  Globe,
  Home,
  Landmark,
  Layers,
  Map as MapIcon,
  MapPin,
  Navigation,
  Radar,
  Route,
  Search,
  Sparkles,
  Store,
  Tag,
  Trees,
  Users,
  Waves,
  X,
} from 'lucide-react';
import {
  clearStoredLocation,
  formatDistance,
  haversineDistanceKm,
  loadStoredLocation,
  saveStoredLocation,
  UserLocation,
} from './services/locationService';
import { KsEventItem, loadKsEvents } from './services/eventsService';
import {
  DistributionContext,
  ExplorerData,
  getCardDisplaySlug,
  getCardRouteType,
  getPlaceDisplaySlug,
  getRouteDisplaySlug,
  isVisibleForContext,
  loadExplorerData,
  loadPlacePage,
  loadPlacesByTheme,
  PlaceLoadResult,
  PlaceRow,
  resolveFallbackPlaceImage,
  TagInfo,
} from './services/placeEngine';

type RouteState =
  | { mode: 'explorer' }
  | { mode: 'place'; slugOrId: string; themeTagId?: string | null; viewMode?: 'page' | 'map' }
  | { mode: 'card'; cardKind: 'tietokortti' | 'kohde'; slugOrId: string }
  | { mode: 'company'; slugOrId: string }
  | { mode: 'route'; slugOrId: string };

function readRouteFromLocation(): RouteState {
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  const viewMode: 'page' | 'map' = params.get('view') === 'map' ? 'map' : 'page';

  const companyMatch = path.match(/^\/yritys\/([^/]+)\/?$/i);
  if (companyMatch && companyMatch[1]) {
    return {
      mode: 'company',
      slugOrId: decodeURIComponent(companyMatch[1]),
    };
  }
  const routeMatch = path.match(/^\/reitti\/([^/]+)\/?$/i);
  if (routeMatch && routeMatch[1]) {
    return {
      mode: 'route',
      slugOrId: decodeURIComponent(routeMatch[1]),
    };
  }

  const cardMatch = path.match(/^\/(tietokortti|kohde)\/([^/]+)\/?$/i);
  if (cardMatch && cardMatch[1] && cardMatch[2]) {
    return {
      mode: 'card',
      cardKind: cardMatch[1].toLowerCase() === 'kohde' ? 'kohde' : 'tietokortti',
      slugOrId: decodeURIComponent(cardMatch[2]),
    };
  }
  const legacyCardMatch = path.match(/^\/(tietokortti|kohdekortti|yrityskortti|reitti)\.html$/i);
  const qCardId = params.get('id');
  if (legacyCardMatch && qCardId) {
    const leg = legacyCardMatch[1].toLowerCase();
    if (leg === 'yrityskortti') return { mode: 'company', slugOrId: qCardId };
    if (leg === 'reitti') return { mode: 'route', slugOrId: qCardId };
    return {
      mode: 'card',
      cardKind: leg === 'kohdekortti' ? 'kohde' : 'tietokortti',
      slugOrId: qCardId,
    };
  }

  const themeMatch = path.match(/^\/place\/([^/]+)\/theme\/([^/]+)\/?$/i);
  if (themeMatch && themeMatch[1] && themeMatch[2]) {
    return {
      mode: 'place',
      slugOrId: decodeURIComponent(themeMatch[1]),
      themeTagId: decodeURIComponent(themeMatch[2]),
      viewMode,
    };
  }
  const placeMatch = path.match(/^\/place\/([^/]+)\/?$/i);
  if (placeMatch && placeMatch[1]) {
    return {
      mode: 'place',
      slugOrId: decodeURIComponent(placeMatch[1]),
      themeTagId: null,
      viewMode,
    };
  }
  const qPlace = params.get('place');
  if (qPlace) {
    return {
      mode: 'place',
      slugOrId: qPlace,
      themeTagId: params.get('theme'),
      viewMode,
    };
  }
  return { mode: 'explorer' };
}

function renderThemeIcon(nameOrId: string, active: boolean) {
  const lower = nameOrId.toLowerCase();
  const cls = `w-3.5 h-3.5 shrink-0 ${active ? 'text-teal-200' : 'text-teal-700'}`;
  if (lower.includes('vesi') || lower.includes('järv') || lower.includes('jarv') || lower.includes('kala') || lower.includes('ranta')) {
    return <Waves className={cls} />;
  }
  if (lower.includes('luon') || lower.includes('retk') || lower.includes('mets')) {
    return <Trees className={cls} />;
  }
  if (lower.includes('hist') || lower.includes('kult') || lower.includes('perin')) {
    return <Landmark className={cls} />;
  }
  if (lower.includes('liik') || lower.includes('hiiht') || lower.includes('ulko') || lower.includes('reit')) {
    return <Footprints className={cls} />;
  }
  if (lower.includes('perh') || lower.includes('nuor') || lower.includes('yhteis')) {
    return <Users className={cls} />;
  }
  if (lower.includes('palv') || lower.includes('yrity') || lower.includes('kaup')) {
    return <Store className={cls} />;
  }
  if (lower.includes('asum') || lower.includes('taaj') || lower.includes('kyl')) {
    return <Home className={cls} />;
  }
  return <Tag className={cls} />;
}

function formatContentType(raw?: string | null): string {
  if (!raw) return 'Tietokortti';
  const map: Record<string, string> = {
    knowledge: 'Tietokortti',
    article: 'Artikkeli',
    history: 'Historia',
    nature: 'Luonto',
    event: 'Tapahtuma',
    route: 'Reitti',
    place_guide: 'Paikkaopas',
  };
  return map[raw.toLowerCase()] || raw;
}

export function App() {
  const [route, setRoute] = useState<RouteState>(() => readRouteFromLocation());
  const [searchInput, setSearchInput] = useState('');

  // Location state (GPS + manual place)
  const [userLocation, setUserLocation] = useState<UserLocation | null>(() =>
    loadStoredLocation(),
  );
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [locationInput, setLocationInput] = useState('');
  const [showLocationSuggestions, setShowLocationSuggestions] = useState(false);
  const [radiusFilterKm, setRadiusFilterKm] = useState<number | null>(null);

  // Events state (ks-events)
  const [ksEvents, setKsEvents] = useState<KsEventItem[]>([]);
  const [explorerEventRadiusKm, setExplorerEventRadiusKm] = useState<number>(15);
  const [placeEventRadiusKm, setPlaceEventRadiusKm] = useState<number>(10);

  // Explorer state
  const [explorerData, setExplorerData] = useState<ExplorerData | null>(null);
  const [explorerLoading, setExplorerLoading] = useState(false);
  const [explorerError, setExplorerError] = useState<string | null>(null);
  const [explorerQuery, setExplorerQuery] = useState('');
  const [selectedMunicipality, setSelectedMunicipality] = useState<string>('ALL');
  const [explorerThemeTag, setExplorerThemeTag] = useState<TagInfo | null>(null);
  const [explorerThemePlaces, setExplorerThemePlaces] = useState<PlaceRow[]>([]);

  // Place state
  const [result, setResult] = useState<PlaceLoadResult | null>(null);
  const [contentFilter, setContentFilter] = useState<'gotolocal' | 'gotolocal_strict' | 'all'>('gotolocal');
  const [themeRelatedPlaces, setThemeRelatedPlaces] = useState<PlaceRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const navigateHome = () => {
    window.history.pushState({}, '', '/');
    setRoute({ mode: 'explorer' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToPlace = (
    slugOrId: string,
    themeTagId?: string | null,
    viewMode: 'page' | 'map' = 'page',
  ) => {
    const clean = slugOrId.trim();
    if (!clean) return;
    const base = themeTagId
      ? `/place/${encodeURIComponent(clean)}/theme/${encodeURIComponent(themeTagId)}`
      : `/place/${encodeURIComponent(clean)}`;
    const url = viewMode === 'map' ? `${base}?view=map` : base;
    window.history.pushState({}, '', url);
    setRoute({
      mode: 'place',
      slugOrId: clean,
      themeTagId: themeTagId ?? null,
      viewMode,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToCard = (cardKind: 'tietokortti' | 'kohde', slugOrId: string) => {
    const clean = slugOrId.trim();
    if (!clean) return;
    const url = `/${cardKind}/${encodeURIComponent(clean)}`;
    window.history.pushState({}, '', url);
    setRoute({
      mode: 'card',
      cardKind,
      slugOrId: clean,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToRoute = (slugOrId: string) => {
    const clean = slugOrId.trim();
    if (!clean) return;
    window.history.pushState({}, '', `/reitti/${encodeURIComponent(clean)}`);
    setRoute({ mode: 'route', slugOrId: clean });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onPopState = () => setRoute(readRouteFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load Keski-Suomi Events once
  useEffect(() => {
    let active = true;
    loadKsEvents().then((evs) => {
      if (active) setKsEvents(evs);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load Explorer data when in explorer mode
  useEffect(() => {
    if (route.mode !== 'explorer') return;
    let active = true;
    setExplorerLoading(true);
    setExplorerError(null);
    loadExplorerData()
      .then((res) => {
        if (active) setExplorerData(res);
      })
      .catch((err) => {
        if (active) {
          setExplorerError(
            err instanceof Error ? err.message : 'Paikkaverkon lataus epäonnistui.',
          );
        }
      })
      .finally(() => {
        if (active) setExplorerLoading(false);
      });
    return () => {
      active = false;
    };
  }, [route.mode]);

  // Load Place data when in place mode
  useEffect(() => {
    if (route.mode !== 'place') return;
    let active = true;
    setLoading(true);
    setError(null);
    loadPlacePage(route.slugOrId)
      .then((res) => {
        if (active) setResult(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Yhteys Supabasiin epäonnistui paikkaa haettaessa.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [route.mode, route.mode === 'place' ? route.slugOrId : null]);

  // Load places related to selected theme on Place page
  const activeThemeTagId = route.mode === 'place' ? route.themeTagId : null;
  useEffect(() => {
    if (!activeThemeTagId) {
      setThemeRelatedPlaces([]);
      return;
    }
    let active = true;
    loadPlacesByTheme(activeThemeTagId)
      .then((places) => {
        if (active) setThemeRelatedPlaces(places);
      })
      .catch(() => {
        if (active) setThemeRelatedPlaces([]);
      });
    return () => {
      active = false;
    };
  }, [activeThemeTagId]);

  // Load places for Explorer theme filter
  useEffect(() => {
    if (!explorerThemeTag) {
      setExplorerThemePlaces([]);
      return;
    }
    let active = true;
    loadPlacesByTheme(explorerThemeTag.tag_id)
      .then((places) => {
        if (active) setExplorerThemePlaces(places);
      })
      .catch(() => {
        if (active) setExplorerThemePlaces([]);
      });
    return () => {
      active = false;
    };
  }, [explorerThemeTag]);

  useEffect(() => {
    if (route.mode === 'explorer') {
      document.title = 'GoToLocal.net – Explore places · Find local · Discover';
    } else if (result?.kind === 'found') {
      document.title = `${result.data.place.name} | GoToLocal.net`;
    }
  }, [route.mode, result]);

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      navigateToPlace(searchInput.trim());
      setSearchInput('');
    }
  };

  const geoPlacesPool = useMemo<PlaceRow[]>(() => {
    if (explorerData) {
      return explorerData.places
        .map((x) => x.place)
        .filter((p) => typeof p.lat === 'number' && typeof p.lon === 'number');
    }
    if (result?.kind === 'found') {
      return result.data.allGeoPlaces;
    }
    return [];
  }, [explorerData, result]);

  const locationSuggestions = useMemo(() => {
    const q = locationInput.trim().toLowerCase();
    if (!q) return geoPlacesPool.slice(0, 6);
    return geoPlacesPool
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.municipality || '').toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [geoPlacesPool, locationInput]);

  const handleToggleGps = () => {
    setGpsError(null);
    if (userLocation?.source === 'gps') {
      clearStoredLocation();
      setUserLocation(null);
      setRadiusFilterKm(null);
      return;
    }
    if (!navigator.geolocation) {
      setGpsError('Selain ei tue GPS-paikannusta — kirjoita lähtöpaikka alle.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next: UserLocation = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          label: 'Oma sijainti (GPS)',
          source: 'gps',
          updatedAt: new Date().toISOString(),
        };
        saveStoredLocation(next);
        setUserLocation(next);
        setGpsLoading(false);
      },
      () => {
        setGpsLoading(false);
        setGpsError('Sijaintilupa estetty tai ei saatavilla — valitse lähtöpaikka ruudusta.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 },
    );
  };

  const handleSelectManualPlace = (place: PlaceRow) => {
    if (typeof place.lat !== 'number' || typeof place.lon !== 'number') return;
    const next: UserLocation = {
      lat: place.lat,
      lon: place.lon,
      label: place.municipality ? `${place.name} (${place.municipality})` : place.name,
      source: 'manual_place',
      updatedAt: new Date().toISOString(),
    };
    saveStoredLocation(next);
    setUserLocation(next);
    setLocationInput('');
    setShowLocationSuggestions(false);
    setGpsError(null);
  };

  const handleClearLocation = () => {
    clearStoredLocation();
    setUserLocation(null);
    setRadiusFilterKm(null);
    setGpsError(null);
  };

  const filteredExplorerPlaces = useMemo(() => {
    if (!explorerData) return [];
    const q = explorerQuery.trim().toLowerCase();
    const mapped = explorerData.places
      .filter((item) => {
        if (
          selectedMunicipality !== 'ALL' &&
          (item.place.municipality || '').toLowerCase() !==
            selectedMunicipality.toLowerCase()
        ) {
          return false;
        }
        if (!q) return true;
        return (
          item.place.name.toLowerCase().includes(q) ||
          (item.place.municipality || '').toLowerCase().includes(q) ||
          (item.place.place_type || item.place.type || '').toLowerCase().includes(q)
        );
      })
      .map((item) => {
        const distanceKm =
          userLocation &&
          typeof item.place.lat === 'number' &&
          typeof item.place.lon === 'number'
            ? haversineDistanceKm(
                userLocation.lat,
                userLocation.lon,
                item.place.lat,
                item.place.lon,
              )
            : null;
        return { ...item, distanceKm };
      })
      .filter((item) => {
        if (radiusFilterKm !== null && userLocation) {
          return item.distanceKm !== null && item.distanceKm <= radiusFilterKm;
        }
        return true;
      });

    if (userLocation) {
      mapped.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }
    return mapped;
  }, [explorerData, explorerQuery, selectedMunicipality, userLocation, radiusFilterKm]);

  const quickMunicipalities = useMemo(() => {
    const base = [
      { slug: 'jyvaskyla', label: 'Jyväskylä' },
      { slug: 'laukaa', label: 'Laukaa' },
      { slug: 'hankasalmi', label: 'Hankasalmi' },
    ];
    if (!explorerData?.places) return base;
    const bySlug = new Map<string, { slug: string; label: string }>(
      base.map((m) => [m.slug, m]),
    );
    for (const item of explorerData.places) {
      const p = item.place;
      if (
        p.place_level === 'municipality' ||
        p.place_type === 'Kunta' ||
        p.type === 'municipality'
      ) {
        const slug = getPlaceDisplaySlug(p);
        if (slug && !bySlug.has(slug)) {
          bySlug.set(slug, { slug, label: p.name });
        }
      }
    }
    return Array.from(bySlug.values());
  }, [explorerData]);

  if (route.mode === 'card') {
    return (
      <CardDetailView
        slugOrId={route.slugOrId}
        expectedKind={route.cardKind}
        onNavigateHome={navigateHome}
        onNavigatePlace={(pSlug, tId) => navigateToPlace(pSlug, tId)}
      />
    );
  }
  if (route.mode === 'company') {
    return (
      <CompanyDetailView
        slugOrId={route.slugOrId}
        onNavigateHome={navigateHome}
        onNavigatePlace={(pSlug, tId) => navigateToPlace(pSlug, tId)}
      />
    );
  }
  if (route.mode === 'route') {
    return (
      <RouteDetailView
        slugOrId={route.slugOrId}
        onNavigateHome={navigateHome}
        onNavigatePlace={(pSlug, tId) => navigateToPlace(pSlug, tId)}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-slate-900">
      {/* Header */}
      <header className="bg-white/95 backdrop-blur border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={navigateHome}
            className="flex items-center gap-3 text-left shrink-0"
          >
            <img
              src={logoUrl}
              alt="GoToLocal.net – Explore places, find local, discover"
              className="h-9 sm:h-10 w-auto object-contain"
            />
            <span className="sr-only">GoToLocal.net</span>
            <span className="text-[11px] text-slate-500 hidden md:inline border-l border-slate-200 pl-3">
              Explore places · Find local · Discover
            </span>
          </button>

          <div className="flex items-center gap-2">
            {/* Isoruudun kompakti Oma sijainti -täyttölomake topbarissa */}
            <div className="hidden md:flex items-center gap-1.5 relative">
              <div className="relative w-48 lg:w-56">
                <Navigation className="w-3.5 h-3.5 text-teal-700 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={
                    locationInput ||
                    (userLocation && !showLocationSuggestions ? userLocation.label : '')
                  }
                  onFocus={() => {
                    setLocationInput('');
                    setShowLocationSuggestions(true);
                  }}
                  onBlur={() => setTimeout(() => setShowLocationSuggestions(false), 180)}
                  onChange={(e) => {
                    setLocationInput(e.target.value);
                    setShowLocationSuggestions(true);
                  }}
                  placeholder="Oma sijainti..."
                  className={`w-full pl-8 pr-7 py-1.5 text-xs rounded-full border focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                    userLocation
                      ? 'bg-teal-50 border-teal-300 text-teal-900 font-medium'
                      : 'bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                />
                {userLocation && (
                  <button
                    type="button"
                    onClick={handleClearLocation}
                    title="Poista oma sijainti"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {showLocationSuggestions && locationSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-56 overflow-y-auto divide-y divide-slate-100">
                  {locationSuggestions.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectManualPlace(p);
                      }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-teal-50 flex items-center justify-between gap-2"
                    >
                      <span className="font-medium text-slate-900">{p.name}</span>
                      <span className="text-[11px] text-slate-500">
                        {p.municipality || p.place_type || ''}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Mobiilin pieni tutka-ikoni (toimii myös isoruudussa GPS-pikakytkimenä) */}
            <button
              type="button"
              onClick={handleToggleGps}
              disabled={gpsLoading}
              title={
                userLocation?.source === 'gps'
                  ? 'GPS-sijainti päällä (klikkaa poistaaksesi)'
                  : 'Haistele oma sijainti (GPS)'
              }
              aria-label="Oma sijainti (tutka)"
              className={`p-2 rounded-full border transition-all shrink-0 ${
                userLocation?.source === 'gps'
                  ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-teal-50 hover:text-teal-800 hover:border-teal-300'
              } ${gpsLoading ? 'animate-pulse' : ''}`}
            >
              <Radar className="w-4 h-4" />
            </button>

            <form onSubmit={handleHeaderSearch} className="flex items-center">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Siirry paikkaan..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-100 border border-slate-200 rounded-full focus:outline-none focus:ring-2 focus:ring-teal-600 w-32 sm:w-44"
                />
              </div>
            </form>
          </div>
        </div>

        {/* Navigation Bar */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2 border-t border-slate-100 flex items-center gap-2 overflow-x-auto text-xs">
          <button
            type="button"
            onClick={navigateHome}
            className={`px-3 py-1 rounded-full shrink-0 transition-colors inline-flex items-center gap-1 ${
              route.mode === 'explorer'
                ? 'bg-slate-900 text-white font-medium'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Globe className="w-3 h-3" />
            Explorer
          </button>
          <span className="text-slate-300">|</span>
          {quickMunicipalities.map((qm) => (
            <button
              key={qm.slug}
              type="button"
              onClick={() => navigateToPlace(qm.slug)}
              className={`px-3 py-1 rounded-full shrink-0 transition-colors ${
                route.mode === 'place' && route.slugOrId.toLowerCase() === qm.slug
                  ? 'bg-teal-700 text-white font-medium'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {qm.label}
            </button>
          ))}
          <a
            href="https://laukaainfo.fi/tapahtumailmoitus"
            target="_blank"
            rel="noreferrer"
            className="ml-auto px-3 py-1 rounded-full shrink-0 bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-amber-700" />
            <span>Ilmoita tapahtuma tai tarjous</span>
          </a>
        </div>
        {/* Mobiilissa kompakti sijaintipilleri vain jos GPS/sijainti on aktiivinen tai virhe */}
        {(gpsError || (userLocation && userLocation.source === 'gps')) && (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pb-2 flex items-center justify-between gap-2 text-[11px] md:hidden">
            {gpsError ? (
              <span className="text-amber-800">{gpsError}</span>
            ) : (
              <span className="text-teal-800 font-medium inline-flex items-center gap-1">
                <Navigation className="w-3 h-3" />
                {userLocation?.label}
              </span>
            )}
            <button
              type="button"
              onClick={handleClearLocation}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {gpsError && (
          <div className="hidden md:flex items-center justify-between text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
            <span>{gpsError}</span>
            <button
              type="button"
              onClick={() => setGpsError(null)}
              className="text-amber-700 hover:text-amber-950"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* ================= EXPLORER VIEW (/) ================= */}
        {route.mode === 'explorer' && (
          <>
            <section className="bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-800 rounded-3xl p-6 sm:p-10 text-white shadow-sm space-y-5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-medium">
                <Globe className="w-3.5 h-3.5" />
                <span>Gotolocal Explorer · Phase 3</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight max-w-2xl">
                Tutki paikkoja, teemoja ja paikallisia tarinoita
              </h1>
              <p className="text-sm sm:text-base text-teal-50/90 max-w-2xl">
                Yhteinen paikkaverkko yhdistää alueet, teemat ja sisällöt saman{' '}
                <code className="font-mono text-xs bg-white/15 px-1.5 py-0.5 rounded">
                  place_id
                </code>
                -ytimen kautta.
              </p>

              <div className="relative max-w-lg">
                <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={explorerQuery}
                  onChange={(e) => setExplorerQuery(e.target.value)}
                  placeholder="Suodata paikkoja nimellä, kunnalla tai tyypillä..."
                  className="w-full pl-11 pr-4 py-3 text-sm bg-white text-slate-900 rounded-2xl shadow-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
            </section>

            {explorerLoading && (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-600">
                Ladataan paikkaverkkoa Supabasesta...
              </div>
            )}

            {!explorerLoading && explorerError && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-800">
                {explorerError}
              </div>
            )}

            {!explorerLoading && explorerData && (
              <>
                {/* Teemat Explorerissa */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-teal-700" />
                      <span>Selaa teemojen mukaan</span>
                    </h2>
                    {explorerThemeTag && (
                      <button
                        type="button"
                        onClick={() => setExplorerThemeTag(null)}
                        className="text-xs font-medium text-teal-700 hover:underline"
                      >
                        Sulje teemanäkymä
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {explorerData.themes.slice(0, 16).map((item) => {
                      const active = explorerThemeTag?.tag_id === item.tag.tag_id;
                      return (
                        <button
                          key={item.tag.tag_id}
                          type="button"
                          onClick={() =>
                            setExplorerThemeTag(active ? null : item.tag)
                          }
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
                            active
                              ? 'bg-teal-700 text-white border-teal-700'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-teal-500'
                          }`}
                        >
                          <span>{item.tag.name}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                              active ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {item.placeCount}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {explorerThemeTag && (
                    <div className="bg-white border border-teal-200 rounded-2xl p-5 space-y-3">
                      <div className="text-sm font-semibold text-slate-900">
                        Teemaan <span className="text-teal-700">{explorerThemeTag.name}</span> liittyvät paikat ({explorerThemePlaces.length})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                        {explorerThemePlaces.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              navigateToPlace(
                                getPlaceDisplaySlug(p),
                                explorerThemeTag.tag_id,
                              )
                            }
                            className="text-left p-3 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 transition-colors flex items-center justify-between gap-2"
                          >
                            <div>
                              <div className="text-xs font-semibold text-slate-900">{p.name}</div>
                              <div className="text-[11px] text-slate-500">
                                {p.municipality || p.place_type || 'Paikka'}
                              </div>
                            </div>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                {/* Tapahtumat lähellä (ks-events, 5 / 10 / 15 / 25 km) */}
                {ksEvents.length > 0 &&
                  (() => {
                    const refLat = userLocation?.lat ?? 62.4136;
                    const refLon = userLocation?.lon ?? 25.9537;
                    const nearbyEvents = ksEvents
                      .map((ev) => ({
                        ev,
                        distanceKm:
                          ev.lat !== null && ev.lon !== null
                            ? haversineDistanceKm(refLat, refLon, ev.lat, ev.lon)
                            : null,
                      }))
                      .filter((x) =>
                        userLocation
                          ? x.distanceKm !== null && x.distanceKm <= explorerEventRadiusKm
                          : x.distanceKm === null || x.distanceKm <= explorerEventRadiusKm,
                      )
                      .sort((a, b) => {
                        if (a.distanceKm !== null && b.distanceKm !== null) {
                          return a.distanceKm - b.distanceKm;
                        }
                        return 0;
                      })
                      .slice(0, 6);

                    return (
                      <section className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                              <Calendar className="w-4 h-4 text-amber-600" />
                              <span>Tapahtumat lähellä</span>
                            </h2>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {userLocation
                                ? `Etäisyys sijainnistasi (${userLocation.label}) · Keski-Suomi Events`
                                : 'Aseta oma sijainti yläpalkista tai tutka-ikonista tarkkaa etäisyyttä varten'}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 text-xs">
                            {[5, 10, 15, 25].map((km) => (
                              <button
                                key={km}
                                type="button"
                                onClick={() => setExplorerEventRadiusKm(km)}
                                className={`px-2.5 py-1 rounded-full border transition-colors ${
                                  explorerEventRadiusKm === km
                                    ? 'bg-amber-600 text-white border-amber-600 font-medium'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                                }`}
                              >
                                {km} km
                              </button>
                            ))}
                          </div>
                        </div>

                        {nearbyEvents.length === 0 ? (
                          <div className="bg-white border border-slate-200 rounded-2xl p-5 text-xs text-slate-500">
                            Ei tulevia tapahtumia {explorerEventRadiusKm} km säteellä. Kokeile laajempaa sädettä (esim. 25 km).
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                            {nearbyEvents.map(({ ev, distanceKm }) => (
                              <a
                                key={ev.id}
                                href={ev.url}
                                target="_blank"
                                rel="noreferrer"
                                className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-amber-500 hover:shadow-sm transition-all flex flex-col justify-between gap-2.5"
                              >
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between gap-2 text-[11px]">
                                    <span className="text-amber-700 font-semibold">
                                      {ev.timeText || 'Tuleva tapahtuma'}
                                    </span>
                                    {distanceKm !== null && (
                                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-medium">
                                        {formatDistance(distanceKm)}
                                      </span>
                                    )}
                                  </div>
                                  <h3 className="text-sm font-bold text-slate-900 line-clamp-2">
                                    {ev.title}
                                  </h3>
                                  <div className="text-xs text-slate-500 line-clamp-1">
                                    {ev.placeText}
                                  </div>
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-1">
                                  <span className="text-[11px] font-semibold text-teal-700 inline-flex items-center gap-1">
                                    Avaa tapahtuma <ExternalLink className="w-3 h-3" />
                                  </span>
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                                    {ev.source === 'kohdekortti' ? 'LaukaaInfo' : 'Keski-Suomi Events'}
                                  </span>
                                </div>
                              </a>
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  })()}

                {/* Paikkaverkko & Kuntasuodatus + Sädesuodatus */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-teal-700" />
                      <span>
                        {userLocation ? 'Paikat lähimmästä alkaen' : 'Paikat'} (
                        {filteredExplorerPlaces.length} / {explorerData.totalPlaces})
                      </span>
                    </h2>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {userLocation && (
                        <>
                          {[
                            { label: 'Kaikki etäisyydet', val: null },
                            { label: '2 km', val: 2 },
                            { label: '10 km', val: 10 },
                            { label: '25 km', val: 25 },
                          ].map((rad) => (
                            <button
                              key={String(rad.val)}
                              type="button"
                              onClick={() => setRadiusFilterKm(rad.val)}
                              className={`px-2.5 py-1 rounded-full border ${
                                radiusFilterKm === rad.val
                                  ? 'bg-teal-700 text-white border-teal-700 font-medium'
                                  : 'bg-teal-50 text-teal-900 border-teal-200 hover:bg-teal-100'
                              }`}
                            >
                              {rad.label}
                            </button>
                          ))}
                          <span className="text-slate-300 px-1">|</span>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedMunicipality('ALL')}
                        className={`px-3 py-1 rounded-full border ${
                          selectedMunicipality === 'ALL'
                            ? 'bg-slate-900 text-white border-slate-900 font-medium'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        Kaikki kunnat
                      </button>
                      {explorerData.municipalities.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setSelectedMunicipality(m)}
                          className={`px-3 py-1 rounded-full border ${
                            selectedMunicipality === m
                              ? 'bg-slate-900 text-white border-slate-900 font-medium'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {filteredExplorerPlaces.slice(0, 30).map((item) => (
                      <button
                        key={item.place.id}
                        type="button"
                        onClick={() => navigateToPlace(item.slug)}
                        className="text-left bg-white border border-slate-200 rounded-2xl overflow-hidden hover:border-teal-500 hover:shadow-md transition-all flex flex-col justify-between group"
                      >
                        <div>
                          <div className="relative h-36 w-full bg-slate-100 overflow-hidden">
                            <img
                              src={resolveFallbackPlaceImage(item.place)}
                              alt={item.place.name}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            {item.distanceKm !== null && (
                              <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-slate-950/75 backdrop-blur text-white text-[11px] font-semibold">
                                {formatDistance(item.distanceKm)}
                              </span>
                            )}
                          </div>
                          <div className="p-4 space-y-1.5">
                            <div className="text-[11px] font-medium text-teal-700">
                              {item.place.place_type || item.place.type || 'Paikka'}
                              {item.place.municipality ? ` · ${item.place.municipality}` : ''}
                            </div>
                            <div className="text-base font-bold text-slate-900 group-hover:text-teal-800">
                              {item.place.name}
                            </div>
                            {(item.place.short_description || item.place.description) && (
                              <p className="text-xs text-slate-600 line-clamp-2">
                                {item.place.short_description || item.place.description}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                          <span>
                            {item.themeCount} teemaa · {item.childCount} alipaikkaa
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-teal-700" />
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}
          </>
        )}

        {/* ================= PLACE VIEW (/place/:slug) ================= */}
        {route.mode === 'place' && loading && (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-2 shadow-sm">
            <div className="w-8 h-8 rounded-full border-2 border-teal-700 border-t-transparent animate-spin mx-auto" />
            <p className="text-sm text-slate-600 pt-2">
              Haetaan paikan <strong>{route.slugOrId}</strong> tietoja...
            </p>
          </div>
        )}

        {route.mode === 'place' && !loading && error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-800 space-y-2">
            <div className="font-semibold">Tietojen haku epäonnistui</div>
            <p className="text-xs">{error}</p>
          </div>
        )}

        {route.mode === 'place' && !loading && !error && result?.kind === 'not_found' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3 shadow-sm">
            <h1 className="text-xl font-bold text-slate-900">Paikkaa ei löytynyt</h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Osoitetta{' '}
              <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                /place/{result.slug}
              </code>{' '}
              ei löytynyt Supabasen paikkaverkosta.
            </p>
            <div className="pt-2 flex justify-center gap-2">
              <button
                type="button"
                onClick={navigateHome}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
              >
                Avaa Gotolocal Explorer
              </button>
              <button
                type="button"
                onClick={() => navigateToPlace('lievestuore')}
                className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-medium hover:bg-teal-800"
              >
                Lievestuore
              </button>
            </div>
          </div>
        )}

        {route.mode === 'place' && !loading && !error && result?.kind === 'collision' && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Useampi paikka vastaa hakua &quot;{result.slug}&quot;</span>
            </div>
            <p className="text-xs text-amber-800">
              Valitse haluamasi paikka pysyvän tunnisteen (UUID) perusteella:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {result.candidates.map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => navigateToPlace(cand.id)}
                  className="text-left p-4 rounded-xl bg-white border border-amber-200 hover:border-teal-600 transition-colors"
                >
                  <div className="font-semibold text-sm text-slate-900">{cand.name}</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {cand.place_type || cand.type || 'Paikka'}
                    {cand.municipality ? ` · ${cand.municipality}` : ''}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-1">{cand.id}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {route.mode === 'place' && !loading && !error && result?.kind === 'found' && (
          <>
            {/* Breadcrumb + Karttanäkymä-kytkin */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav
                aria-label="Paikkahierarkia"
                className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500"
              >
                <button
                  type="button"
                  onClick={navigateHome}
                  className="font-semibold text-teal-800 hover:underline"
                >
                  gotolocal.net
                </button>
                {result.data.ancestors.map((anc) => (
                  <span key={anc.id} className="inline-flex items-center gap-1.5">
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    <button
                      type="button"
                      onClick={() => navigateToPlace(getPlaceDisplaySlug(anc))}
                      className="hover:text-teal-700 hover:underline font-medium"
                    >
                      {anc.name}
                    </button>
                  </span>
                ))}
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-semibold text-slate-900">{result.data.place.name}</span>
              </nav>

              {result.data.children.length > 0 && (
                <div className="inline-flex items-center p-1 rounded-xl bg-white border border-slate-200 text-xs shadow-sm">
                  <button
                    type="button"
                    onClick={() =>
                      navigateToPlace(result.data.slug, route.themeTagId, 'page')
                    }
                    className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                      route.viewMode !== 'map'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Paikkasivu
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigateToPlace(result.data.slug, route.themeTagId, 'map')
                    }
                    className={`px-3 py-1.5 rounded-lg font-medium inline-flex items-center gap-1.5 transition-colors ${
                      route.viewMode === 'map'
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    Karttanäkymä ({result.data.children.length})
                  </button>
                </div>
              )}
            </div>

            {route.viewMode === 'map' && result.data.children.length > 0 ? (
              <PlaceMapView
                parentPlace={result.data.place}
                childrenPlaces={result.data.children}
                childThemesById={result.data.childThemesById}
                userLocation={userLocation}
                onSelectPlace={(slug) => navigateToPlace(slug, null, 'page')}
                onCloseMap={() =>
                  navigateToPlace(result.data.slug, route.themeTagId, 'page')
                }
              />
            ) : (
              <>

            {/* 1. PAIKKA – Hero & Paikan esittely */}
            <section className="bg-white border border-slate-200/90 rounded-3xl overflow-hidden shadow-sm">
              <div className="relative h-56 sm:h-80 w-full bg-slate-900">
                <img
                  src={result.data.heroImageUrl}
                  alt={result.data.place.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 sm:bottom-6 sm:left-8 sm:right-8 text-white">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur text-[11px] font-medium mb-2">
                    <MapPin className="w-3 h-3" />
                    <span>
                      {result.data.place.place_type || result.data.place.type || 'Paikka'}
                      {result.data.place.municipality ? ` · ${result.data.place.municipality}` : ''}
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">
                    {result.data.place.name}
                  </h1>
                </div>
              </div>

              {result.data.galleryImages.length > 1 && (
                <div className="px-6 sm:px-8 pt-5 flex gap-3 overflow-x-auto">
                  {result.data.galleryImages.map((img, i) => (
                    <div
                      key={i}
                      className="shrink-0 w-36 sm:w-44 h-24 rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
                      title={img.title}
                    >
                      <img
                        src={img.url}
                        alt={img.title || result.data.place.name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="p-6 sm:p-8 space-y-5">
                {result.data.place.short_description ||
                result.data.place.description ||
                result.data.place.long_description ? (
                  <p className="text-sm sm:text-base text-slate-700 leading-relaxed max-w-3xl">
                    {result.data.place.short_description ||
                      result.data.place.description ||
                      result.data.place.long_description}
                  </p>
                ) : (
                  <p className="text-sm text-slate-500 italic">
                    Paikan esittelytekstiä ei ole vielä lisätty paikkakantaan.
                  </p>
                )}

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-medium">
                      Teemat: {result.data.placeThemes.length}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-medium">
                      Sisällöt: {result.data.posts.length}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-medium">
                      Reitit: {result.data.routes.length}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-medium">
                      Alipaikat: {result.data.children.length}
                    </span>
                    {userLocation &&
                      typeof result.data.place.lat === 'number' &&
                      typeof result.data.place.lon === 'number' && (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold inline-flex items-center gap-1">
                          <Navigation className="w-3 h-3" />
                          {formatDistance(
                            haversineDistanceKm(
                              userLocation.lat,
                              userLocation.lon,
                              result.data.place.lat,
                              result.data.place.lon,
                            ),
                          )}{' '}
                          päässä
                        </span>
                      )}
                    {result.data.place.lat && result.data.place.lon && (
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${result.data.place.lat}&mlon=${result.data.place.lon}#map=14/${result.data.place.lat}/${result.data.place.lon}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 font-medium hover:bg-teal-100 inline-flex items-center gap-1"
                      >
                        <MapPin className="w-3 h-3" />
                        Kartta
                      </a>
                    )}
                  </div>

                  {result.data.laukaaInfoUrl && (
                    <a
                      href={result.data.laukaaInfoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors"
                    >
                      Avaa paikallinen LaukaaInfo-näkymä
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </section>

            {/* 2. TUTUSTU – Paikan teemat & teemakohtainen suodatus */}
            {(() => {
              const activeTheme =
                result.data.placeThemes.find(
                  (t) => t.tag_id === route.themeTagId,
                ) ||
                (route.themeTagId
                  ? { tag_id: route.themeTagId, name: route.themeTagId }
                  : null);

              const relatedOtherPlaces = themeRelatedPlaces.filter(
                (p) => p.id !== result.data.place.id,
              );

              return (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-teal-700" />
                      <span>Tutustu aiheisiin – {result.data.place.name}</span>
                    </h2>
                    {activeTheme && (
                      <button
                        type="button"
                        onClick={() => navigateToPlace(result.data.slug, null)}
                        className="text-xs text-teal-700 hover:underline font-medium"
                      >
                        Näytä kaikki aiheet
                      </button>
                    )}
                  </div>

                  {result.data.placeThemes.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 text-xs text-slate-500">
                      Tälle paikalle ei ole vielä kytketty teemoja (`theme_places`).
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {result.data.placeThemes.map((theme) => {
                        const active = activeTheme?.tag_id === theme.tag_id;
                        return (
                          <button
                            key={theme.tag_id}
                            type="button"
                            onClick={() =>
                              navigateToPlace(
                                result.data.slug,
                                active ? null : theme.tag_id,
                              )
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-all ${
                              active
                                ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                                : 'bg-white text-slate-800 border-slate-200 hover:border-teal-500 hover:bg-teal-50/40'
                            }`}
                          >
                            {renderThemeIcon(`${theme.tag_id} ${theme.name}`, active)}
                            <span>{theme.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeTheme && (
                    <div className="bg-teal-50 border border-teal-200 rounded-2xl p-4 space-y-2.5">
                      <div className="text-xs text-teal-900">
                        Suodatettu teemalla <strong>{activeTheme.name}</strong>.
                        {relatedOtherPlaces.length > 0 &&
                          ' Muita samaan teemaan liittyviä paikkoja:'}
                      </div>
                      {relatedOtherPlaces.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {relatedOtherPlaces.slice(0, 8).map((rp) => (
                            <button
                              key={rp.id}
                              type="button"
                              onClick={() =>
                                navigateToPlace(
                                  getPlaceDisplaySlug(rp),
                                  activeTheme.tag_id,
                                )
                              }
                              className="px-3 py-1 rounded-full bg-white border border-teal-200 text-xs font-medium text-teal-900 hover:border-teal-500"
                            >
                              {rp.name} →
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              );
            })()}

            {/* 3. SISÄLLÖT – Paikan julkaisut ja tietokortit (Phase 2 jakelusuodatus + Phase 3 teemasuodatus) */}
            {(() => {
              const contextMode: DistributionContext =
                contentFilter === 'all' ? 'all' : 'gotolocal';
              const includeLegacy = contentFilter !== 'gotolocal_strict';
              const filteredPosts = result.data.posts.filter((post) => {
                if (!isVisibleForContext(post, contextMode, includeLegacy)) {
                  return false;
                }
                if (route.themeTagId) {
                  return post.themes.some(
                    (t) =>
                      t.tag_id.toLowerCase() === route.themeTagId?.toLowerCase(),
                  );
                }
                return true;
              });

              return (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-teal-700" />
                        <span>Paikan sisältöjä</span>
                      </h2>
                      <span className="text-xs text-slate-500">
                        ({filteredPosts.length} / {result.data.posts.length})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setContentFilter('gotolocal')}
                        className={`px-2.5 py-1 rounded-full border transition-colors ${
                          contentFilter === 'gotolocal'
                            ? 'bg-teal-700 text-white border-teal-700 font-medium'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        Gotolocal + yleiset
                      </button>
                      <button
                        type="button"
                        onClick={() => setContentFilter('gotolocal_strict')}
                        className={`px-2.5 py-1 rounded-full border transition-colors ${
                          contentFilter === 'gotolocal_strict'
                            ? 'bg-teal-700 text-white border-teal-700 font-medium'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        Vain Gotolocal-kohdennetut
                      </button>
                      <button
                        type="button"
                        onClick={() => setContentFilter('all')}
                        className={`px-2.5 py-1 rounded-full border transition-colors ${
                          contentFilter === 'all'
                            ? 'bg-teal-700 text-white border-teal-700 font-medium'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        Kaikki julkiset
                      </button>
                    </div>
                  </div>

                  {filteredPosts.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 text-xs text-slate-500">
                      {route.themeTagId
                        ? 'Tälle teemalle ei löytynyt vielä erillisiä sisältöjä tässä paikassa.'
                        : contentFilter === 'gotolocal_strict'
                          ? 'Ei vielä erikseen gotolocal-kohteeseen merkittyjä julkaisuja (legacy-sisällöt näkyvät tilassa "Gotolocal + yleiset").'
                          : 'Tälle paikalle ei ole vielä julkaistuja tietokortteja tai artikkeleita.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredPosts.map((post) => (
                        <article
                          key={post.id}
                          className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow"
                        >
                          <div>
                            {post.image_url && (
                              <div className="h-44 w-full bg-slate-100 overflow-hidden">
                                <img
                                  src={post.image_url}
                                  alt={post.title}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            )}
                            <div className="p-5 space-y-2.5">
                              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                                    {formatContentType(post.content_type)}
                                  </span>
                                  {post.publicationTargets.map((target) => (
                                    <span
                                      key={target}
                                      className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-medium"
                                    >
                                      {target}
                                    </span>
                                  ))}
                                </div>
                                <span>
                                  {post.published_at || post.created_at
                                    ? new Date(
                                        post.published_at || post.created_at || '',
                                      ).toLocaleDateString('fi-FI')
                                    : ''}
                                </span>
                              </div>
                              <h3 className="text-base font-bold text-slate-900 leading-snug">
                                {post.title}
                              </h3>
                              {(post.summary || post.content) && (
                                <p className="text-xs sm:text-sm text-slate-600 line-clamp-3 leading-relaxed">
                                  {post.summary || post.content}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="px-5 py-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
                            <div className="flex flex-wrap gap-1.5">
                              {post.themes.slice(0, 4).map((th) => (
                                <button
                                  key={th.tag_id}
                                  type="button"
                                  onClick={() =>
                                    navigateToPlace(result.data.slug, th.tag_id)
                                  }
                                  className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 hover:border-teal-500 text-[11px]"
                                >
                                  #{th.name}
                                </button>
                              ))}
                            </div>
                            {(() => {
                              const cardKind = getCardRouteType(post.content_type);
                              const cardSlug = getCardDisplaySlug({
                                id: post.id,
                                title: post.title,
                              });
                              const cardHref = `/${cardKind}/${encodeURIComponent(cardSlug)}`;
                              return (
                                <a
                                  href={cardHref}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    navigateToCard(cardKind, cardSlug);
                                  }}
                                  className="text-xs font-semibold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1"
                                >
                                  Avaa sisältö <ArrowRight className="w-3.5 h-3.5" />
                                </a>
                              );
                            })()}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              );
            })()}

            {/* 3b. WONDERIN-REITIT – Paikan ja lähialueen julkiset reitit */}
            {result.data.routes.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Route className="w-4 h-4 text-teal-700" />
                    <span>Wonderin-reitit ja elämyspolut</span>
                  </h2>
                  <span className="text-xs text-slate-500">
                    {result.data.routes.length} reittiä
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {result.data.routes.map((rt) => (
                    <article
                      key={rt.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3 shadow-sm hover:shadow-md transition-shadow"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                            {rt.category || 'Wonderin-reitti'}
                          </span>
                          {rt.distance_meters != null && rt.distance_meters > 0 && (
                            <span className="text-slate-500 font-medium">
                              {(rt.distance_meters / 1000).toFixed(1)} km
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-slate-900">{rt.title}</h3>
                        {rt.description && (
                          <p className="text-xs sm:text-sm text-slate-600 line-clamp-3">
                            {rt.description}
                          </p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex justify-end">
                        {(() => {
                          const rtSlug = getRouteDisplaySlug({ id: rt.id, title: rt.title });
                          const rtHref = `/reitti/${encodeURIComponent(rtSlug)}`;
                          return (
                            <a
                              href={rtHref}
                              onClick={(e) => {
                                e.preventDefault();
                                navigateToRoute(rtSlug);
                              }}
                              className="text-xs font-semibold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1"
                            >
                              Avaa reitti <ArrowRight className="w-3.5 h-3.5" />
                            </a>
                          );
                        })()}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* 3c. TAPAHTUMAT LÄHISTÖLLÄ (ks-events, 5 / 10 / 15 km) */}
            {ksEvents.length > 0 &&
              (() => {
                const refLat =
                  userLocation?.lat ??
                  (typeof result.data.place.lat === 'number'
                    ? result.data.place.lat
                    : null);
                const refLon =
                  userLocation?.lon ??
                  (typeof result.data.place.lon === 'number'
                    ? result.data.place.lon
                    : null);

                if (refLat === null || refLon === null) return null;

                const nearbyPlaceEvents = ksEvents
                  .map((ev) => ({
                    ev,
                    distanceKm:
                      ev.lat !== null && ev.lon !== null
                        ? haversineDistanceKm(refLat, refLon, ev.lat, ev.lon)
                        : null,
                  }))
                  .filter(
                    (x): x is { ev: KsEventItem; distanceKm: number } =>
                      x.distanceKm !== null && x.distanceKm <= placeEventRadiusKm,
                  )
                  .sort((a, b) => a.distanceKm - b.distanceKm)
                  .slice(0, 6);

                return (
                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-amber-600" />
                          <span>Tapahtumat lähistöllä</span>
                        </h2>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {userLocation
                            ? `Etäisyys sijainnistasi (${userLocation.label})`
                            : `Etäisyys kohteesta ${result.data.place.name}`}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs">
                        {[5, 10, 15].map((km) => (
                          <button
                            key={km}
                            type="button"
                            onClick={() => setPlaceEventRadiusKm(km)}
                            className={`px-2.5 py-1 rounded-full border transition-colors ${
                              placeEventRadiusKm === km
                                ? 'bg-amber-600 text-white border-amber-600 font-medium'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                            }`}
                          >
                            {km} km
                          </button>
                        ))}
                      </div>
                    </div>

                    {nearbyPlaceEvents.length === 0 ? (
                      <div className="bg-white border border-slate-200 rounded-2xl p-5 text-xs text-slate-500">
                        Ei tulevia tapahtumia {placeEventRadiusKm} km säteellä.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {nearbyPlaceEvents.map(({ ev, distanceKm }) => (
                          <a
                            key={ev.id}
                            href={ev.url}
                            target="_blank"
                            rel="noreferrer"
                            className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-amber-500 hover:shadow-sm transition-all flex flex-col justify-between gap-2"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-amber-700 font-semibold">
                                  {ev.timeText || 'Tuleva tapahtuma'}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-medium">
                                  {formatDistance(distanceKm)}
                                </span>
                              </div>
                              <h3 className="text-sm font-bold text-slate-900">{ev.title}</h3>
                              <div className="text-xs text-slate-500">{ev.placeText}</div>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <span className="text-[11px] font-semibold text-teal-700 inline-flex items-center gap-1">
                                Avaa tapahtuma <ExternalLink className="w-3 h-3" />
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                                {ev.source === 'kohdekortti' ? 'LaukaaInfo' : 'Keski-Suomi Events'}
                              </span>
                            </div>
                          </a>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })()}

            {/* 4. LÖYDÄ – Lähialueet ja alipaikat (lajiteltu etäisyyden mukaan jos sijainti päällä) */}
            {(() => {
              const childrenWithDist = result.data.children
                .map((child) => {
                  const distanceKm =
                    userLocation &&
                    typeof child.lat === 'number' &&
                    typeof child.lon === 'number'
                      ? haversineDistanceKm(
                          userLocation.lat,
                          userLocation.lon,
                          child.lat,
                          child.lon,
                        )
                      : null;
                  return { child, distanceKm };
                })
                .sort((a, b) => {
                  if (!userLocation) return 0;
                  if (a.distanceKm === null && b.distanceKm === null) return 0;
                  if (a.distanceKm === null) return 1;
                  if (b.distanceKm === null) return -1;
                  return a.distanceKm - b.distanceKm;
                });

              const nearbyOtherPlaces = userLocation
                ? result.data.allGeoPlaces
                    .filter((p) => p.id !== result.data.place.id)
                    .map((p) => ({
                      place: p,
                      distanceKm: haversineDistanceKm(
                        userLocation.lat,
                        userLocation.lon,
                        p.lat as number,
                        p.lon as number,
                      ),
                    }))
                    .sort((a, b) => a.distanceKm - b.distanceKm)
                    .slice(0, 6)
                : [];

              return (
                <>
                  <section className="space-y-3">
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-teal-700" />
                      <span>Tutustu lähialueeseen</span>
                    </h2>

                    {childrenWithDist.length === 0 ? (
                      <div className="bg-white border border-slate-200 rounded-2xl p-6 text-xs text-slate-500">
                        Tämän paikan alla ei ole vielä erillisiä alipaikkoja.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {childrenWithDist.map(({ child, distanceKm }) => (
                          <button
                            key={child.id}
                            type="button"
                            onClick={() => navigateToPlace(getPlaceDisplaySlug(child))}
                            className="text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-teal-500 hover:shadow-sm transition-all flex items-center justify-between gap-3 group"
                          >
                            <div>
                              <div className="text-sm font-semibold text-slate-900 group-hover:text-teal-800">
                                {child.name}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                                <span>{child.place_type || child.type || 'Kohde'}</span>
                                {distanceKm !== null && (
                                  <span className="text-teal-700 font-semibold">
                                    · {formatDistance(distanceKm)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 shrink-0" />
                          </button>
                        ))}
                      </div>
                    )}
                  </section>

                  {nearbyOtherPlaces.length > 0 && (
                    <section className="space-y-3">
                      <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <Navigation className="w-4 h-4 text-teal-700" />
                        <span>Lähimmät kohteet sijainnistasi ({userLocation?.label})</span>
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {nearbyOtherPlaces.map(({ place: np, distanceKm }) => (
                          <button
                            key={np.id}
                            type="button"
                            onClick={() => navigateToPlace(getPlaceDisplaySlug(np))}
                            className="text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-teal-500 hover:shadow-sm transition-all flex items-center justify-between gap-3 group"
                          >
                            <div>
                              <div className="text-sm font-semibold text-slate-900 group-hover:text-teal-800">
                                {np.name}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {np.municipality || np.place_type || 'Paikka'} ·{' '}
                                <span className="text-teal-700 font-semibold">
                                  {formatDistance(distanceKm)}
                                </span>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              );
            })()}
              </>
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-800">gotolocal.net</span>
            <span>· Phase 3 Explorer &amp; Place Engine</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={navigateHome}
              className="hover:text-slate-800"
            >
              Explorer
            </button>
            <a
              href="https://laukaainfo.fi/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-800"
            >
              LaukaaInfo
            </a>
            <button
              type="button"
              onClick={() => navigateToPlace('laukaa')}
              className="hover:text-slate-800"
            >
              Laukaa
            </button>
            <button
              type="button"
              onClick={() => navigateToPlace('lievestuore')}
              className="hover:text-slate-800"
            >
              Lievestuore
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
