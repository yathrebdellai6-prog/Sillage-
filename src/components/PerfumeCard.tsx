import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';
import type { PerfumeRecommendationItem } from '../../shared/types.ts';

interface PerfumeCardProps {
  item: PerfumeRecommendationItem;
  rank?: number;
  onLogJournal?: (perfumeId: number) => void;
  showPrice?: boolean;
}

export function PerfumeCard({
  item,
  rank,
  onLogJournal,
  showPrice = false,
}: PerfumeCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const { perfume } = item;
  const isSafe = item.safetyStatus === 'SAFE_VERIFIED';

  const intensityLabel =
    perfume.intensite <= 2
      ? 'Discret'
      : perfume.intensite === 3
        ? 'Présent'
        : 'Signature forte';

  return (
    <article className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-xl p-5 sm:p-6 shadow-[0_2px_14px_rgba(30,24,27,0.04)] transition-transform duration-200 hover:-translate-y-0.5">
      {/* Ligne de métadonnées sobres sans pastilles */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F5459] mb-2">
        <div className="flex flex-wrap items-center gap-2">
          {typeof rank === 'number' && (
            <span className="font-semibold text-[#4A1942] tabular-nums">
              0{rank}.
            </span>
          )}
          <span className="font-medium text-[#1E181B]">{perfume.marque}</span>
          <span aria-hidden="true">·</span>
          <span className="capitalize">{perfume.famille_olfactive}</span>
          <span aria-hidden="true">·</span>
          <span>
            {intensityLabel} ({perfume.intensite}/5)
          </span>
          {showPrice && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#1E181B] tabular-nums">
                {perfume.prix_eur} €
              </span>
            </>
          )}
        </div>

        <div className="text-sm font-semibold text-[#4A1942] tabular-nums whitespace-nowrap">
          {item.score} % d’affinité
        </div>
      </div>

      {/* Titre et description */}
      <h3 className="font-serif text-2xl font-semibold text-[#1E181B] tracking-tight mb-2">
        {perfume.nom}
      </h3>
      <p className="text-sm sm:text-[15px] text-[#332B2F] leading-relaxed mb-4">
        {item.explication}
      </p>

      {/* Statut allergènes explicite (jamais par la couleur seule) */}
      <div className="mb-4">
        {isSafe ? (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#EAF3EC] border border-[#B9D9C0] text-[#1D5B2B] text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Aucun de tes allergènes détecté</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#FDF3E3] border border-[#E7C286] text-[#8A4D09] text-xs font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Composition incomplète — prudence recommandée</span>
          </div>
        )}
      </div>

      {/* Pyramide olfactive sobre */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 py-3.5 border-y border-[#ECE3D6] text-xs mb-4">
        <div>
          <span className="block text-[#6D6066] mb-0.5">Notes de tête</span>
          <span className="font-medium text-[#1E181B]">
            {perfume.notes_tete.join(' · ')}
          </span>
        </div>
        <div>
          <span className="block text-[#6D6066] mb-0.5">Notes de cœur</span>
          <span className="font-medium text-[#1E181B]">
            {perfume.notes_coeur.join(' · ')}
          </span>
        </div>
        <div>
          <span className="block text-[#6D6066] mb-0.5">Notes de fond</span>
          <span className="font-medium text-[#1E181B]">
            {perfume.notes_fond.join(' · ')}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setDetailsOpen((prev) => !prev)}
          aria-expanded={detailsOpen}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D8CBB8] bg-white text-sm font-medium text-[#4A1942] hover:bg-[#F5EFE6] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A1942] whitespace-nowrap shrink-0 min-h-[44px]"
        >
          <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Pourquoi ce parfum ?</span>
          {detailsOpen ? (
            <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        {onLogJournal && (
          <button
            type="button"
            onClick={() => onLogJournal(perfume.id)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-[#5F5459] hover:text-[#4A1942] hover:bg-[#F3EDE3] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A1942] whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Noter dans mon journal</span>
          </button>
        )}
      </div>

      {/* Détail des ingrédients vérifiés */}
      {detailsOpen && (
        <div className="mt-4 pt-4 border-t border-[#ECE3D6] text-sm text-[#332B2F] space-y-3">
          <p className="text-[#5F5459]">{perfume.description_courte}</p>
          <div>
            <p className="font-medium text-[#1E181B] mb-1.5">
              Vérification des ingrédients ({perfume.ingredients.length} composants analysés) :
            </p>
            <p className="text-xs leading-relaxed text-[#4F454A]">
              {perfume.ingredients.join(' · ')}
            </p>
          </div>
          <p className="text-xs text-[#5F5459]">
            {isSafe
              ? 'Liste INCI déclarée complète. Vérification déterministe effectuée sur les 26 allergènes européens, leurs synonymes et tes sensibilités.'
              : 'Ce créateur ne fournit pas la liste INCI intégrale. Par sécurité, ce parfum n’est jamais qualifié de sûr.'}
          </p>
        </div>
      )}
    </article>
  );
}
