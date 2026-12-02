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

export type CardRouteKind = 'tietokortti' | 'kohde';

export interface CardAttachment {
  id?: string;
  url: string;
  filename?: string | null;
  file_name?: string | null;
  title?: string | null;
  mime_type?: string | null;
  file_size?: number | null;
}

export interface CardDetailData {
  id: string;
  cardKind: CardRouteKind;
  slug: string;
  title: string;
  summary: string | null;
  content: string | null;
  contentType: string | null;
  imageUrl: string | null;
  galleryImages: Array<{ url: string; title?: string }>;
  links: string[];
  youtubeIds: string[];
  attachments: CardAttachment[];
  themes: TagInfo[];
  place: PlaceRow | null;
  placeSlug: string | null;
  publicationTargets: string[];
  createdAt: string | null;
  publishedAt: string | null;
  canonicalUrl: string;
  laukaaInfoUrl: string;
}

export type CardLoadResult =
  | { kind: 'found'; data: CardDetailData }
  | { kind: 'not_found' };

export function getCardRouteType(contentType?: string | null): CardRouteKind {
  const lower = String(contentType || '').trim().toLowerCase();
  if (
    lower === 'target' ||
    lower === 'place_target' ||
    lower === 'kohde' ||
    lower === 'kohdekortti' ||
    lower === 'destination'
  ) {
    return 'kohde';
  }
  return 'tietokortti';
}

export function getCardDisplaySlug(post: {
  id: string;
  title?: string | null;
}): string {
  const base = toPlaceSlug(post.title || '');
  return base ? `${base}--${post.id}` : post.id;
}

function extractPostLinksFromRow(post: any): string[] {
  const collected: string[] = [];
  const pushUrl = (u: unknown) => {
    if (typeof u !== 'string') return;
    const trimmed = u.trim();
    if (trimmed && /^https?:\/\//i.test(trimmed)) {
      collected.push(trimmed);
    }
  };

  const rawLink = post?.link;
  if (typeof rawLink === 'string') {
    const trimmed = rawLink.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) parsed.forEach(pushUrl);
        else if (parsed && Array.isArray(parsed.links)) parsed.links.forEach(pushUrl);
      } catch {
        pushUrl(trimmed);
      }
    } else {
      pushUrl(trimmed);
    }
  } else if (rawLink && typeof rawLink === 'object') {
    if (Array.isArray(rawLink)) rawLink.forEach(pushUrl);
    else if (Array.isArray(rawLink.links)) rawLink.links.forEach(pushUrl);
  }

  const metaLinks = post?.studio_meta?.links;
  if (Array.isArray(metaLinks)) metaLinks.forEach(pushUrl);

  return Array.from(new Set(collected));
}

function extractYouTubeIdFromUrl(rawUrl: string): string | null {
  const m = rawUrl.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([a-zA-Z0-9_-]{11})/,
  );
  return m ? m[1] : null;
}

export async function loadCardDetail(
  slugOrId: string,
): Promise<CardLoadResult> {
  const raw = decodeURIComponent(String(slugOrId || '').trim());
  if (!raw) return { kind: 'not_found' };

  const idFromDoubleDash = raw.includes('--')
    ? raw.slice(raw.lastIndexOf('--') + 2).trim()
    : raw;

  const fetchPostRow = async (selectStr: string) => {
    // 1. Suora ID-haku
    const { data: byId } = await supabase
      .from('posts')
      .select(selectStr)
      .eq('id', idFromDoubleDash)
      .maybeSingle();
    if (byId) return byId;

    // 2. Haku otsikkoslugin perusteella (jos annettiin pelkkä slug ilman --id)
    const { data: recentRows } = await supabase
      .from('posts')
      .select(selectStr)
      .order('created_at', { ascending: false })
      .limit(200);
    const targetSlug = toPlaceSlug(raw);
    return (
      (recentRows || []).find(
        (r: any) =>
          r?.id === raw ||
          toPlaceSlug(r?.title || '') === targetSlug,
      ) || null
    );
  };

  let row: any = null;
  try {
    row = await fetchPostRow('*, post_attachments(*), post_media(*)');
  } catch {
    row = await fetchPostRow('*');
  }
  if (!row) {
    row = await fetchPostRow('*');
  }
  if (!row || !isPubliclyDisplayable(row)) {
    return { kind: 'not_found' };
  }

  const cardKind = getCardRouteType(row.type);
  const slug = getCardDisplaySlug(row);
  const publicationTargets = extractPublicationTargets(row.studio_meta);

  // Teemat
  const [{ data: tagsRaw }, { data: ptRows }, { data: ppRows }] = await Promise.all([
    supabase.from('tags').select('tag_id, name, category'),
    supabase.from('post_themes').select('tag_id').eq('post_id', row.id),
    supabase.from('post_places').select('place_id').eq('post_id', row.id),
  ]);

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

  const themes: TagInfo[] = [];
  const seenTags = new Set<string>();
  const addTag = (tagIdOrLabel: string) => {
    const clean = String(tagIdOrLabel || '').trim();
    if (!clean || seenTags.has(clean.toLowerCase())) return;
    seenTags.add(clean.toLowerCase());
    themes.push(tagMap.get(clean) || { tag_id: clean, name: clean });
  };
  (ptRows || []).forEach((pt: any) => pt?.tag_id && addTag(pt.tag_id));
  if (typeof row.tags === 'string') {
    row.tags.split(',').forEach(addTag);
  }

  // Linkitetty paikka
  const placeRef =
    row.place_id || (ppRows && ppRows[0] && (ppRows[0] as any).place_id) || null;
  let place: PlaceRow | null = null;
  if (placeRef) {
    const { data: pRow } = await supabase
      .from('places')
      .select(
        'id, place_id, name, canonical_name, type, place_type, place_level, municipality, description, short_description, primary_image_url, parent_place_id, lat, lon, status',
      )
      .or(`id.eq.${placeRef},place_id.eq.${placeRef}`)
      .maybeSingle();
    if (pRow) place = pRow as PlaceRow;
  }

  // Kuvat, linkit, YouTube ja liitteet
  const rawLinks = extractPostLinksFromRow(row);
  const youtubeIds: string[] = [];
  const externalLinks: string[] = [];
  if (typeof row.youtube_url === 'string' && row.youtube_url.trim()) {
    const yt = extractYouTubeIdFromUrl(row.youtube_url.trim());
    if (yt) youtubeIds.push(yt);
  }
  for (const u of rawLinks) {
    const yt = extractYouTubeIdFromUrl(u);
    if (yt) {
      if (!youtubeIds.includes(yt)) youtubeIds.push(yt);
    } else {
      externalLinks.push(u);
    }
  }

  const galleryMap = new Map<string, { url: string; title?: string }>();
  if (row.image_url) {
    galleryMap.set(row.image_url, { url: row.image_url, title: row.title });
  }
  if (Array.isArray(row.post_media)) {
    for (const m of row.post_media) {
      if (m?.url && !galleryMap.has(m.url)) {
        galleryMap.set(m.url, { url: m.url, title: m.title || row.title });
      }
    }
  }

  const attachments: CardAttachment[] = Array.isArray(row.post_attachments)
    ? row.post_attachments.filter((a: any) => a && a.url)
    : [];

  const laukaainfoPage = cardKind === 'kohde' ? 'kohdekortti.html' : 'tietokortti.html';
  const laukaainfoUrl = `https://laukaainfo.fi/${laukaainfoPage}?id=${encodeURIComponent(row.id)}`;
  const isLaukaaOnly =
    publicationTargets.length > 0 &&
    !publicationTargets.includes('gotolocal') &&
    publicationTargets.includes('laukaainfo');

  return {
    kind: 'found',
    data: {
      id: row.id,
      cardKind,
      slug,
      title: row.title || 'Kortti',
      summary: row.description ?? null,
      content: row.content ?? null,
      contentType: row.type ?? null,
      imageUrl: row.image_url ?? (galleryMap.values().next().value?.url ?? null),
      galleryImages: Array.from(galleryMap.values()),
      links: externalLinks,
      youtubeIds,
      attachments,
      themes,
      place,
      placeSlug: place ? getPlaceDisplaySlug(place) : null,
      publicationTargets,
      createdAt: row.created_at ?? null,
      publishedAt: row.published_at ?? null,
      canonicalUrl: isLaukaaOnly
        ? laukaainfoUrl
        : `https://gotolocal.net/${cardKind}/${encodeURIComponent(slug)}`,
      laukaaInfoUrl: laukaainfoUrl,
    },
  };
}

// ==================== REITIT (/reitti/:slug) ====================

export interface RouteStopItem {
  name: string;
  description?: string;
  lat: number;
  lon: number;
}

export interface RouteDetailData {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string | null;
  experienceType: string | null;
  coverImage: string | null;
  distanceMeters: number | null;
  themeId: string | null;
  place: PlaceRow | null;
  placeSlug: string | null;
  stops: RouteStopItem[];
  pathCoords: Array<[number, number]>;
  canonicalUrl: string;
  laukaaInfoUrl: string;
}

export type RouteLoadResult =
  | { kind: 'found'; data: RouteDetailData }
  | { kind: 'not_found' };

export function getRouteDisplaySlug(route: { id: string; title?: string | null }): string {
  const base = toPlaceSlug(route.title || '');
  return base ? `${base}--${route.id}` : route.id;
}

export async function loadRouteDetail(slugOrId: string): Promise<RouteLoadResult> {
  const raw = decodeURIComponent(String(slugOrId || '').trim());
  if (!raw) return { kind: 'not_found' };
  const idPart = raw.includes('--') ? raw.slice(raw.lastIndexOf('--') + 2).trim() : raw;

  let row: any = null;
  const { data: byId } = await supabase
    .from('routes')
    .select('*')
    .eq('id', idPart)
    .maybeSingle();
  if (byId) {
    row = byId;
  } else {
    const { data: allRoutes } = await supabase
      .from('routes')
      .select('*')
      .limit(200);
    const targetSlug = toPlaceSlug(raw);
    row = (allRoutes || []).find(
      (r: any) => r?.id === raw || toPlaceSlug(r?.title || '') === targetSlug,
    ) || null;
  }

  if (!row) return { kind: 'not_found' };
  const vis = row.visibility ? String(row.visibility).trim().toLowerCase() : null;
  if (vis && vis !== 'public') return { kind: 'not_found' };

  const stops: RouteStopItem[] = [];
  const pathCoords: Array<[number, number]> = [];
  let geo = row.route_geojson;
  if (typeof geo === 'string') {
    try {
      geo = JSON.parse(geo);
    } catch {
      geo = null;
    }
  }
  if (geo && Array.isArray(geo.features)) {
    for (const f of geo.features) {
      const geom = f?.geometry;
      if (!geom) continue;
      if (geom.type === 'Point' && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
        const [lon, lat] = geom.coordinates;
        if (typeof lat === 'number' && typeof lon === 'number') {
          stops.push({
            name: f?.properties?.name || f?.properties?.title || `Piste ${stops.length + 1}`,
            description: f?.properties?.description || f?.properties?.note || undefined,
            lat,
            lon,
          });
        }
      } else if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
        for (const c of geom.coordinates) {
          if (Array.isArray(c) && c.length >= 2 && typeof c[1] === 'number' && typeof c[0] === 'number') {
            pathCoords.push([c[1], c[0]]);
          }
        }
      } else if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) {
        for (const line of geom.coordinates) {
          if (!Array.isArray(line)) continue;
          for (const c of line) {
            if (Array.isArray(c) && c.length >= 2 && typeof c[1] === 'number' && typeof c[0] === 'number') {
              pathCoords.push([c[1], c[0]]);
            }
          }
        }
      }
    }
  }

  let place: PlaceRow | null = null;
  if (row.place_id) {
    const { data: pRow } = await supabase
      .from('places')
      .select(
        'id, place_id, name, canonical_name, type, place_type, place_level, municipality, description, short_description, primary_image_url, parent_place_id, lat, lon, status',
      )
      .or(`id.eq.${row.place_id},place_id.eq.${row.place_id}`)
      .maybeSingle();
    if (pRow) place = pRow as PlaceRow;
  }

  const slug = getRouteDisplaySlug(row);
  return {
    kind: 'found',
    data: {
      id: row.id,
      slug,
      title: row.title || 'Reitti',
      description: row.description ?? null,
      category: row.category ?? null,
      experienceType: row.experience_type ?? null,
      coverImage: row.cover_image ?? null,
      distanceMeters: typeof row.distance_meters === 'number' ? row.distance_meters : null,
      themeId: row.theme_id ?? null,
      place,
      placeSlug: place ? getPlaceDisplaySlug(place) : null,
      stops,
      pathCoords,
      canonicalUrl: `https://gotolocal.net/reitti/${encodeURIComponent(slug)}`,
      laukaaInfoUrl: `https://laukaainfo.fi/reitti.html?id=${encodeURIComponent(row.id)}`,
    },
  };
}

// ==================== YRITYKSET (/yritys/:slug) ====================

export interface CompanyDetailData {
  id: string;
  slug: string;
  name: string;
  category: string | null;
  description: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  logo: string | null;
  images: string[];
  lat: number | null;
  lon: number | null;
  serviceMode: string | null;
  serviceRadius: string | null;
  tags: string[];
  facebook: string | null;
  instagram: string | null;
  linkedin: string | null;
  tiktok: string | null;
  whatsapp: string | null;
  alueSlug: string | null;
  kuntaSlug: string | null;
  canonicalUrl: string;
  laukaaInfoUrl: string;
}

export type CompanyLoadResult =
  | { kind: 'found'; data: CompanyDetailData }
  | { kind: 'not_found' };

export function getCompanyDisplaySlug(company: { id: string; nimi?: string | null; name?: string | null }): string {
  const base = toPlaceSlug(company.nimi || company.name || '');
  return base ? `${base}--${company.id}` : company.id;
}

function normalizeCompanyImageUrl(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s || s === '-') return '';
  if (s.startsWith('get_image.php')) return `https://www.mediazoo.fi/laukaainfo-web/${s}`;
  if (s.startsWith('/get_image.php')) return `https://www.mediazoo.fi/laukaainfo-web${s}`;
  return s;
}

async function fetchAllCompaniesRaw(): Promise<any[]> {
  try {
    let res = await fetch('/api/companies');
    if (!res.ok) {
      res = await fetch('https://www.mediazoo.fi/laukaainfo-web/get_companies.php?limit=9999');
    }
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json) ? json : json?.results || [];
  } catch {
    return [];
  }
}

export async function loadCompanyDetail(slugOrId: string): Promise<CompanyLoadResult> {
  const raw = decodeURIComponent(String(slugOrId || '').trim());
  if (!raw) return { kind: 'not_found' };
  const idPart = raw.includes('--') ? raw.slice(raw.lastIndexOf('--') + 2).trim() : raw;
  const targetSlug = toPlaceSlug(raw);

  const list = await fetchAllCompaniesRaw();
  const match = list.find((c: any) => {
    const cId = String(c?.id || '').trim();
    const numId = cId.replace(/^company-/, '');
    const cSlug = toPlaceSlug(c?.nimi || c?.name || '');
    return (
      cId === idPart ||
      numId === idPart ||
      cId === raw ||
      (targetSlug && cSlug === targetSlug)
    );
  });

  if (!match) return { kind: 'not_found' };

  const compId = String(match.id || '');
  const numId = compId.replace(/^company-/, '');

  // Yhdistetään myös Supabasen MANUAL entity_tags -tunnisteet
  const baseTags = String(match.tags || '')
    .split(',')
    .map((t) => t.trim().replace(/^#+/, ''))
    .filter(Boolean);
  let extraTags: string[] = [];
  try {
    const { data: etRows } = await supabase
      .from('entity_tags')
      .select('tag_id')
      .neq('source', 'AI')
      .in('entity_type', ['COMPANY', 'company'])
      .in('entity_id', [compId, numId]);
    const tagIds = Array.from(new Set((etRows || []).map((r: any) => r?.tag_id).filter(Boolean)));
    if (tagIds.length > 0) {
      const { data: tagRows } = await supabase
        .from('tags')
        .select('tag_id, name')
        .in('tag_id', tagIds);
      const nameById = new Map((tagRows || []).map((t: any) => [t.tag_id, t.name || t.tag_id]));
      extraTags = tagIds.map((id) => String(nameById.get(id) || id));
    }
  } catch {
    // ignore
  }

  const seenTags = new Set<string>();
  const mergedTags: string[] = [];
  for (const t of [...baseTags, ...extraTags]) {
    const k = t.toLowerCase();
    if (!seenTags.has(k)) {
      seenTags.add(k);
      mergedTags.push(t);
    }
  }

  const images = Array.isArray(match.images)
    ? match.images.map(normalizeCompanyImageUrl).filter(Boolean)
    : [];

  const slug = getCompanyDisplaySlug(match);
  const cleanStr = (v: unknown): string | null => {
    const s = String(v ?? '').trim();
    return !s || s === '-' || s.toLowerCase() === 'null' ? null : s;
  };

  return {
    kind: 'found',
    data: {
      id: compId,
      slug,
      name: String(match.nimi || match.name || 'Yritys'),
      category: cleanStr(match.kategoria || match.category),
      description: cleanStr(match.esittely || match.description || match.mainoslause),
      address: cleanStr(match.osoite || match.address),
      phone: cleanStr(match.puhelin || match.phone),
      email: cleanStr(match.email),
      website: cleanStr(match.nettisivu || match.website),
      logo: normalizeCompanyImageUrl(match.logo) || null,
      images,
      lat: typeof match.lat === 'number' ? match.lat : parseFloat(match.lat) || null,
      lon: typeof match.lon === 'number' ? match.lon : parseFloat(match.lon) || null,
      serviceMode: cleanStr(match.palvelutapa || match.service_mode),
      serviceRadius: cleanStr(match.service_radius),
      tags: mergedTags,
      facebook: cleanStr(match.facebook),
      instagram: cleanStr(match.instagram),
      linkedin: cleanStr(match.linkedin),
      tiktok: cleanStr(match.tiktok),
      whatsapp: cleanStr(match.whatsapp),
      alueSlug: cleanStr(match.alue_slug),
      kuntaSlug: cleanStr(match.kunta_slug),
      canonicalUrl: `https://gotolocal.net/yritys/${encodeURIComponent(slug)}`,
      laukaaInfoUrl: `https://laukaainfo.fi/yrityskortti.html?id=${encodeURIComponent(compId)}`,
    },
  };
}
