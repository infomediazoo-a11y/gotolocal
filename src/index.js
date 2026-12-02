/**
 * GoToLocal – Cloudflare Worker
 *
 * Palvelee public/-kansion staattiset tiedostot Cloudflare Workers Static Assets
 * -toiminnon kautta ja injektoi korttireiteille (/tietokortti/:slug, /kohde/:slug)
 * dynaamiset SEO- ja canonical-tagit Supabasesta.
 */

const SUPABASE_URL = 'https://duxluwyqxvbmkkjzuzkz.supabase.co';
const SUPABASE_KEY = 'sb_publishable_HgfWyipuSO7gvsVUR1smNQ_aXox2OPu';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toSlug(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[äå]/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function fetchCardMeta(slugOrId) {
  const raw = decodeURIComponent(String(slugOrId || '').trim());
  const idPart = raw.includes('--') ? raw.slice(raw.lastIndexOf('--') + 2).trim() : raw;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/posts?id=eq.${encodeURIComponent(idPart)}&select=id,type,title,description,image_url,studio_meta&limit=1`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
      },
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  } catch {
    return null;
  }
}

async function fetchRouteMeta(slugOrId) {
  const raw = decodeURIComponent(String(slugOrId || '').trim());
  const idPart = raw.includes('--') ? raw.slice(raw.lastIndexOf('--') + 2).trim() : raw;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/routes?id=eq.${encodeURIComponent(idPart)}&select=id,title,description,cover_image&limit=1`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
      },
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  } catch {
    return null;
  }
}

async function fetchCompanyMeta(slugOrId) {
  const raw = decodeURIComponent(String(slugOrId || '').trim());
  const idPart = raw.includes('--') ? raw.slice(raw.lastIndexOf('--') + 2).trim() : raw;
  try {
    const res = await fetch(
      `https://www.mediazoo.fi/laukaainfo-web/get_companies.php?id=${encodeURIComponent(idPart)}`,
      { headers: { 'User-Agent': 'GoToLocalWorker/1.0' } },
    );
    if (!res.ok) return null;
    const json = await res.json();
    const list = Array.isArray(json) ? json : json?.results || [];
    return list[0] || null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/companies') {
      try {
        const res = await fetch(
          'https://www.mediazoo.fi/laukaainfo-web/get_companies.php?limit=9999',
          { headers: { 'User-Agent': 'GoToLocalWorker/1.0' } },
        );
        const body = await res.text();
        return new Response(body, {
          status: res.status,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'access-control-allow-origin': '*',
          },
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: String(err) }), {
          status: 502,
          headers: { 'content-type': 'application/json; charset=utf-8' },
        });
      }
    }

    const cardMatch = url.pathname.match(/^\/(tietokortti|kohde)\/([^/]+)\/?$/i);
    const routeMatch = url.pathname.match(/^\/reitti\/([^/]+)\/?$/i);
    const companyMatch = url.pathname.match(/^\/yritys\/([^/]+)\/?$/i);

    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      if (!cardMatch && !routeMatch && !companyMatch) {
        return assetRes;
      }

      const contentType = assetRes.headers.get('content-type') || '';
      if (!contentType.includes('text/html')) {
        return assetRes;
      }

      let titleStr = '';
      let descStr = '';
      let canonicalUrl = '';
      let ogImage = '';

      if (cardMatch) {
        const card = await fetchCardMeta(cardMatch[2]);
        if (!card) return assetRes;
        const kind = cardMatch[1].toLowerCase() === 'kohde' ? 'kohde' : 'tietokortti';
        const baseSlug = toSlug(card.title || '');
        const canonicalSlug = baseSlug ? `${baseSlug}--${card.id}` : card.id;
        const targets = Array.isArray(card?.studio_meta?.publication_targets)
          ? card.studio_meta.publication_targets.map((x) =>
              String(typeof x === 'string' ? x : x?.target_id || '').toLowerCase(),
            )
          : [];
        const isLaukaaOnly =
          targets.length > 0 && !targets.includes('gotolocal') && targets.includes('laukaainfo');
        canonicalUrl = isLaukaaOnly
          ? `https://laukaainfo.fi/${kind === 'kohde' ? 'kohdekortti.html' : 'tietokortti.html'}?id=${encodeURIComponent(card.id)}`
          : `https://gotolocal.net/${kind}/${encodeURIComponent(canonicalSlug)}`;
        titleStr = `${card.title || 'Kortti'} | GoToLocal.net`;
        descStr = card.description || 'Paikalliset paikat, tietokortit ja kohteet Keski-Suomessa.';
        ogImage = card.image_url || '';
      } else if (routeMatch) {
        const rt = await fetchRouteMeta(routeMatch[1]);
        if (!rt) return assetRes;
        const baseSlug = toSlug(rt.title || '');
        const canonicalSlug = baseSlug ? `${baseSlug}--${rt.id}` : rt.id;
        canonicalUrl = `https://gotolocal.net/reitti/${encodeURIComponent(canonicalSlug)}`;
        titleStr = `${rt.title || 'Reitti'} | GoToLocal.net`;
        descStr = rt.description || 'Paikallinen reitti ja kohteet GoToLocal.net-palvelussa.';
        ogImage = rt.cover_image || '';
      } else if (companyMatch) {
        const comp = await fetchCompanyMeta(companyMatch[1]);
        if (!comp) return assetRes;
        const name = comp.nimi || comp.name || 'Yritys';
        const baseSlug = toSlug(name);
        const canonicalSlug = baseSlug ? `${baseSlug}--${comp.id}` : comp.id;
        canonicalUrl = `https://gotolocal.net/yritys/${encodeURIComponent(canonicalSlug)}`;
        titleStr = `${name} | GoToLocal.net`;
        descStr = comp.esittely || comp.description || comp.mainoslause || `${name} – paikalliset palvelut.`;
      }

      const title = escapeHtml(titleStr);
      const desc = escapeHtml(String(descStr).slice(0, 160));
      const ogImg = ogImage ? `<meta property="og:image" content="${escapeHtml(ogImage)}" />` : '';

      let html = await assetRes.text();
      html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
      const headInject = [
        `<meta name="description" content="${desc}" />`,
        `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
        `<meta property="og:title" content="${title}" />`,
        `<meta property="og:description" content="${desc}" />`,
        `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
        ogImg,
      ]
        .filter(Boolean)
        .join('\n    ');

      html = html.replace('</head>', `    ${headInject}\n  </head>`);
      return new Response(html, {
        status: assetRes.status,
        headers: assetRes.headers,
      });
    }

    return new Response('GoToLocal assets binding is not configured.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  },
};
