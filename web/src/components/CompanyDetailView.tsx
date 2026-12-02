import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Store,
  Tag,
} from 'lucide-react';
import {
  CompanyDetailData,
  CompanyLoadResult,
  loadCompanyDetail,
} from '../services/placeEngine';
import logoUrl from '../assets/gotolocal-logo.png';

interface CompanyDetailViewProps {
  slugOrId: string;
  onNavigateHome: () => void;
  onNavigatePlace: (placeSlug: string, themeTagId?: string | null) => void;
}

export const CompanyDetailView: React.FC<CompanyDetailViewProps> = ({
  slugOrId,
  onNavigateHome,
  onNavigatePlace,
}) => {
  const [result, setResult] = useState<CompanyLoadResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadCompanyDetail(slugOrId)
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
    document.title = `${d.name} | GoToLocal`;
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
        <div className="text-sm font-semibold text-slate-500">Ladataan yrityskorttia...</div>
      </div>
    );
  }

  if (!result || result.kind === 'not_found') {
    return (
      <div className="min-h-screen bg-[#f6f7f5] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="text-xl font-extrabold text-slate-900">Yritystä ei löytynyt</div>
        <p className="text-sm text-slate-600 max-w-md">
          Hakemaasi yrityskorttia ei löytynyt tai se ei ole julkinen.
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

  const data: CompanyDetailData = result.data;
  const placeTarget = data.alueSlug || data.kuntaSlug;

  return (
    <div className="min-h-screen bg-[#f6f7f5] text-slate-900">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={
                placeTarget ? () => onNavigatePlace(placeTarget) : onNavigateHome
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {placeTarget ? placeTarget : 'Etusivu'}
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              className="flex items-center gap-2 shrink-0"
            >
              <img src={logoUrl} alt="GoToLocal" className="h-7 w-auto" />
            </button>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-teal-100 text-teal-800 shrink-0">
            Yrityskortti
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <article className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {data.logo ? (
                <img
                  src={data.logo}
                  alt={data.name}
                  className="w-16 h-16 rounded-2xl object-contain border border-slate-200 bg-white p-1 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0">
                  <Store className="w-7 h-7 text-teal-700" />
                </div>
              )}
              <div className="min-w-0">
                {data.category && (
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold mb-1">
                    {data.category}
                  </span>
                )}
                <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 leading-tight">
                  {data.name}
                </h1>
                {data.address && (
                  <div className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                    <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    <span>{data.address}</span>
                  </div>
                )}
              </div>
            </div>

            {data.serviceMode && (
              <div className="px-3 py-2 rounded-2xl bg-teal-50 border border-teal-100 text-xs text-teal-900 font-semibold">
                Palvelutapa: {data.serviceMode}
                {data.serviceRadius ? ` (${data.serviceRadius} km)` : ''}
              </div>
            )}
          </div>

          {data.description && (
            <p className="text-sm md:text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {data.description}
            </p>
          )}

          {/* Yhteystiedot */}
          <div className="flex flex-wrap gap-2.5">
            {data.phone && (
              <a
                href={`tel:${data.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800"
              >
                <Phone className="w-3.5 h-3.5" />
                {data.phone}
              </a>
            )}
            {data.email && (
              <a
                href={`mailto:${data.email}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs font-bold hover:border-teal-500"
              >
                <Mail className="w-3.5 h-3.5 text-teal-700" />
                {data.email}
              </a>
            )}
            {data.website && (
              <a
                href={data.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs font-bold hover:border-teal-500"
              >
                <Globe className="w-3.5 h-3.5 text-teal-700" />
                Verkkosivu
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {data.lat && data.lon && (
              <a
                href={`https://www.google.com/maps?q=${data.lat},${data.lon}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs font-bold hover:border-teal-500"
              >
                <Navigation className="w-3.5 h-3.5 text-teal-700" />
                Näytä kartalla
              </a>
            )}
          </div>

          {/* Tunnistepilvi */}
          {data.tags.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Tunnisteet
              </div>
              <div className="flex flex-wrap gap-1.5">
                {data.tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700"
                  >
                    <Tag className="w-3 h-3 text-teal-700" />
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Kuvagalleria */}
          {data.images.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Kuvat
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {data.images.map((img, idx) => (
                  <a
                    key={idx}
                    href={img}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100"
                  >
                    <img
                      src={img}
                      alt={data.name}
                      className="w-full h-full object-cover hover:scale-105 transition-transform"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}
        </article>
      </main>
    </div>
  );
};

