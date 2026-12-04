import { useMemo, useState } from 'react';
import { Plus, Search, ShieldCheck, X } from 'lucide-react';
import type { Allergen, AllergenFamilyKey, AllergyProfile } from '../../shared/types.ts';

interface AllergyFilterStepProps {
  allergens: Allergen[];
  value: AllergyProfile;
  onChange: (next: AllergyProfile) => void;
  title?: string;
  subtitle?: string;
}

const FAMILY_OPTIONS: Array<{
  key: AllergenFamilyKey;
  label: string;
  detail: string;
}> = [
  {
    key: 'agrumes',
    label: 'Agrumes',
    detail: 'Bergamote, citron, limonène, citral, néroli',
  },
  {
    key: 'musc',
    label: 'Musc',
    detail: 'Muscs blancs, galaxolide, ambrettolide',
  },
  {
    key: 'noix',
    label: 'Noix & amande',
    detail: 'Huile d’amande douce, noisette, fruits à coque',
  },
  {
    key: 'alcool',
    label: 'Alcool',
    detail: 'Alcohol Denat., éthanol (privilégie huiles et eaux)',
  },
];

export function AllergyFilterStep({
  allergens,
  value,
  onChange,
  title = 'Tes sensibilités et allergènes à éviter',
  subtitle = 'Notre filtre vérifie strictement chaque formule avant toute recommandation.',
}: AllergyFilterStepProps) {
  const [search, setSearch] = useState('');
  const [customInput, setCustomInput] = useState('');

  const filteredAllergens = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allergens;
    return allergens.filter(
      (a) =>
        a.nom.toLowerCase().includes(q) ||
        a.famille.toLowerCase().includes(q) ||
        a.synonymes.some((s) => s.toLowerCase().includes(q))
    );
  }, [allergens, search]);

  const toggleAllergen = (id: number) => {
    if (!value.consentGiven) return;
    const exists = value.selectedAllergenIds.includes(id);
    onChange({
      ...value,
      selectedAllergenIds: exists
        ? value.selectedAllergenIds.filter((item) => item !== id)
        : [...value.selectedAllergenIds, id],
    });
  };

  const toggleFamily = (family: AllergenFamilyKey) => {
    if (!value.consentGiven) return;
    const exists = value.selectedFamilies.includes(family);
    onChange({
      ...value,
      selectedFamilies: exists
        ? value.selectedFamilies.filter((f) => f !== family)
        : [...value.selectedFamilies, family],
    });
  };

  const addCustomIngredient = () => {
    if (!value.consentGiven) return;
    const cleaned = customInput.trim();
    if (cleaned.length < 2) return;
    if (!value.customIngredients.some((i) => i.toLowerCase() === cleaned.toLowerCase())) {
      onChange({
        ...value,
        customIngredients: [...value.customIngredients, cleaned],
      });
    }
    setCustomInput('');
  };

  const removeCustomIngredient = (ing: string) => {
    onChange({
      ...value,
      customIngredients: value.customIngredients.filter((item) => item !== ing),
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-3xl font-semibold text-[#1E181B] mb-2">
          {title}
        </h2>
        <p className="text-sm sm:text-base text-[#5F5459]">{subtitle}</p>
      </div>

      {/* Consentement explicite avant saisie des allergies */}
      <div className="rounded-xl border border-[#B08A42]/45 bg-[#F6EFE2] p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#4A1942] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-3 flex-1">
            <p className="text-sm font-medium text-[#1E181B]">
              Tes données de santé restent privées et peuvent être supprimées à tout moment.
            </p>
            <label className="flex items-start gap-3 cursor-pointer select-none min-h-[44px] py-1">
              <input
                type="checkbox"
                checked={value.consentGiven}
                onChange={(e) =>
                  onChange({
                    ...value,
                    consentGiven: e.target.checked,
                  })
                }
                className="mt-1 w-5 h-5 accent-[#4A1942] rounded cursor-pointer shrink-0"
              />
              <span className="text-sm text-[#332B2F]">
                J’accepte que SILLAGE mémorise mes sensibilités pour écarter automatiquement les parfums à risque.
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* Zone de saisie verrouillée tant que le consentement n'est pas donné */}
      <div
        className={`space-y-6 transition-opacity ${
          value.consentGiven ? 'opacity-100' : 'opacity-50 pointer-events-none select-none'
        }`}
        aria-disabled={!value.consentGiven}
      >
        {/* Option "Je ne sais pas" -> mode très prudent */}
        <label className="flex items-start gap-3 p-4 rounded-xl border border-[#E6DDD0] bg-[#FFFDF9] cursor-pointer hover:border-[#B08A42] transition-colors">
          <input
            type="checkbox"
            checked={value.unknownAllergies}
            disabled={!value.consentGiven}
            onChange={(e) =>
              onChange({
                ...value,
                unknownAllergies: e.target.checked,
              })
            }
            className="mt-1 w-5 h-5 accent-[#4A1942] rounded cursor-pointer shrink-0"
          />
          <div>
            <span className="block text-sm font-semibold text-[#1E181B]">
              Je ne sais pas exactement à quoi je réagis (mode très prudent)
            </span>
            <span className="block text-xs text-[#5F5459] mt-0.5">
              Écarte systématiquement tous les parfums dont la liste d’ingrédients INCI est incomplète.
            </span>
          </div>
        </label>

        {/* Familles générales */}
        <div>
          <h3 className="text-sm font-semibold text-[#1E181B] mb-3">
            Familles ou bases à éviter
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {FAMILY_OPTIONS.map((fam) => {
              const active = value.selectedFamilies.includes(fam.key);
              return (
                <button
                  key={fam.key}
                  type="button"
                  disabled={!value.consentGiven}
                  onClick={() => toggleFamily(fam.key)}
                  aria-pressed={active}
                  className={`text-left p-3.5 rounded-xl border transition-colors min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A1942] ${
                    active
                      ? 'border-[#4A1942] bg-[#4A1942]/[0.06]'
                      : 'border-[#E6DDD0] bg-[#FFFDF9] hover:border-[#B08A42]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#1E181B]">
                      {fam.label}
                    </span>
                    <span className="text-xs font-medium text-[#4A1942]">
                      {active ? 'Exclu' : 'Autorisé'}
                    </span>
                  </div>
                  <p className="text-xs text-[#5F5459] mt-1">{fam.detail}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Ingrédient libre */}
        <div>
          <label
            htmlFor="custom-ingredient-input"
            className="block text-sm font-semibold text-[#1E181B] mb-2"
          >
            Ajouter un ingrédient libre à exclure
          </label>
          <div className="flex gap-2">
            <input
              id="custom-ingredient-input"
              type="text"
              value={customInput}
              disabled={!value.consentGiven}
              onChange={(e) => setCustomInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomIngredient();
                }
              }}
              placeholder="Ex. patchouli, vanilline, jasmin, benjoin..."
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg border border-[#D8CBB8] bg-white text-sm text-[#1E181B] placeholder:text-[#8C7E84] focus:outline-none focus:border-[#4A1942]"
            />
            <button
              type="button"
              disabled={!value.consentGiven || customInput.trim().length < 2}
              onClick={addCustomIngredient}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#4A1942] text-white text-sm font-medium hover:bg-[#3B1234] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Ajouter</span>
            </button>
          </div>
          {value.customIngredients.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {value.customIngredients.map((ing) => (
                <button
                  key={ing}
                  type="button"
                  onClick={() => removeCustomIngredient(ing)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#4A1942]/30 bg-[#4A1942]/5 text-xs font-medium text-[#4A1942] hover:bg-[#4A1942]/10 whitespace-nowrap"
                >
                  <span>{ing}</span>
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Liste des 26 allergènes officiels UE */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-[#1E181B]">
              Les 26 allergènes officiels déclarables en Europe (
              <span className="tabular-nums">{value.selectedAllergenIds.length}</span> sélectionnés)
            </h3>
            <div className="relative w-full sm:w-64">
              <Search
                className="w-4 h-4 text-[#7D6E75] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                disabled={!value.consentGiven}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrer (ex. linalol, oakmoss...)"
                aria-label="Rechercher un allergène européen"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#D8CBB8] bg-white text-xs text-[#1E181B] focus:outline-none focus:border-[#4A1942]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
            {filteredAllergens.map((allergen) => {
              const checked = value.selectedAllergenIds.includes(allergen.id);
              return (
                <label
                  key={allergen.id}
                  className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                    checked
                      ? 'border-[#4A1942] bg-[#4A1942]/[0.06]'
                      : 'border-[#E6DDD0] bg-[#FFFDF9] hover:border-[#B08A42]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!value.consentGiven}
                    onChange={() => toggleAllergen(allergen.id)}
                    className="mt-0.5 w-4 h-4 accent-[#4A1942] rounded shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-[#1E181B]">
                      {allergen.nom}
                    </span>
                    <span className="block text-[11px] text-[#5F5459] truncate">
                      {allergen.synonymes[0]} · {allergen.famille}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
