import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Download,
  ExternalLink,
  FileText,
  Landmark,
  MapPin,
  PlayCircle,
  Tag,
} from 'lucide-react';
import {
  CardDetailData,
  CardLoadResult,
  loadCardDetail,
} from '../services/placeEngine';
import logoUrl from '../assets/gotolocal-logo.png';

interface CardDetailViewProps {
  slugOrId: string;
  expectedKind: 'tietokortti' | 'kohde';
  onNavigateHome: () => void;
  onNavigatePlace: (placeSlug: string, themeTagId?: string | null) => void;
}

function renderSimpleMarkdown(text: string): React.ReactNode[] {
  const lines = text.split(/\r?\n/);
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    elements.push(
      <ul key={`${keyPrefix}-ul`} className="list-disc pl-5 space-y-1 text-slate-700">
        {listItems.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`empty-${idx}`);
      return;
    }
    if (line.startsWith('### ')) {
      flushList(`h3-${idx}`);
      elements.push(
        <h3 key={idx} className="text-base font-bold text-slate-900 pt-3">
          {line.slice(4)}
        </h3>,
      );
      return;
    }
    if (line.startsWith('## ')) {
      flushList(`h2-${idx}`);
      elements.push(
        <h2 key={idx} className="text-lg font-extrabold text-slate-900 pt-4">
          {line.slice(3)}
        </h2>,
      );
      return;
    }
    if (line.startsWith('# ')) {
      flushList(`h1-${idx}`);
      elements.push(
        <h2 key={idx} className="text-xl font-extrabold text-slate-900 pt-4">
          {line.slice(2)}
        </h2>,
      );
      return;
    }
    if (line.startsWith('> ')) {
      flushList(`bq-${idx}`);
      elements.push(
        <blockquote
          key={idx}
          className="border-l-4 border-teal-500 pl-4 py-1 italic text-slate-600 bg-teal-50/50 rounded-r-lg"
        >
          {line.slice(2)}
        </blockquote>,
      );
      return;
    }
    if (line.startsWith('* ') || line.startsWith('- ')) {
      listItems.push(line.slice(2));
      return;
    }

    flushList(`p-${idx}`);
    elements.push(
      <p key={idx} className="text-slate-700 leading-relaxed">
        {line}
      </p>,
    );
  });

  flushList('end');
  return elements;
}

export const CardDetailView: React.FC<CardDetailViewProps> = ({
  slugOrId,
  expectedKind,
  onNavigateHome,
  onNavigatePlace,
}) => {
  const [result, setResult] = useState<CardLoadResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadCardDetail(slugOrId)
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
        <div className="text-sm font-semibold text-slate-500">Ladataan korttia...</div>
      </div>
    );
  }

  if (!result || result.kind === 'not_found') {
    return (
      <div className="min-h-screen bg-[#f6f7f5] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="text-xl font-extrabold text-slate-900">Korttia ei löytynyt</div>
        <p className="text-sm text-slate-600 max-w-md">
          Hakemaasi {expectedKind === 'kohde' ? 'kohdekorttia' : 'tietokorttia'} ei löytynyt tai se
          ei ole julkinen.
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

  const data: CardDetailData = result.data;
  const isTarget = data.cardKind === 'kohde';
  const displayDate = data.publishedAt || data.createdAt;

  return (
    <div className="min-h-screen bg-[#f6f7f5] text-slate-900">
      {/* Yläpalkki */}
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
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider shrink-0 ${
              isTarget
                ? 'bg-amber-100 text-amber-800'
                : 'bg-teal-100 text-teal-800'
            }`}
          >
            {isTarget ? 'Kohdekortti' : 'Tietokortti'}
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Hero-kortti */}
        <article className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
          {data.imageUrl && (
            <div className="aspect-[16/9] max-h-[380px] w-full bg-slate-100 overflow-hidden">
              <img
                src={data.imageUrl}
                alt={data.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="p-6 md:p-8 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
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
              {displayDate && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(displayDate).toLocaleDateString('fi-FI')}
                </span>
              )}
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 leading-tight">
              {data.title}
            </h1>

            {data.summary && (
              <p className="text-base text-slate-600 font-medium leading-relaxed border-l-4 border-teal-600 pl-4">
                {data.summary}
              </p>
            )}

            {data.themes.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {data.themes.map((t) => (
                  <button
                    key={t.tag_id}
                    type="button"
                    onClick={() => {
                      if (data.placeSlug) {
                        onNavigatePlace(data.placeSlug, t.tag_id);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-teal-50 hover:text-teal-800"
                  >
                    <Tag className="w-3 h-3" />
                    #{t.name}
                  </button>
                ))}
              </div>
            )}

            {/* Leipäteksti */}
            {data.content && (
              <div className="pt-2 space-y-3 text-sm md:text-base">
                {renderSimpleMarkdown(data.content)}
              </div>
            )}

            {/* Galleria (jos useita kuvia) */}
            {data.galleryImages.length > 1 && (
              <div className="pt-4 space-y-2">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
                  Kuvagalleria
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {data.galleryImages.map((img, idx) => (
                    <a
                      key={idx}
                      href={img.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100"
                    >
                      <img
                        src={img.url}
                        alt={img.title || data.title}
                        className="w-full h-full object-cover hover:scale-105 transition-transform"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* YouTube-videot */}
            {data.youtubeIds.length > 0 && (
              <div className="pt-4 space-y-3">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <PlayCircle className="w-4 h-4 text-rose-600" />
                  Videot
                </h2>
                <div className="grid grid-cols-1 gap-4">
                  {data.youtubeIds.map((ytId) => (
                    <div
                      key={ytId}
                      className="aspect-video w-full rounded-2xl overflow-hidden border border-slate-200 bg-black"
                    >
                      <iframe
                        src={`https://www.youtube.com/embed/${encodeURIComponent(ytId)}?rel=0`}
                        title="YouTube-video"
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Liitetiedostot (PDF ym.) */}
            {data.attachments.length > 0 && (
              <div className="pt-4 space-y-2">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-teal-700" />
                  Liitetiedostot ja oppaat
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {data.attachments.map((att, idx) => {
                    const label =
                      att.title || att.filename || att.file_name || `Liite ${idx + 1}`;
                    return (
                      <a
                        key={att.id || idx}
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 p-3 rounded-2xl border border-slate-200 bg-slate-50 hover:border-teal-500 hover:bg-teal-50/50 transition-colors"
                      >
                        <span className="text-xs font-bold text-slate-800 truncate">
                          {label}
                        </span>
                        <Download className="w-4 h-4 text-teal-700 shrink-0" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Lisätietolinkit */}
            {data.links.length > 0 && (
              <div className="pt-4 space-y-2">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Landmark className="w-4 h-4 text-teal-700" />
                  Lisätietolähteet
                </h2>
                <div className="space-y-2">
                  {data.links.map((url, idx) => (
                    <a
                      key={idx}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 p-3 rounded-2xl border border-slate-200 bg-white hover:border-teal-500 text-xs font-semibold text-teal-800"
                    >
                      <span className="truncate">{url}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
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

