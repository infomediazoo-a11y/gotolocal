import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  ExternalLink,
  MapPin,
  Route as RouteIcon,
} from 'lucide-react';
import {
  loadRouteDetail,
  RouteDetailData,
  RouteLoadResult,
} from '../services/placeEngine';
import logoUrl from '../assets/gotolocal-logo.png';

interface RouteDetailViewProps {
  slugOrId: string;
  onNavigateHome: () => void;
  onNavigatePlace: (placeSlug: string, themeTagId?: string | null) => void;
}

export const RouteDetailView: React.FC<RouteDetailViewProps> = ({
  slugOrId,
  onNavigateHome,
  onNavigatePlace,
}) => {
  const [result, setResult] = useState<RouteLoadResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadRouteDetail(slugOrId)
      .then((res) => {
        if (!cancelled) {
          setResult(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResult({ kind: 'not_found' });
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [slugOrId]);

  useEffect(() => {
    if (result?.kind !== 'found') return;
    const d = result.data;
    document.title = `${d.title} | GoToLocal`;
    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.rel = 'canonical';
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.href = d.canonicalUrl;
  }, [result]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f6f7f5] flex items-center justify-center p-6">
        <div className="text-sm font-semibold text-slate-500">Ladataan reittiä...</div>
      </div>
    );
  }

  if (!result || result.kind === 'not_found') {
    return (
      <div className="min-h-screen bg-[#f6f7f5] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="text-xl font-extrabold text-slate-900">Reittiä ei löytynyt</div>
        <p className="text-sm text-slate-600 max-w-md">
          Hakemaasi reittiä ei löytynyt tai se ei ole julkinen.
        </p>
        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800"
        >
          <ArrowLeft className="w-4 h-4" />
          Palaa GoToLocal-etusivulle
        </button>
      </div>
    );
  }

  const data: RouteDetailData = result.data;
  const firstPoint = data.stops[0]
    ? { lat: data.stops[0].lat, lon: data.stops[0].lon }
    : data.pathCoords[0]
    ? { lat: data.pathCoords[0][0], lon: data.pathCoords[0][1] }
    : null;

  return (
    <div className="min-h-screen bg-[#f6f7f5] text-slate-900">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={
                data.placeSlug
                  ? () => onNavigatePlace(data.placeSlug!)
                  : onNavigateHome
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {data.place ? data.place.name : 'Etusivu'}
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              className="flex items-center gap-2 shrink-0"
            >
              <img src={logoUrl} alt="GoToLocal" className="h-7 w-auto" />
            </button>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 shrink-0">
            Reitti
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <article className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
          {data.coverImage && (
            <div className="aspect-[16/9] max-h-[340px] w-full bg-slate-100 overflow-hidden">
              <img
                src={data.coverImage}
                alt={data.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="p-6 md:p-8 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {data.place && (
                <button
                  type="button"
                  onClick={() => data.placeSlug && onNavigatePlace(data.placeSlug)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 font-semibold hover:bg-teal-100"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {data.place.name}
                </button>
              )}
              {data.category && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-semibold">
                  {data.category}
                </span>
              )}
              {data.distanceMeters != null && data.distanceMeters > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
                  {(data.distanceMeters / 1000).toFixed(1)} km
                </span>
              )}
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 leading-tight flex items-center gap-2">
              <RouteIcon className="w-7 h-7 text-teal-700 shrink-0" />
              <span>{data.title}</span>
            </h1>

            {data.description && (
              <p className="text-sm md:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                {data.description}
              </p>
            )}

            <div className="flex flex-wrap gap-2.5">
              {firstPoint && (
                <a
                  href={`https://www.google.com/maps?q=${firstPoint.lat},${firstPoint.lon}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800"
                >
                  <Compass className="w-4 h-4" />
                  Navigoi lähtöpisteeseen
                </a>
              )}
              <a
                href={data.laukaaInfoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs font-bold hover:border-teal-500"
              >
                Avaa Wonderin-karttanäkymä
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* Reitin etapit */}
            {data.stops.length > 0 && (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
                  Reitin kohteet ja etapit ({data.stops.length})
                </h2>
                <div className="space-y-2.5">
                  {data.stops.map((stop, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-teal-700 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="text-sm font-bold text-slate-900">{stop.name}</div>
                          {stop.description && (
                            <p className="text-xs text-slate-600 mt-0.5">{stop.description}</p>
                          )}
                        </div>
                      </div>
                      <a
                        href={`https://www.google.com/maps?q=${stop.lat},${stop.lon}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-teal-700 hover:underline shrink-0"
                      >
                        Kartta
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </article>
      </main>
    </div>
  );
};

