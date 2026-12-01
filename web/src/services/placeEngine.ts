import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://duxluwyqxvbmkkjzuzkz.supabase.co';
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_HgfWyipuSO7gvsVUR1smNQ_aXox2OPu';

// Read-only selainasiakas (käyttää vain julkista anon/publishable-avainta)
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export interface PlaceRow {
  id: string;
  place_id?: string | null;
  name: string;
  canonical_name?: string | null;
  type?: string | null;
  place_type?: string | null;
  place_level?: string | null;
  municipality?: string | null;
  description?: string | null;
  short_description?: string | null;
  long_description?: string | null;
  primary_image_url?: string | null;
  parent_place_id?: string | null;
  lat?: number | null;
  lon?: number | null;
  status?: string | null;
}

export interface TagInfo {
  tag_id: string;
  name: string;
  category?: string | null;
}

export type DistributionContext = 'gotolocal' | 'laukaainfo' | 'all';

export interface PlacePostItem {
  id: string;
  title: string;
  summary?: string | null;
  content?: string | null;
  image_url?: string | null;
  created_at?: string | null;
  published_at?: string | null;
  status?: string | null;
  visibility?: string | null;
  content_type?: string | null;
  themes: TagInfo[];
  publicationTargets: string[];
}

export interface PlaceRouteItem {
  id: string;
  place_id?: string | null;
  title: string;
  description?: string | null;
  category?: string | null;
  distance_meters?: number | null;
  theme_id?: string | null;
}

export interface PlacePageData {
  place: PlaceRow;
  slug: string;
  heroImageUrl: string;
  galleryImages: Array<{ url: string; title?: string }>;
  ancestors: PlaceRow[];
  children: PlaceRow[];
  childThemesById: Record<string, TagInfo[]>;
  allGeoPlaces: PlaceRow[];
  placeThemes: TagInfo[];
  posts: PlacePostItem[];
  routes: PlaceRouteItem[];
  laukaaInfoUrl: string | null;
}

export interface ExplorerPlaceSummary {
  place: PlaceRow;
  slug: string;
  childCount: number;
  themeCount: number;
}

export interface ExplorerThemeSummary {
  tag: TagInfo;
  placeCount: number;
}

export interface ExplorerData {
  places: ExplorerPlaceSummary[];
  themes: ExplorerThemeSummary[];
  municipalities: string[];
  totalPlaces: number;
}

export type PlaceLoadResult =
  | { kind: 'found'; data: PlacePageData }
  | { kind: 'collision'; slug: string; candidates: PlaceRow[] }
  | { kind: 'not_found'; slug: string };

export function toPlaceSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[äå]/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const LAUKAAINFO_PLACE_IMAGES: Record<string, string> = {
  laukaa: 'https://laukaainfo.fi/hero-kuva.webp',
  lievestuore: 'https://laukaainfo.fi/kuvia/hero_new_2.jpg',
  leppavesi: 'https://laukaainfo.fi/kuvia/hero_new_3.jpg',
  vihtavuori: 'https://laukaainfo.fi/kuvia/hero_new_4.jpg',
  vehnia: 'https://laukaainfo.fi/kuvia/hero_new_5.jpg',
  'peurungan-alue': 'https://laukaainfo.fi/kuvia/hero_new_6.jpg',
  'mustavuoren-ulkoilualue': 'https://laukaainfo.fi/kuvia/hero_new_7.jpg',
  'mustavuoren-laavu': 'https://laukaainfo.fi/kuvia/hero_new_8.jpg',
  saraakallio: 'https://laukaainfo.fi/kuvia/hero_new_9.jpg',
  kuusaa: 'https://laukaainfo.fi/kuvia/hero_new_10.jpg',
  'keski-suomi': 'https://laukaainfo.fi/kuvia/hero_new_1.jpg',
};

const LAUKAAINFO_FALLBACK_POOL = [
  'https://laukaainfo.fi/kuvia/hero_new_1.jpg',
  'https://laukaainfo.fi/kuvia/hero_new_2.jpg',
  'https://laukaainfo.fi/kuvia/hero_new_3.jpg',
  'https://laukaainfo.fi/kuvia/hero_new_4.jpg',
  'https://laukaainfo.fi/kuvia/hero_new_5.jpg',
  'https://laukaainfo.fi/kuvia/hero_new_6.jpg',
  'https://laukaainfo.fi/kuvia/hero_new_7.jpg',
  'https://laukaainfo.fi/kuvia/hero_new_8.jpg',
  'https://laukaainfo.fi/kuvia/hero_new_9.jpg',
  'https://laukaainfo.fi/kuvia/hero_new_10.jpg',
  'https://laukaainfo.fi/kuvia/hero_new_11.jpg',
  'https://laukaainfo.fi/kuvia/hero_new_12.jpg',
];

export function resolveFallbackPlaceImage(place: PlaceRow): string {
  if (place.primary_image_url) return place.primary_image_url;
  const slug = getPlaceDisplaySlug(place);
  if (LAUKAAINFO_PLACE_IMAGES[slug]) return LAUKAAINFO_PLACE_IMAGES[slug];
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return LAUKAAINFO_FALLBACK_POOL[hash % LAUKAAINFO_FALLBACK_POOL.length];
}

export function resolveThemeImage(tagId: string): string {
  const lower = tagId.toLowerCase();
  if (lower.includes('hist') || lower.includes('perin')) return 'https://laukaainfo.fi/kuvia/hero_new_2.jpg';
  if (lower.includes('luon') || lower.includes('mets')) return 'https://laukaainfo.fi/kuvia/hero_new_7.jpg';
  if (lower.includes('vesi') || lower.includes('ranta') || lower.includes('kala')) return 'https://laukaainfo.fi/kuvia/hero_new_10.jpg';
  if (lower.includes('liik') || lower.includes('reit') || lower.includes('ulko')) return 'https://laukaainfo.fi/kuvia/hero_new_8.jpg';
  if (lower.includes('kult') || lower.includes('taid')) return 'https://laukaainfo.fi/kuvia/hero_new_9.jpg';
  if (lower.includes('palv') || lower.includes('yrity')) return 'https://laukaainfo.fi/kuvia/hero_new_3.jpg';
  return 'https://laukaainfo.fi/kuvia/hero_new_1.jpg';
}

export function getPlaceDisplaySlug(p: PlaceRow): string {
  return toPlaceSlug(p.canonical_name || p.name || p.place_id || p.id);
}

/**
 * Selkeä julkaisukelpoisuuden tarkistus.
 * Estää draftien, cleanup_pending-, hylättyjen ja yksityisten rivien näkymisen.
 */
export function isPubliclyDisplayable(row: {
  visibility?: string | null;
  status?: string | null;
}): boolean {
  const vis = row.visibility ? String(row.visibility).trim().toLowerCase() : null;
  const st = row.status ? String(row.status).trim().toLowerCase() : null;

  if (vis && vis !== 'public') {
    return false;
  }
  if (
    st === 'draft' ||
    st === 'idea' ||
    st === 'rejected' ||
    st === 'archived' ||
    st === 'deleted' ||
    st === 'cleanup_pending'
  ) {
    return false;
  }
  if (st === 'published' || st === 'approved') {
    return vis === 'public' || vis === null;
  }
  return false;
}

/**
 * 1. placeResolver: ratkaisee URL-slugin tai UUID:n pysyvään paikkaan (tunnistaa törmäykset).
 */
export function placeResolver(
  allPlaces: PlaceRow[],
  slugOrId: string,
):
  | { status: 'found'; place: PlaceRow }
  | { status: 'collision'; candidates: PlaceRow[] }
  | { status: 'not_found' } {
  const raw = slugOrId.trim();
  const rawLower = raw.toLowerCase();

  const byId = allPlaces.find(
    (p) =>
      p.id.toLowerCase() === rawLower ||
      (p.place_id && p.place_id.toLowerCase() === rawLower),
  );
  if (byId) {
    return { status: 'found', place: byId };
  }

  const normalizedTarget = toPlaceSlug(raw || 'lievestuore');
  const exactSlugMatches = allPlaces.filter(
    (p) =>
      (p.canonical_name && toPlaceSlug(p.canonical_name) === normalizedTarget) ||
      toPlaceSlug(p.name) === normalizedTarget,
  );

  if (exactSlugMatches.length === 1) {
    return { status: 'found', place: exactSlugMatches[0] };
  }
  if (exactSlugMatches.length > 1) {
    return { status: 'collision', candidates: exactSlugMatches };
  }

  // Osittais- ja taivutusosuma (esim. "mustavuo", "mustavuoren", "mustavuori")
  const stem =
    normalizedTarget.length >= 5
      ? normalizedTarget.replace(/(?:en|in|n|i)$/, '')
      : normalizedTarget;

  const partialMatches = allPlaces.filter((p) => {
    const sName = toPlaceSlug(p.name);
    const sCanon = p.canonical_name ? toPlaceSlug(p.canonical_name) : '';
    return (
      sName.includes(normalizedTarget) ||
      (sCanon && sCanon.includes(normalizedTarget)) ||
      (stem.length >= 4 && (sName.includes(stem) || (sCanon && sCanon.includes(stem))))
    );
  });

  if (partialMatches.length === 1) {
    return { status: 'found', place: partialMatches[0] };
  }
  if (partialMatches.length > 1) {
    return { status: 'collision', candidates: partialMatches };
  }

  return { status: 'not_found' };
}

/**
 * 2. placeHierarchy: rakentaa todelliseen parent_place_id-ketjuun perustuvan hierarkian.
 */
export function placeHierarchy(
  allPlaces: PlaceRow[],
  place: PlaceRow,
): { ancestors: PlaceRow[]; children: PlaceRow[] } {
  const ancestors: PlaceRow[] = [];
  const visited = new Set<string>([place.id]);
  let current: PlaceRow | undefined = place;

  while (current?.parent_place_id) {
    const parentRef: string = current.parent_place_id;
    const parent: PlaceRow | undefined = allPlaces.find(
      (p) => p.id === parentRef || (p.place_id && p.place_id === parentRef),
    );
    if (!parent || visited.has(parent.id)) break;
    visited.add(parent.id);
    ancestors.unshift(parent);
    current = parent;
  }

  const placeKeys = Array.from(
    new Set([place.id, ...(place.place_id ? [place.place_id] : [])]),
  );
  const children = allPlaces
    .filter((p) => p.parent_place_id && placeKeys.includes(p.parent_place_id))
    .sort((a, b) => a.name.localeCompare(b.name, 'fi'));

  return { ancestors, children };
}

/**
 * 3. placeThemes: hakee paikan teemat (theme_places + tags).
 */
export async function placeThemes(
  placeKeys: string[],
  tagMap: Map<string, TagInfo>,
): Promise<TagInfo[]> {
  const { data: themePlacesRaw } = await supabase
    .from('theme_places')
    .select('place_id, tag_id')
    .in('place_id', placeKeys);

  const result: TagInfo[] = [];
  const seen = new Set<string>();
  (themePlacesRaw || []).forEach((tp: any) => {
    if (tp?.tag_id && !seen.has(tp.tag_id)) {
      seen.add(tp.tag_id);
      result.push(tagMap.get(tp.tag_id) || { tag_id: tp.tag_id, name: tp.tag_id });
    }
  });
  return result;
}

export function extractPublicationTargets(studioMeta: any): string[] {
  const rawTargets = studioMeta?.publication_targets;
  if (!Array.isArray(rawTargets)) return [];
  const normalized = new Set<string>();
  for (const item of rawTargets) {
    if (!item || item.enabled === false) continue;
    const rawId = typeof item === 'string' ? item : item.target_id;
    if (typeof rawId !== 'string' || !rawId.trim()) continue;
    const id = rawId.trim().toLowerCase();
    normalized.add(id === 'gotolocals' ? 'gotolocal' : id);
  }
  return Array.from(normalized);
}

/**
 * Phase 2 jakelusuodatus:
 * - context === 'all' -> kaikki julkiset sisällöt
 * - Jos sisällöllä on studio_meta.publication_targets, kunnioitetaan sitä
 * - Legacy-sisällöt ilman studio_meta.publication_targets näkyvät, jos includeLegacyUntargeted === true
 */
export function isVisibleForContext(
  post: PlacePostItem,
  context: DistributionContext,
  includeLegacyUntargeted = true,
): boolean {
  if (context === 'all') return true;
  if (post.publicationTargets.length === 0) {
    return includeLegacyUntargeted;
  }
  return post.publicationTargets.includes(context);
}

/**
 * 4. placeContent: hakee paikan julkiset sisällöt ja niiden teemat.
 */
export async function placeContent(
  placeKeys: string[],
  tagMap: Map<string, TagInfo>,
): Promise<PlacePostItem[]> {
  const postSelect =
    'id, type, title, description, content, image_url, created_at, published_at, status, visibility, place_id, tags, studio_meta, post_media(url, media_type)';

  const [{ data: directPosts }, { data: postPlaceLinks }] = await Promise.all([
    supabase
      .from('posts')
      .select(postSelect)
      .in('place_id', placeKeys)
      .order('created_at', { ascending: false })
      .limit(30),
    supabase.from('post_places').select('post_id').in('place_id', placeKeys),
  ]);

  const linkedPostIds = Array.from(
    new Set((postPlaceLinks || []).map((r: any) => r.post_id).filter(Boolean)),
  );
  let linkedPosts: any[] = [];
  if (linkedPostIds.length > 0) {
    const { data } = await supabase
      .from('posts')
      .select(postSelect)
      .in('id', linkedPostIds)
      .order('created_at', { ascending: false })
      .limit(30);
    linkedPosts = data || [];
  }

  const combinedMap = new Map<string, any>();
  [...(directPosts || []), ...linkedPosts].forEach((row) => {
    if (!row?.id || combinedMap.has(row.id)) return;
    if (isPubliclyDisplayable(row)) {
      combinedMap.set(row.id, row);
    }
  });

  const postIds = Array.from(combinedMap.keys());
  const postThemesByPost = new Map<string, TagInfo[]>();

  if (postIds.length > 0) {
    const { data: ptRows } = await supabase
      .from('post_themes')
      .select('post_id, tag_id')
      .in('post_id', postIds);

    (ptRows || []).forEach((pt: any) => {
      if (!pt?.post_id || !pt?.tag_id) return;
      const list = postThemesByPost.get(pt.post_id) || [];
      const info = tagMap.get(pt.tag_id) || { tag_id: pt.tag_id, name: pt.tag_id };
      if (!list.some((x) => x.tag_id === info.tag_id)) {
        list.push(info);
      }
      postThemesByPost.set(pt.post_id, list);
    });
  }

  return Array.from(combinedMap.values()).map((row) => {
    const themes = [...(postThemesByPost.get(row.id) || [])];
    if (themes.length === 0 && Array.isArray(row.tags)) {
      row.tags.forEach((tid: string) => {
        if (typeof tid === 'string' && tid.trim()) {
          themes.push(tagMap.get(tid) || { tag_id: tid, name: tid });
        }
      });
    }

    const mediaImage = Array.isArray(row.post_media)
      ? row.post_media.find((m: any) => m?.url && String(m.media_type || '').toLowerCase() !== 'audio')?.url
      : null;

    return {
      id: row.id,
      title: row.title || 'Nimetön sisältö',
      summary: row.description ?? null,
      content: row.content ?? null,
      image_url: row.image_url || mediaImage || null,
      created_at: row.created_at ?? null,
      published_at: row.published_at ?? null,
      status: row.status ?? null,
      visibility: row.visibility ?? null,
      content_type: row.type ?? null,
      themes,
      publicationTargets: extractPublicationTargets(row.studio_meta),
    };
  });
}

/**
 * 5. placeRoutes: hakee paikan ja sen alipaikkojen julkiset reitit (routes-taulu).
 */
export async function placeRoutes(placeKeys: string[]): Promise<PlaceRouteItem[]> {
  if (placeKeys.length === 0) return [];
  const { data, error } = await supabase
    .from('routes')
    .select('id, place_id, title, description, visibility, category, distance_meters, theme_id')
    .in('place_id', placeKeys);

  if (error || !data) return [];

  return (data as any[])
    .filter((r) => {
      const vis = r.visibility ? String(r.visibility).trim().toLowerCase() : null;
      return vis === 'public' || vis === null;
    })
    .map((r) => ({
      id: r.id,
      place_id: r.place_id ?? null,
      title: r.title || 'Nimetön reitti',
      description: r.description ?? null,
      category: r.category ?? null,
      distance_meters: typeof r.distance_meters === 'number' ? r.distance_meters : null,
      theme_id: r.theme_id ?? null,
    }));
}

/**
 * 6. laukaainfoLink: muodostaa linkin nykyiseen LaukaaInfo-näkymään, jos paikka kuuluu Laukaaseen.
 */
export function laukaainfoLink(place: PlaceRow, ancestors: PlaceRow[]): string | null {
  const inLaukaa =
    place.municipality?.toLowerCase() === 'laukaa' ||
    toPlaceSlug(place.name) === 'laukaa' ||
    ancestors.some((a) => toPlaceSlug(a.name) === 'laukaa');
  if (!inLaukaa) return null;
  const stableId = place.place_id || place.id;
  return `https://laukaainfo.fi/tietoa-paikasta.html?id=${encodeURIComponent(stableId)}`;
}

export function isActivePlace(p: { status?: string | null }): boolean {
  const st = p.status ? String(p.status).trim().toLowerCase() : '';
  return st !== 'deleted' && st !== 'archived' && st !== 'rejected' && st !== 'draft';
}

export async function loadPlacePage(slugOrId: string): Promise<PlaceLoadResult> {
  const { data: allPlacesRaw, error: placesError } = await supabase
    .from('places')
    .select(
      'id, place_id, name, canonical_name, type, place_type, place_level, municipality, description, short_description, long_description, primary_image_url, parent_place_id, lat, lon, status',
    )
    .neq('status', 'DELETED');

  if (placesError || !allPlacesRaw) {
    throw new Error(placesError?.message || 'Paikkoja ei saatu haettua Supabasesta.');
  }

  const allPlaces = (allPlacesRaw as PlaceRow[]).filter(isActivePlace);
  const resolved = placeResolver(allPlaces, slugOrId);

  if (resolved.status === 'not_found') {
    return { kind: 'not_found', slug: slugOrId };
  }
  if (resolved.status === 'collision') {
    return { kind: 'collision', slug: slugOrId, candidates: resolved.candidates };
  }

  const place = resolved.place;
  const placeKeys = Array.from(
    new Set([place.id, ...(place.place_id ? [place.place_id] : [])]),
  );

  const { data: tagsRaw } = await supabase.from('tags').select('tag_id, name, category');
  const tagMap = new Map<string, TagInfo>();
  (tagsRaw || []).forEach((t: any) => {
    if (t?.tag_id) {
      tagMap.set(t.tag_id, {
        tag_id: t.tag_id,
        name: t.name || t.tag_id,
        category: t.category ?? null,
      });
    }
  });

  const { ancestors, children } = placeHierarchy(allPlaces, place);
  const childKeys = children.flatMap((c) => (c.place_id ? [c.id, c.place_id] : [c.id]));
  const routeKeys = Array.from(new Set([...placeKeys, ...childKeys]));

  const [themes, posts, routes, childTpRes] = await Promise.all([
    placeThemes(placeKeys, tagMap),
    placeContent(placeKeys, tagMap),
    placeRoutes(routeKeys),
    childKeys.length > 0
      ? supabase.from('theme_places').select('place_id, tag_id').in('place_id', childKeys)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const childThemesById: Record<string, TagInfo[]> = {};
  (childTpRes.data || []).forEach((tp: any) => {
    if (!tp?.place_id || !tp?.tag_id) return;
    const info = tagMap.get(tp.tag_id) || { tag_id: tp.tag_id, name: tp.tag_id };
    const list = childThemesById[tp.place_id] || [];
    if (!list.some((x) => x.tag_id === info.tag_id)) {
      list.push(info);
    }
    childThemesById[tp.place_id] = list;
  });

  const postImages = posts
    .filter((p) => Boolean(p.image_url))
    .map((p) => ({ url: p.image_url as string, title: p.title }));

  const heroImageUrl =
    place.primary_image_url ||
    postImages[0]?.url ||
    resolveFallbackPlaceImage(place);

  const galleryImages = postImages.slice(0, 4);
  const allGeoPlaces = allPlaces.filter(
    (p) => typeof p.lat === 'number' && typeof p.lon === 'number',
  );

  return {
    kind: 'found',
    data: {
      place,
      slug: getPlaceDisplaySlug(place),
      heroImageUrl,
      galleryImages,
      ancestors,
      children,
      childThemesById,
      allGeoPlaces,
      placeThemes: themes,
      posts,
      routes,
      laukaaInfoUrl: laukaainfoLink(place, ancestors),
    },
  };
}

/**
 * Phase 3: Gotolocal Explorer -data (kaikki aktiiviset paikat, kunnat ja teemayhteydet).
 */
export async function loadExplorerData(): Promise<ExplorerData> {
  const [{ data: placesRaw, error: placesError }, { data: tagsRaw }, { data: themePlacesRaw }] =
    await Promise.all([
      supabase
        .from('places')
        .select(
          'id, place_id, name, canonical_name, type, place_type, place_level, municipality, description, short_description, primary_image_url, parent_place_id, lat, lon, status',
        )
        .neq('status', 'DELETED'),
      supabase.from('tags').select('tag_id, name, category'),
      supabase.from('theme_places').select('place_id, tag_id'),
    ]);

  if (placesError || !placesRaw) {
    throw new Error(placesError?.message || 'Paikkaverkon haku epäonnistui.');
  }

  const allPlaces = (placesRaw as PlaceRow[]).filter(isActivePlace);
  const childCounts = new Map<string, number>();
  allPlaces.forEach((p) => {
    if (p.parent_place_id) {
      childCounts.set(p.parent_place_id, (childCounts.get(p.parent_place_id) || 0) + 1);
    }
  });

  const placeThemeCounts = new Map<string, number>();
  const themePlaceCounts = new Map<string, Set<string>>();
  (themePlacesRaw || []).forEach((tp: any) => {
    if (!tp?.place_id || !tp?.tag_id) return;
    placeThemeCounts.set(tp.place_id, (placeThemeCounts.get(tp.place_id) || 0) + 1);
    const set = themePlaceCounts.get(tp.tag_id) || new Set<string>();
    set.add(tp.place_id);
    themePlaceCounts.set(tp.tag_id, set);
  });

  const places: ExplorerPlaceSummary[] = allPlaces
    .map((p) => {
      const cCount =
        (childCounts.get(p.id) || 0) +
        (p.place_id && p.place_id !== p.id ? childCounts.get(p.place_id) || 0 : 0);
      const tCount =
        (placeThemeCounts.get(p.id) || 0) +
        (p.place_id && p.place_id !== p.id ? placeThemeCounts.get(p.place_id) || 0 : 0);
      return {
        place: p,
        slug: getPlaceDisplaySlug(p),
        childCount: cCount,
        themeCount: tCount,
      };
    })
    .sort((a, b) => {
      const scoreA = a.childCount * 3 + a.themeCount;
      const scoreB = b.childCount * 3 + b.themeCount;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.place.name.localeCompare(b.place.name, 'fi');
    });

  const themes: ExplorerThemeSummary[] = (tagsRaw || [])
    .filter((t: any) => t?.tag_id)
    .map((t: any) => ({
      tag: {
        tag_id: t.tag_id,
        name: t.name || t.tag_id,
        category: t.category ?? null,
      },
      placeCount: themePlaceCounts.get(t.tag_id)?.size || 0,
    }))
    .filter((item) => item.placeCount > 0)
    .sort((a, b) => b.placeCount - a.placeCount);

  const municipalities = Array.from(
    new Set(
      allPlaces
        .map((p) => p.municipality?.trim())
        .filter((m): m is string => Boolean(m)),
    ),
  ).sort((a, b) => a.localeCompare(b, 'fi'));

  return {
    places,
    themes,
    municipalities,
    totalPlaces: allPlaces.length,
  };
}

/**
 * Hakee kaikki paikat, joihin tietty teema (tag_id) on kytketty theme_places-taulussa.
 */
export async function loadPlacesByTheme(tagId: string): Promise<PlaceRow[]> {
  const { data: tpRows } = await supabase
    .from('theme_places')
    .select('place_id')
    .eq('tag_id', tagId);

  const ids = Array.from(new Set((tpRows || []).map((r: any) => r.place_id).filter(Boolean)));
  if (ids.length === 0) return [];

  const { data: placesRaw } = await supabase
    .from('places')
    .select(
      'id, place_id, name, canonical_name, type, place_type, place_level, municipality, description, short_description, primary_image_url, parent_place_id, lat, lon, status',
    )
    .neq('status', 'DELETED')
    .in('id', ids);

  return ((placesRaw || []) as PlaceRow[])
    .filter(isActivePlace)
    .sort((a, b) => a.name.localeCompare(b.name, 'fi'));
}
