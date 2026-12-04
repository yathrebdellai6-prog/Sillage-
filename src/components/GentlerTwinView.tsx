import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, Sparkles } from 'lucide-react';
import type {
  AllergyProfile,
  GentlerTwinResponse,
  Perfume,
} from '../../shared/types.ts';
import { PerfumeCard } from './PerfumeCard.tsx';

interface GentlerTwinViewProps {
  perfumes: Perfume[];
  allergyProfile: AllergyProfile;
  initialPerfumeId?: number | null;
  onLogJournal: (perfumeId: number) => void;
}

export function GentlerTwinView({
  perfumes,
  allergyProfile,
  initialPerfumeId,
  onLogJournal,
}: GentlerTwinViewProps) {
  const [selectedId, setSelectedId] = useState<number>(
    initialPerfumeId ?? perfumes[2]?.id ?? 1
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GentlerTwinResponse | null>(null);

  useEffect(() => {
    if (initialPerfumeId) {
      setSelectedId(initialPerfumeId);
    }
  }, [initialPerfumeId]);

  const searchTwins = async (targetId: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/gentler-twin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ perfumeId: targetId, allergyProfile }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur lors de la recherche.');
      setResult(data as GentlerTwinResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inattendue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedId) {
      searchTwins(selectedId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, allergyProfile]);

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-6 sm:p-8">
        <p className="text-xs font-semibold text-[#B08A42] mb-1">
          Jumeau plus doux
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1E181B] mb-2">
          Retrouve un parfum aimé sans ses allergènes
        </h1>
        <p className="text-sm text-[#5F5459] mb-6 max-w-2xl">
          Sélectionne un parfum que tu apprécies (ou qui a été écarté par notre filtre) pour découvrir l’alternative la plus proche qui respecte ton profil de tolérance.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="twin-perfume-select"
              className="block text-xs font-semibold text-[#1E181B] mb-1.5"
            >
              Parfum de référence
            </label>
            <select
              id="twin-perfume-select"
              value={selectedId}
              onChange={(e) => setSelectedId(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D8CBB8] bg-white text-sm text-[#1E181B] focus:outline-none focus:border-[#4A1942] min-h-[44px]"
            >
              {perfumes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom} — {p.marque} ({p.famille_olfactive})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => searchTwins(selectedId)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#4A1942] text-white text-sm font-medium hover:bg-[#3B1234] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Comparer les alternatives</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl border border-[#B94A48]/40 bg-[#FDF2F2] text-sm text-[#842029]"
        >
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-6">
          <div className="p-5 rounded-xl bg-[#F6EFE2] border border-[#B08A42]/40">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <h2 className="font-serif text-xl font-semibold text-[#1E181B]">
                Analyse de {result.original.nom} ({result.original.marque})
              </h2>
              <span className="text-xs text-[#5F5459] capitalize">
                Famille {result.original.famille_olfactive}
              </span>
            </div>

            {result.allergenesDetectesDansOriginal.length > 0 ? (
              <p className="text-sm text-[#8A4D09] flex items-start gap-2 mt-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Éléments incompatibles détectés :{' '}
                  {result.allergenesDetectesDansOriginal.join(' ; ')}.
                </span>
              </p>
            ) : (
              <p className="text-sm text-[#1D5B2B] mt-2">
                Aucun de tes allergènes déclarés n’a été détecté dans ce parfum. Voici tout de même des alternatives proches si tu souhaites explorer d’autres formules douces.
              </p>
            )}
          </div>

          <div className="space-y-4">
            <h3 className="font-serif text-2xl font-semibold text-[#1E181B]">
              Alternatives plus douces sans tes allergènes ({result.jumeaux.length})
            </h3>
            {result.jumeaux.length === 0 ? (
              <p className="text-sm text-[#5F5459]">
                Aucune alternative compatible n’a été trouvée avec tes critères d’éviction actuels.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-5">
                {result.jumeaux.map((twin, index) => (
                  <PerfumeCard
                    key={twin.perfume.id}
                    rank={index + 1}
                    onLogJournal={onLogJournal}
                    item={{
                      perfume: twin.perfume,
                      score: twin.similarite,
                      explication: twin.explication,
                      safetyStatus: twin.safetyStatus,
                      badgeText: twin.badgeText,
                      verifiedIngredientsCount: twin.perfume.ingredients.length,
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
