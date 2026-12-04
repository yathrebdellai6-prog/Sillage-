import { useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { RecommendationResponse } from '../../shared/types.ts';
import { PerfumeCard } from './PerfumeCard.tsx';

interface ResultsViewProps {
  results: RecommendationResponse | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onEditQuiz: () => void;
  onFindTwin: (perfumeId: number) => void;
  onLogJournal: (perfumeId: number) => void;
}

export function ResultsView({
  results,
  isLoading,
  error,
  onRetry,
  onEditQuiz,
  onFindTwin,
  onLogJournal,
}: ResultsViewProps) {
  const [excludedOpen, setExcludedOpen] = useState(false);

  if (isLoading) {
    return (
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-10">
          <div className="w-10 h-10 rounded-full border-2 border-[#4A1942] border-t-transparent animate-spin mx-auto mb-4" />
          <h2 className="font-serif text-2xl font-semibold text-[#1E181B] mb-2">
            Vérification des formules et création de ton profil...
          </h2>
          <p className="text-sm text-[#5F5459] max-w-md mx-auto">
            Chaque ingrédient INCI est d’abord filtré en code selon tes allergies, puis notre conseiller olfactif classe les créations autorisées.
          </p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div
          role="alert"
          className="bg-[#FFFDF9] border border-[#B94A48]/40 rounded-2xl p-8 text-center space-y-4"
        >
          <AlertCircle className="w-8 h-8 text-[#9E2A2B] mx-auto" aria-hidden="true" />
          <h2 className="font-serif text-2xl font-semibold text-[#1E181B]">
            Impossible de finaliser l’analyse olfactive
          </h2>
          <p className="text-sm text-[#5F5459] max-w-lg mx-auto">{error}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#4A1942] text-white text-sm font-medium hover:bg-[#3B1234] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Réessayer</span>
            </button>
            <button
              type="button"
              onClick={onEditQuiz}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#D8CBB8] text-sm font-medium text-[#1E181B] hover:bg-[#F3EDE3] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <span>Modifier mes réponses</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!results) return null;

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      {/* En-tête profil olfactif */}
      <div className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-6 sm:p-8 shadow-[0_4px_20px_rgba(30,24,27,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <p className="text-xs font-semibold text-[#B08A42] tracking-wide mb-1">
              Ton portrait olfactif SILLAGE
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1E181B] [text-wrap:balance]">
              {results.profil.titre}
            </h1>
          </div>
          <button
            type="button"
            onClick={onEditQuiz}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D8CBB8] text-sm font-medium text-[#1E181B] hover:bg-[#F3EDE3] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Ajuster mes goûts & allergies</span>
          </button>
        </div>

        <p className="text-sm sm:text-base text-[#332B2F] leading-relaxed mb-5 max-w-3xl">
          {results.profil.resume}
        </p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5F5459] pt-4 border-t border-[#ECE3D6]">
          <span className="font-semibold text-[#1E181B]">Notes clés :</span>
          <span>{results.profil.notes_cles.join(' · ')}</span>
          <span aria-hidden="true">/</span>
          <span>Atmosphère : {results.profil.atmosphere}</span>
          {results.modePrudentActif && (
            <>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-[#4A1942]">
                Mode très prudent actif (compositions incomplètes exclues)
              </span>
            </>
          )}
        </div>
      </div>

      {/* 5 parfums recommandés */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1E181B]">
            Tes {results.recommandations.length} recommandations vérifiées
          </h2>
          <span className="text-xs text-[#5F5459] tabular-nums">
            {results.ecartes.length} parfums écartés par sécurité
          </span>
        </div>

        {results.recommandations.length === 0 ? (
          <div className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-xl p-8 text-center">
            <p className="text-base text-[#332B2F] mb-4">
              Aucun parfum du catalogue ne correspond à l’ensemble de tes exclusions actuelles.
            </p>
            <button
              type="button"
              onClick={onEditQuiz}
              className="px-5 py-2.5 rounded-lg bg-[#4A1942] text-white text-sm font-medium hover:bg-[#3B1234] transition-colors"
            >
              Revoir mes critères d’exclusion
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5">
            {results.recommandations.map((item, index) => (
              <PerfumeCard
                key={item.perfume.id}
                item={item}
                rank={index + 1}
                onLogJournal={onLogJournal}
              />
            ))}
          </div>
        )}
      </div>

      {/* Section repliable : Parfums écartés pour toi */}
      {results.ecartes.length > 0 && (
        <div className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setExcludedOpen((o) => !o)}
            aria-expanded={excludedOpen}
            className="w-full flex items-center justify-between gap-4 p-5 text-left hover:bg-[#F7F1E8] transition-colors min-h-[56px]"
          >
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-5 h-5 text-[#4A1942] shrink-0" aria-hidden="true" />
              <div>
                <span className="block text-base font-semibold text-[#1E181B]">
                  Parfums écartés pour toi ({results.ecartes.length})
                </span>
                <span className="block text-xs text-[#5F5459]">
                  Transparence totale sur les formules éliminées par notre filtre déterministe
                </span>
              </div>
            </div>
            {excludedOpen ? (
              <ChevronUp className="w-5 h-5 text-[#5F5459] shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[#5F5459] shrink-0" aria-hidden="true" />
            )}
          </button>

          {excludedOpen && (
            <div className="border-t border-[#ECE3D6] divide-y divide-[#ECE3D6]">
              {results.ecartes.map(({ perfume, raisons }) => (
                <div
                  key={perfume.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold text-[#1E181B]">
                        {perfume.nom}
                      </span>
                      <span className="text-[#5F5459]">· {perfume.marque}</span>
                      <span className="text-[#5F5459] capitalize">
                        · {perfume.famille_olfactive}
                      </span>
                    </div>
                    <p className="text-xs text-[#8A2E2B] mt-1">
                      Écarté : {raisons.join(' ; ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onFindTwin(perfume.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8CBB8] bg-white text-xs font-medium text-[#4A1942] hover:bg-[#F3EDE3] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center min-h-[40px]"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Trouver un jumeau plus doux</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Message de sécurité permanent */}
      <div className="rounded-xl border border-[#B08A42]/45 bg-[#F6EFE2] p-4 text-xs sm:text-sm text-[#332B2F]">
        {results.avertissement}
      </div>
    </section>
  );
}
