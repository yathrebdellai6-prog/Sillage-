import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CloudRain,
  Cookie,
  Flame,
  Flower2,
  Loader2,
  Sparkles,
  Sun,
  Trees,
  Waves,
  Wheat,
} from 'lucide-react';
import type {
  Allergen,
  AllergyProfile,
  IntensityPreference,
  OccasionType,
  OlfactoryFamily,
  QuestionnaireAnswers,
} from '../../shared/types.ts';
import { AllergyFilterStep } from './AllergyFilterStep.tsx';

interface QuestionnaireViewProps {
  allergens: Allergen[];
  answers: QuestionnaireAnswers;
  allergyProfile: AllergyProfile;
  onChangeAnswers: (next: QuestionnaireAnswers) => void;
  onChangeAllergy: (next: AllergyProfile) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  error: string | null;
}

const MEMORY_CHOICES = [
  {
    id: 'pluie sur la terre',
    label: 'Pluie sur la terre',
    sub: 'Pétrichor, mousse fraîche, pierre tiède',
    Icon: CloudRain,
  },
  {
    id: 'pain chaud',
    label: 'Pain chaud',
    sub: 'Croûte dorée, avoine, beurre doux',
    Icon: Wheat,
  },
  {
    id: 'vanille',
    label: 'Vanille',
    sub: 'Gousse noire, baume tendre, douceur',
    Icon: Cookie,
  },
  {
    id: 'bois',
    label: 'Bois',
    sub: 'Cèdre sec, santal lacté, bibliothèque',
    Icon: Trees,
  },
  {
    id: 'agrumes',
    label: 'Agrumes',
    sub: 'Zeste de bergamote, matin lumineux',
    Icon: Sun,
  },
  {
    id: 'fleurs',
    label: 'Fleurs',
    sub: 'Pivoine blanche, rose de rosée, iris',
    Icon: Flower2,
  },
  {
    id: 'mer',
    label: 'Mer',
    sub: 'Embruns salés, vent côtier, bois flotté',
    Icon: Waves,
  },
  {
    id: 'épices',
    label: 'Épices',
    sub: 'Cardamome, cannelle douce, résine',
    Icon: Flame,
  },
];

const FAMILY_CHOICES: Array<{ id: OlfactoryFamily; label: string; desc: string }> = [
  { id: 'floral', label: 'Floral', desc: 'Iris poudré, pivoine, rose délicate, fleurs blanches' },
  { id: 'boisé', label: 'Boisé', desc: 'Santal crémeux, cèdre de l’Atlas, vétiver, mousse' },
  { id: 'oriental', label: 'Oriental', desc: 'Ambre doux, benjoin, encens léger, cuir feutré' },
  { id: 'frais', label: 'Frais', desc: 'Feuille verte, thé blanc, embruns, agrumes lumineux' },
  { id: 'gourmand', label: 'Gourmand', desc: 'Vanille pure, lait d’avoine, figue mûre, cacao sec' },
];

const OCCASION_CHOICES: Array<{ id: OccasionType; label: string; desc: string }> = [
  { id: 'quotidien', label: 'Quotidien', desc: 'Une signature confortable qui t’accompagne toute la journée.' },
  { id: 'travail', label: 'Travail', desc: 'Un sillage soigné, élégant et respectueux des espaces clos.' },
  { id: 'soirée', label: 'Soirée', desc: 'Une présence plus profonde et enveloppante après le crépuscule.' },
  { id: 'cadeau', label: 'Cadeau', desc: 'Une création universelle, raffinée et facile à apprivoiser.' },
];

const INTENSITY_CHOICES: Array<{ id: IntensityPreference; label: string; desc: string }> = [
  { id: 'discret', label: 'Discret', desc: 'Un parfum de peau intime, perceptible seulement de près.' },
  { id: 'présent', label: 'Présent', desc: 'Un équilibre juste entre légèreté et tenue tout au long du jour.' },
  { id: 'signature forte', label: 'Signature forte', desc: 'Un sillage affirmé qui marque durablement la mémoire.' },
];

export function QuestionnaireView({
  allergens,
  answers,
  allergyProfile,
  onChangeAnswers,
  onChangeAllergy,
  onSubmit,
  isSubmitting,
  error,
}: QuestionnaireViewProps) {
  const [step, setStep] = useState(1);
  const totalSteps = 6;

  const canProceed = () => {
    if (step === 1) return Boolean(answers.souvenirVisuel);
    if (step === 2) return answers.famillesPreferees.length > 0;
    if (step === 3) return Boolean(answers.occasion);
    if (step === 4) return Boolean(answers.intensiteSouhaitee);
    if (step === 5) return true;
    if (step === 6) return allergyProfile.consentGiven;
    return false;
  };

  const toggleFamily = (family: OlfactoryFamily) => {
    const exists = answers.famillesPreferees.includes(family);
    onChangeAnswers({
      ...answers,
      famillesPreferees: exists
        ? answers.famillesPreferees.filter((f) => f !== family)
        : [...answers.famillesPreferees, family],
    });
  };

  const progressPercent = Math.round((step / totalSteps) * 100);

  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Barre de progression */}
      <div className="mb-8">
        <div className="flex items-center justify-between text-xs font-medium text-[#5F5459] mb-2">
          <span>Questionnaire olfactif & sécurité</span>
          <span className="tabular-nums">
            Étape {step} sur {totalSteps}
          </span>
        </div>
        <div
          className="w-full h-1.5 bg-[#E6DDD0] rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-[#4A1942] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-6 sm:p-8 shadow-[0_4px_24px_rgba(30,24,27,0.04)]">
        {/* Étape 1 : Souvenir olfactif visuel */}
        {step === 1 && (
          <div>
            <h2 className="font-serif text-3xl font-semibold text-[#1E181B] mb-2">
              Quelle odeur te rappelle un bon souvenir ?
            </h2>
            <p className="text-sm text-[#5F5459] mb-6">
              Choisis l’évocation sensorielle qui résonne le plus avec toi.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MEMORY_CHOICES.map(({ id, label, sub, Icon }) => {
                const selected = answers.souvenirVisuel === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeAnswers({ ...answers, souvenirVisuel: id })}
                    aria-pressed={selected}
                    className={`flex items-start gap-3.5 p-4 rounded-xl border text-left transition-colors min-h-[84px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A1942] ${
                      selected
                        ? 'border-[#4A1942] bg-[#4A1942]/[0.06]'
                        : 'border-[#E6DDD0] bg-white hover:border-[#B08A42]'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#4A1942] text-white'
                          : 'bg-[#F3EDE3] text-[#4A1942]'
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <span className="block text-sm font-semibold text-[#1E181B]">
                        {label}
                      </span>
                      <span className="block text-xs text-[#5F5459] mt-0.5">{sub}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Étape 2 : Familles préférées */}
        {step === 2 && (
          <div>
            <h2 className="font-serif text-3xl font-semibold text-[#1E181B] mb-2">
              Quelles familles olfactives préfères-tu ?
            </h2>
            <p className="text-sm text-[#5F5459] mb-6">
              Tu peux sélectionner une ou plusieurs familles.
            </p>
            <div className="space-y-3">
              {FAMILY_CHOICES.map((fam) => {
                const selected = answers.famillesPreferees.includes(fam.id);
                return (
                  <button
                    key={fam.id}
                    type="button"
                    onClick={() => toggleFamily(fam.id)}
                    aria-pressed={selected}
                    className={`w-full flex items-center justify-between gap-4 p-4 rounded-xl border text-left transition-colors min-h-[56px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A1942] ${
                      selected
                        ? 'border-[#4A1942] bg-[#4A1942]/[0.06]'
                        : 'border-[#E6DDD0] bg-white hover:border-[#B08A42]'
                    }`}
                  >
                    <div>
                      <span className="block text-base font-semibold text-[#1E181B]">
                        {fam.label}
                      </span>
                      <span className="block text-xs text-[#5F5459] mt-0.5">
                        {fam.desc}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-[#4A1942] whitespace-nowrap">
                      {selected ? 'Sélectionné' : 'Choisir'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Étape 3 : Occasion */}
        {step === 3 && (
          <div>
            <h2 className="font-serif text-3xl font-semibold text-[#1E181B] mb-2">
              Pour quelle occasion ?
            </h2>
            <p className="text-sm text-[#5F5459] mb-6">
              Le moment choisi affine l’équilibre entre confort et présence.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {OCCASION_CHOICES.map((occ) => {
                const selected = answers.occasion === occ.id;
                return (
                  <button
                    key={occ.id}
                    type="button"
                    onClick={() => onChangeAnswers({ ...answers, occasion: occ.id })}
                    aria-pressed={selected}
                    className={`p-4 rounded-xl border text-left transition-colors min-h-[88px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A1942] ${
                      selected
                        ? 'border-[#4A1942] bg-[#4A1942]/[0.06]'
                        : 'border-[#E6DDD0] bg-white hover:border-[#B08A42]'
                    }`}
                  >
                    <span className="block text-base font-semibold text-[#1E181B] mb-1">
                      {occ.label}
                    </span>
                    <span className="block text-xs text-[#5F5459] leading-relaxed">
                      {occ.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Étape 4 : Intensité */}
        {step === 4 && (
          <div>
            <h2 className="font-serif text-3xl font-semibold text-[#1E181B] mb-2">
              Quelle intensité du sillage souhaites-tu ?
            </h2>
            <p className="text-sm text-[#5F5459] mb-6">
              Les personnes sujettes aux migraines préfèrent souvent un sillage discret ou présent.
            </p>
            <div className="space-y-3">
              {INTENSITY_CHOICES.map((item) => {
                const selected = answers.intensiteSouhaitee === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onChangeAnswers({ ...answers, intensiteSouhaitee: item.id })
                    }
                    aria-pressed={selected}
                    className={`w-full p-4 rounded-xl border text-left transition-colors min-h-[64px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A1942] ${
                      selected
                        ? 'border-[#4A1942] bg-[#4A1942]/[0.06]'
                        : 'border-[#E6DDD0] bg-white hover:border-[#B08A42]'
                    }`}
                  >
                    <span className="block text-base font-semibold text-[#1E181B]">
                      {item.label}
                    </span>
                    <span className="block text-xs text-[#5F5459] mt-0.5">
                      {item.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Étape 5 : Champ libre souvenir / ambiance */}
        {step === 5 && (
          <div>
            <h2 className="font-serif text-3xl font-semibold text-[#1E181B] mb-2">
              Décris un souvenir ou une ambiance
            </h2>
            <p className="text-sm text-[#5F5459] mb-6">
              Étape optionnelle : raconte en quelques mots une atmosphère, un lieu ou une sensation aimée.
            </p>
            <label htmlFor="souvenir-libre-textarea" className="sr-only">
              Description libre d’un souvenir ou d’une ambiance
            </label>
            <textarea
              id="souvenir-libre-textarea"
              rows={4}
              value={answers.souvenirLibre}
              onChange={(e) =>
                onChangeAnswers({ ...answers, souvenirLibre: e.target.value })
              }
              placeholder="Ex. : La maison de ma grand-mère en automne, une armoire en bois ciré, un peu de lavande et un gâteau à la vanille qui refroidit..."
              className="w-full rounded-xl border border-[#D8CBB8] bg-white p-4 text-sm text-[#1E181B] placeholder:text-[#8C7E84] focus:outline-none focus:border-[#4A1942]"
            />
          </div>
        )}

        {/* Étape 6 : Filtre allergies */}
        {step === 6 && (
          <AllergyFilterStep
            allergens={allergens}
            value={allergyProfile}
            onChange={onChangeAllergy}
          />
        )}

        {error && (
          <div
            role="alert"
            className="mt-6 p-4 rounded-xl border border-[#B94A48]/40 bg-[#FDF2F2] text-sm text-[#842029]"
          >
            {error}
          </div>
        )}

        {/* Navigation du questionnaire */}
        <div className="mt-8 pt-6 border-t border-[#ECE3D6] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1 || isSubmitting}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D8CBB8] text-sm font-medium text-[#1E181B] hover:bg-[#F3EDE3] disabled:opacity-35 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Précédent</span>
          </button>

          {step < totalSteps ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              disabled={!canProceed()}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#4A1942] text-white text-sm font-medium hover:bg-[#3B1234] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <span>Continuer</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSubmit}
              disabled={!canProceed() || isSubmitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#4A1942] text-white text-sm font-medium hover:bg-[#3B1234] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Analyse sécurisée...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Découvrir mes parfums sûrs</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
