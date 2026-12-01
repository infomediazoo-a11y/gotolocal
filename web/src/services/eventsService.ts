import { supabase } from './placeEngine';

export interface KsEventItem {
  id: string;
  title: string;
  timeText: string;
  startTime: string | null;
  placeText: string;
  placeId?: string | null;
  url: string;
  imageUrl: string | null;
  lat: number | null;
  lon: number | null;
  source: 'ks-events' | 'kohdekortti';
}

const KSE_GENERAL_URL =
  'https://keskisuomievents.fi/api/v1/event/?start=today&sort=start_time&include=location&page_size=100';
const KSE_LAUKAA_URL =
  'https://keskisuomievents.fi/api/v1/event/?text=laukaa&start=today&sort=start_time&include=location&page_size=100';

const FALLBACK_COORDS: Array<{ keys: string[]; lat: number; lon: number }> = [
  { keys: ['peurunka'], lat: 62.3822, lon: 25.9189 },
  { keys: ['lievestuore', 'laurinkylä', 'nokkakivi'], lat: 62.2614, lon: 26.2015 },
  { keys: ['leppävesi', 'tiituspohja'], lat: 62.3292, lon: 25.8442 },
  { keys: ['vihtavuori'], lat: 62.3694, lon: 25.9017 },
  { keys: ['vehniä'], lat: 62.4355, lon: 25.7364 },
  { keys: ['kuusa', 'varjola'], lat: 62.4631, lon: 25.9403 },
  { keys: ['saraakallio'], lat: 62.4042, lon: 25.995 },
  { keys: ['laukaa', 'saralinnantie', 'laukaantie'], lat: 62.4136, lon: 25.9537 },
  { keys: ['jyväskylä', 'kangas', 'vaajakoski'], lat: 62.2426, lon: 25.7473 },
];

let cachedEventsPromise: Promise<KsEventItem[]> | null = null;

function getFiText(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    return String(obj.fi || obj.en || obj.sv || '').trim();
  }
  return '';
}

function formatKseTimeFi(startRaw?: string | null, endRaw?: string | null): string {
  if (!startRaw) return '';
  const s = new Date(startRaw);
  if (Number.isNaN(s.getTime())) return '';
  const dateStr = s.toLocaleDateString('fi-FI', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  });
  const startTime = s.toLocaleTimeString('fi-FI', {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (endRaw) {
    const e = new Date(endRaw);
    if (!Number.isNaN(e.getTime())) {
      const endDateStr = e.toLocaleDateString('fi-FI', {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      });
      if (endDateStr === dateStr) {
        const endTime = e.toLocaleTimeString('fi-FI', {
          hour: '2-digit',
          minute: '2-digit',
        });
        return startTime !== endTime
          ? `${dateStr} klo ${startTime}–${endTime}`
          : `${dateStr} klo ${startTime}`;
      }
      return `${dateStr} – ${endDateStr}`;
    }
  }
  return startTime !== '00.00' && startTime !== '00:00'
    ? `${dateStr} klo ${startTime}`
    : dateStr;
}

function matchFallbackCoords(text: string): { lat: number; lon: number } | null {
  const lower = text.toLowerCase();
  for (const item of FALLBACK_COORDS) {
    if (item.keys.some((k) => lower.includes(k))) {
      return { lat: item.lat, lon: item.lon };
    }
  }
  return null;
}

function normalizeKseItem(item: any): KsEventItem | null {
  const title = getFiText(item?.name);
  if (!title) return null;

  const loc = item?.location && typeof item.location === 'object' ? item.location : {};
  const locName = getFiText(loc.name);
  const street = getFiText(loc.street_address);
  const locality = getFiText(loc.address_locality);
  const extra = getFiText(item?.location_extra_info);
  const placeText =
    [locName, street, locality].filter(Boolean).join(', ') || extra || 'Keski-Suomi';

  let lat: number | null = null;
  let lon: number | null = null;
  const coords = loc?.position?.coordinates;
  if (Array.isArray(coords) && coords.length >= 2) {
    const rawLon = Number(coords[0]);
    const rawLat = Number(coords[1]);
    if (
      Number.isFinite(rawLat) &&
      Number.isFinite(rawLon) &&
      rawLat > 59 &&
      rawLat < 71 &&
      rawLon > 19 &&
      rawLon < 32
    ) {
      lat = rawLat;
      lon = rawLon;
    }
  }

  if (lat === null || lon === null) {
    const fb = matchFallbackCoords(`${extra} ${locName} ${street} ${locality}`);
    if (fb) {
      lat = fb.lat;
      lon = fb.lon;
    }
  }

  const rawId = String(item?.id || item?.['@id'] || '');
  const cleanId = rawId.split('/').filter(Boolean).pop()?.split(':').pop() || rawId;
  const url = cleanId
    ? `https://keskisuomievents.fi/home/event/${encodeURIComponent(cleanId)}`
    : 'https://keskisuomievents.fi/home';

  const imageUrl =
    Array.isArray(item?.images) && item.images[0]?.url
      ? String(item.images[0].url)
      : null;

  return {
    id: `kse-${cleanId || title}`,
    title,
    timeText: formatKseTimeFi(item?.start_time, item?.end_time),
    startTime: item?.start_time ?? null,
    placeText,
    url,
    imageUrl,
    lat,
    lon,
    source: 'ks-events',
  };
}

async function fetchKseFeed(url: string): Promise<KsEventItem[]> {
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return [];
    const json = await res.json();
    const rawList = Array.isArray(json?.data) ? json.data : [];
    return rawList
      .map(normalizeKseItem)
      .filter((x: KsEventItem | null): x is KsEventItem => x !== null);
  } catch {
    return [];
  }
}

async function fetchKohdekorttiEvents(): Promise<KsEventItem[]> {
  try {
    const now = new Date();
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);

    const { data: posts, error } = await supabase
      .from('posts')
      .select(
        'id, type, title, place_id, target_id, event_start_at, event_end_at, image_url, municipality, created_at, status, visibility',
      )
      .eq('type', 'event')
      .eq('visibility', 'public')
      .in('status', ['published', 'APPROVED'])
      .not('place_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error || !posts || posts.length === 0) return [];

    const placeIds = Array.from(new Set(posts.map((p: any) => p.place_id).filter(Boolean)));
    const { data: placesRaw } = await supabase
      .from('places')
      .select('id, place_id, name, canonical_name, municipality, lat, lon')
      .in('place_id', placeIds);

    const placeMap = new Map<string, any>();
    (placesRaw || []).forEach((pl: any) => {
      if (pl?.id) placeMap.set(pl.id, pl);
      if (pl?.place_id) placeMap.set(pl.place_id, pl);
    });

    const results: KsEventItem[] = [];
    for (const p of posts as any[]) {
      const compareIso = p.event_end_at || p.event_start_at;
      if (compareIso) {
        const d = new Date(compareIso);
        if (!Number.isNaN(d.getTime()) && d < yesterday) continue;
      }

      const pl = placeMap.get(p.place_id);
      if (!pl) continue;
      const lat = typeof pl.lat === 'number' ? pl.lat : null;
      const lon = typeof pl.lon === 'number' ? pl.lon : null;
      if (lat === null || lon === null) continue;

      const targetId = p.target_id || p.id;
      const placeLabel = [pl.name || pl.canonical_name || '', pl.municipality || '']
        .filter(Boolean)
        .filter((v, idx, arr) => idx === 0 || !arr[0].toLowerCase().includes(v.toLowerCase()))
        .join(', ');

      results.push({
        id: `kk-${targetId}`,
        title: p.title || 'Tapahtuma',
        timeText: formatKseTimeFi(p.event_start_at, p.event_end_at),
        startTime: p.event_start_at ?? null,
        placeText: placeLabel || 'Laukaa',
        placeId: p.place_id,
        url: `https://laukaainfo.fi/kohdekortti.html?id=${encodeURIComponent(targetId)}`,
        imageUrl: p.image_url ?? null,
        lat,
        lon,
        source: 'kohdekortti',
      });
    }
    return results;
  } catch {
    return [];
  }
}

export async function loadKsEvents(): Promise<KsEventItem[]> {
  if (cachedEventsPromise) return cachedEventsPromise;

  cachedEventsPromise = Promise.all([
    fetchKseFeed(KSE_LAUKAA_URL),
    fetchKseFeed(KSE_GENERAL_URL),
    fetchKohdekorttiEvents(),
  ]).then(([kseLaukaa, kseGeneral, kohdekorttiEvents]) => {
    const merged = new Map<string, KsEventItem>();
    for (const ev of [...kohdekorttiEvents, ...kseLaukaa, ...kseGeneral]) {
      if (!merged.has(ev.id)) {
        merged.set(ev.id, ev);
      }
    }
    return Array.from(merged.values());
  });

  return cachedEventsPromise;
}
