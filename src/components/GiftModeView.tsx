import { useState } from 'react';
import { Gift, Loader2, RefreshCw } from 'lucide-react';
import type {
  Allergen,
  AllergyProfile,
  GiftResponse,
  OlfactoryFamily,
} from '../../shared/types.ts';
import { AllergyFilterStep } from './AllergyFilterStep.tsx';
import { PerfumeCard } from './PerfumeCard.tsx';

interface GiftModeViewProps {
  allergens: Allergen[];
  onLogJournal: (perfumeId: number) => void;
}

const FAMILIES: Array<{ id: OlfactoryFamily; label: string }> = [
  { id: 'floral', label: 'Floral' },
  { id: 'boisé', label: 'Boisé' },
  { id: 'oriental', label: 'Oriental' },
  { id: 'frais', label: 'Frais' },
  { id: 'gourmand', label: 'Gourmand' },
];

export function GiftModeView({ allergens, onLogJournal }: GiftModeViewProps) {
  const [personnalite, setPersonnalite] = useState(
    'Chaleureuse, discrète, aime les matières naturelles'
  );
  const [occasion, setOccasion] = useState('Anniversaire');
  const [budgetMax, setBudgetMax] = useState(140);
  const [famillesAimees, setFamillesAimees] = useState<OlfactoryFamily[]>([
    'boisé',
    'floral',
  ]);
  const [recipientAllergies, setRecipientAllergies] = useState<AllergyProfile>({
    consentGiven: true,
    selectedAllergenIds: [],
    selectedFamilies: [],
    customIngredients: [],
    unknownAllergies: true, // Prudent par défaut pour un cadeau !
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GiftResponse | null>(null);

  const toggleFamily = (fam: OlfactoryFamily) => {
    setFamillesAimees((prev) =>
      prev.includes(fam) ? prev.filter((f) => f !== fam) : [...prev, fam]
    );
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/gift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          personnalite,
          famillesAimees: famillesAimees.length > 0 ? famillesAimees : ['floral'],
          occasion,
          budgetMax,
          allergyProfile: recipientAllergies,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur lors de la recherche cadeau.');
      setResult(data as GiftResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inattendue.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#E6DDD0] bg-[#EFE8DC] min-h-[260px]">
          <img
            src="/src/assets/images/gift_coffret_luxury_1796386490299.jpg"
            alt="Coffret cadeau de parfumerie crème et prune avec flacons échantillons"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-6 sm:p-8 space-y-5"
        >
          <div>
            <p className="text-xs font-semibold text-[#B08A42] mb-1">
              Mode Cadeau sécurisé
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1E181B] mb-2">
              Offrir un parfum sans prendre de risque
            </h1>
            <p className="text-sm text-[#5F5459]">
              Par défaut, le mode prudent écarte les formules aux ingrédients incomplets lorsqu’on ignore les allergies exactes de la personne.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="gift-occasion"
                className="block text-xs font-semibold text-[#1E181B] mb-1.5"
              >
                Occasion
              </label>
              <input
                id="gift-occasion"
                type="text"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D8CBB8] bg-white text-sm text-[#1E181B]"
              />
            </div>

            <div>
              <label
                htmlFor="gift-budget"
                className="block text-xs font-semibold text-[#1E181B] mb-1.5"
              >
                Budget maximal :{' '}
                <span className="text-[#4A1942] tabular-nums">{budgetMax} €</span>
              </label>
              <input
                id="gift-budget"
                type="range"
                min={70}
                max={200}
                step={5}
                value={budgetMax}
                onChange={(e) => setBudgetMax(Number(e.target.value))}
                className="w-full accent-[#4A1942] mt-2"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="gift-personality"
              className="block text-xs font-semibold text-[#1E181B] mb-1.5"
            >
              Personnalité et style de la personne
            </label>
            <input
              id="gift-personality"
              type="text"
              value={personnalite}
              onChange={(e) => setPersonnalite(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D8CBB8] bg-white text-sm text-[#1E181B]"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#1E181B] mb-2">
              Goûts pressentis
            </span>
            <div className="flex flex-wrap gap-2">
              {FAMILIES.map((f) => {
                const active = famillesAimees.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => toggleFamily(f.id)}
                    aria-pressed={active}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors min-h-[40px] ${
                      active
                        ? 'border-[#4A1942] bg-[#4A1942] text-white'
                        : 'border-[#D8CBB8] bg-white text-[#1E181B] hover:bg-[#F3EDE3]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !recipientAllergies.consentGiven}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#4A1942] text-white text-sm font-medium hover:bg-[#3B1234] disabled:opacity-40 transition-colors min-h-[44px]"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Sélection prudente...</span>
              </>
            ) : (
              <>
                <Gift className="w-4 h-4" aria-hidden="true" />
                <span>Trouver un cadeau sûr</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Allergies connues du destinataire */}
      <div className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-6 sm:p-8">
        <AllergyFilterStep
          allergens={allergens}
          value={recipientAllergies}
          onChange={setRecipientAllergies}
          title="Allergies ou sensibilités connues du destinataire"
          subtitle="Laisse le mode très prudent activé si tu n’es pas certain(e) de ses tolérances."
        />
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl border border-[#B94A48]/40 bg-[#FDF2F2] flex flex-wrap items-center justify-between gap-3 text-sm text-[#842029]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => handleSubmit()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#B94A48]/40 text-xs font-medium"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Réessayer</span>
          </button>
        </div>
      )}

      {result && (
        <div className="space-y-5">
          <div className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-xl p-6">
            <h2 className="font-serif text-2xl font-semibold text-[#1E181B] mb-2">
              Sélection cadeau vérifiée (≤ {budgetMax} €)
            </h2>
            <p className="text-sm text-[#332B2F]">{result.conseilCadeau}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {result.recommandations.map((item, idx) => (
              <PerfumeCard
                key={item.perfume.id}
                item={item}
                rank={idx + 1}
                showPrice
                onLogJournal={onLogJournal}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
