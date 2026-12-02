import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const SITE_URL = 'https://gotolocal.net';
const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || 'https://duxluwyqxvbmkkjzuzkz.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_HgfWyipuSO7gvsVUR1smNQ_aXox2OPu';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function toPlaceSlug(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[äå]/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isActivePlace(p) {
  const st = p.status ? String(p.status).trim().toLowerCase() : '';
  return st !== 'deleted' && st !== 'archived' && st !== 'rejected' && st !== 'draft';
}

function escapeXml(str) {
  return String(str).replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '&':
        return '&amp;';
      case "'":
        return '&apos;';
      case '"':
        return '&quot;';
      default:
        return c;
    }
  });
}

async function run() {
  const today = new Date().toISOString().slice(0, 10);
  const publicDir = path.resolve(process.cwd(), 'public');
  fs.mkdirSync(publicDir, { recursive: true });

  const urls = [
    {
      loc: `${SITE_URL}/`,
      lastmod: today,
      changefreq: 'daily',
      priority: '1.0',
    },
  ];

  try {
    const [{ data: placesRaw, error: pErr }, { data: tpRaw }, { data: postsRaw }, { data: routesRaw }] = await Promise.all([
      supabase
        .from('places')
        .select('id, place_id, name, canonical_name, place_level, status, updated_at')
        .neq('status', 'DELETED'),
      supabase.from('theme_places').select('place_id, tag_id'),
      supabase
        .from('posts')
        .select('id, type, title, status, visibility, studio_meta, created_at')
        .order('created_at', { ascending: false })
        .limit(500),
      supabase
        .from('routes')
        .select('id, title, visibility, created_at')
        .limit(300),
    ]);

    if (pErr) {
      throw pErr;
    }

    const activePlaces = (placesRaw || []).filter(isActivePlace);

    // Lasketaan slugien esiintymismäärät törmäysten varalta
    const slugCounts = new Map();
    for (const p of activePlaces) {
      const s = toPlaceSlug(p.canonical_name || p.name || p.place_id || p.id);
      if (s) slugCounts.set(s, (slugCounts.get(s) || 0) + 1);
    }

    const placeSlugById = new Map();
    const seenLocs = new Set([`${SITE_URL}/`]);

    for (const p of activePlaces) {
      const baseSlug = toPlaceSlug(p.canonical_name || p.name || p.place_id || p.id);
      const uniqueSegment =
        baseSlug && slugCounts.get(baseSlug) === 1 ? baseSlug : p.id;
      const loc = `${SITE_URL}/place/${encodeURIComponent(uniqueSegment)}`;
      placeSlugById.set(p.id, uniqueSegment);
      if (p.place_id) placeSlugById.set(p.place_id, uniqueSegment);

      if (!seenLocs.has(loc)) {
        seenLocs.add(loc);
        urls.push({
          loc,
          lastmod: (p.updated_at && String(p.updated_at).slice(0, 10)) || today,
          changefreq: 'weekly',
          priority:
            p.place_level === 'municipality' || p.place_level === 'village'
              ? '0.9'
              : '0.8',
        });
      }
    }

    // Lisätään paikka + teema -sivut (theme_places)
    for (const tp of tpRaw || []) {
      if (!tp?.place_id || !tp?.tag_id) continue;
      const seg = placeSlugById.get(tp.place_id);
      if (!seg) continue;
      const loc = `${SITE_URL}/place/${encodeURIComponent(seg)}/theme/${encodeURIComponent(tp.tag_id)}`;
      if (!seenLocs.has(loc)) {
        seenLocs.add(loc);
        urls.push({
          loc,
          lastmod: today,
          changefreq: 'weekly',
          priority: '0.7',
        });
      }
    }

    // Lisätään tietokortti- ja kohdekorttisivut (/tietokortti/..., /kohde/...)
    for (const post of postsRaw || []) {
      if (!post?.id) continue;
      const st = String(post.status || '').trim().toLowerCase();
      const vis = String(post.visibility || '').trim().toLowerCase();
      if (st === 'draft' || st === 'archived' || st === 'deleted' || st === 'rejected') continue;
      if (vis === 'private' || vis === 'draft') continue;

      const targets = Array.isArray(post?.studio_meta?.publication_targets)
        ? post.studio_meta.publication_targets.map((x) =>
            String(typeof x === 'string' ? x : x?.target_id || '').toLowerCase(),
          )
        : [];
      if (targets.length > 0 && !targets.includes('gotolocal') && !targets.includes('gotolocals')) {
        continue;
      }

      const tLower = String(post.type || '').trim().toLowerCase();
      const kind =
        tLower === 'target' || tLower === 'place_target' || tLower === 'kohde' || tLower === 'kohdekortti'
          ? 'kohde'
          : 'tietokortti';
      const baseSlug = toPlaceSlug(post.title || '');
      const slug = baseSlug ? `${baseSlug}--${post.id}` : post.id;
      const loc = `${SITE_URL}/${kind}/${encodeURIComponent(slug)}`;
      if (!seenLocs.has(loc)) {
        seenLocs.add(loc);
        urls.push({
          loc,
          lastmod: (post.created_at && String(post.created_at).slice(0, 10)) || today,
          changefreq: 'weekly',
          priority: '0.7',
        });
      }
    }

    // Lisätään julkiset reitit (/reitti/...)
    for (const rt of routesRaw || []) {
      if (!rt?.id) continue;
      const vis = rt.visibility ? String(rt.visibility).trim().toLowerCase() : null;
      if (vis && vis !== 'public') continue;
      const baseSlug = toPlaceSlug(rt.title || '');
      const slug = baseSlug ? `${baseSlug}--${rt.id}` : rt.id;
      const loc = `${SITE_URL}/reitti/${encodeURIComponent(slug)}`;
      if (!seenLocs.has(loc)) {
        seenLocs.add(loc);
        urls.push({
          loc,
          lastmod: (rt.created_at && String(rt.created_at).slice(0, 10)) || today,
          changefreq: 'weekly',
          priority: '0.7',
        });
      }
    }
  } catch (err) {
    console.warn('Sitemap: Supabase-haku epäonnistui, luodaan perus-sitemap:', err?.message || err);
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`,
    ),
    '</urlset>',
    '',
  ].join('\n');

  fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), xml, 'utf8');
  fs.writeFileSync(
    path.join(publicDir, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
    'utf8',
  );

  console.log(`✅ Luotu public/sitemap.xml (${urls.length} URL-osoitetta) ja public/robots.txt`);
}

run();

