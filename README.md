# GoToLocal (`gotolocal.net`)

GoToLocal-paikkasovellus Cloudflare Workers + Static Assets -alustalle.

## Rakenne

- `wrangler.jsonc` – Cloudflare Worker ja Static Assets (`./public`, SPA-reititys `/place/:slug`-osoitteille)
- `src/index.js` – Cloudflare Worker -aloituspiste
- `web/` – React + Vite + TypeScript -lähdekoodi (Supabase read-only `placeEngine`)
- `public/` – Buildattu julkinen versio (`npm run build` tuottaa tämän kansion)

## Julkaisu GitHub → Cloudflare Workers Builds

1. Puske tai lataa kaikki tiedostot ja kansiot (`package.json`, `wrangler.jsonc`, `tsconfig.json`, `vite.config.ts`, `src/`, `web/`, `public/`) GitHub-repositorioon `infomediazoo-a11y/gotolocal`.
2. Aseta Cloudflaren Build-asetukset:
   - **Root directory:** `/`
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
   - *(Valinnainen)* Ympäristömuuttujat: `VITE_SUPABASE_URL` ja `VITE_SUPABASE_ANON_KEY` (oletusosoite on jo mukana koodissa).

## Paikallinen kehitys

```bash
npm install
npm run dev          # Vite-kehityspalvelin
npm run build        # Kääntää React-sovelluksen public/-kansioon
npm run dev:worker   # Testaa Cloudflare Workeria paikallisesti
npm run deploy       # Buildaa ja julkaisee Cloudflareen
```
