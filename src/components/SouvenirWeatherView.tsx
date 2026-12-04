import { useState } from 'react';
import { CloudSun, Loader2, MapPin, RefreshCw, Sparkles } from 'lucide-react';
import type {
  AllergyProfile,
  SouvenirResponse,
  WeatherRecommendationResponse,
} from '../../shared/types.ts';
import { PerfumeCard } from './PerfumeCard.tsx';

interface SouvenirWeatherViewProps {
  allergyProfile: AllergyProfile;
  onLogJournal: (perfumeId: number) => void;
}

export function SouvenirWeatherView({
  allergyProfile,
  onLogJournal,
}: SouvenirWeatherViewProps) {
  // État Parfum du souvenir
  const [memoryText, setMemoryText] = useState('');
  const [souvenirLoading, setSouvenirLoading] = useState(false);
  const [souvenirError, setSouvenirError] = useState<string | null>(null);
  const [souvenirResult, setSouvenirResult] = useState<SouvenirResponse | null>(null);

  // État Météo du jour
  const [city, setCity] = useState('Paris');
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherResult, setWeatherResult] =
    useState<WeatherRecommendationResponse | null>(null);

  const handleSouvenirSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (memoryText.trim().length < 3) return;
    setSouvenirLoading(true);
    setSouvenirError(null);
    try {
      const res = await fetch('/api/souvenir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memoryText, allergyProfile }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur lors de la recherche.');
      setSouvenirResult(data as SouvenirResponse);
    } catch (err) {
      setSouvenirError(err instanceof Error ? err.message : 'Erreur inattendue.');
    } finally {
      setSouvenirLoading(false);
    }
  };

  const handleWeatherSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (city.trim().length < 2) return;
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const res = await fetch('/api/weather-recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ city, allergyProfile }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur météo.');
      setWeatherResult(data as WeatherRecommendationResponse);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Erreur météo inattendue.');
    } finally {
      setWeatherLoading(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
      {/* Section 1 : Parfum du souvenir */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#E6DDD0] bg-[#EFE8DC] min-h-[260px]">
          <img
            src="/src/assets/images/memory_vintage_boudoir_1796386490910.jpg"
            alt="Flacon ancien sur bois ciré et fleurs séchées près d’une fenêtre ensoleillée"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="lg:col-span-7 bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-[#B08A42] mb-1">
              Parfum du souvenir
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1E181B] mb-3 [text-wrap:balance]">
              Traduis un souvenir en notes olfactives sûres
            </h1>
            <p className="text-sm text-[#5F5459] mb-5">
              Décris un lieu, une saison ou une personne. Notre conseiller traduit ton évocation en matières premières et sélectionne uniquement des parfums compatibles avec tes tolérances.
            </p>
          </div>

          <form onSubmit={handleSouvenirSubmit} className="space-y-4">
            <label htmlFor="memory-input" className="sr-only">
              Souvenir à traduire en parfum
            </label>
            <textarea
              id="memory-input"
              rows={3}
              value={memoryText}
              onChange={(e) => setMemoryText(e.target.value)}
              placeholder="Ex. : La maison de ma grand-mère, des draps séchés au jardin, de l’iris poudré et du pain chaud..."
              className="w-full rounded-xl border border-[#D8CBB8] bg-white p-4 text-sm text-[#1E181B] placeholder:text-[#8C7E84] focus:outline-none focus:border-[#4A1942]"
            />

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={souvenirLoading || memoryText.trim().length < 3}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#4A1942] text-white text-sm font-medium hover:bg-[#3B1234] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                {souvenirLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>Traduction olfactive...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Trouver mon parfum du souvenir</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setMemoryText('La maison de ma grand-mère, bois ciré, iris poudré et vanille douce')
                }
                className="text-xs font-medium text-[#4A1942] underline underline-offset-4 hover:text-[#3B1234]"
              >
                Essayer un exemple
              </button>
            </div>
          </form>
        </div>
      </div>

      {souvenirError && (
        <div
          role="alert"
          className="p-4 rounded-xl border border-[#B94A48]/40 bg-[#FDF2F2] flex flex-wrap items-center justify-between gap-3 text-sm text-[#842029]"
        >
          <span>{souvenirError}</span>
          <button
            type="button"
            onClick={() => handleSouvenirSubmit()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#B94A48]/40 text-xs font-medium hover:bg-[#FAF7F2]"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Réessayer</span>
          </button>
        </div>
      )}

      {souvenirResult && (
        <div className="space-y-5">
          <div className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-xl p-6">
            <h2 className="font-serif text-2xl font-semibold text-[#1E181B] mb-2">
              Notes traduites de ton souvenir
            </h2>
            <p className="text-sm text-[#332B2F] mb-3">
              {souvenirResult.ambiance_olfactive}
            </p>
            <p className="text-xs text-[#5F5459]">
              <span className="font-semibold text-[#1E181B]">Matières évoquées : </span>
              {souvenirResult.notes_deduites.join(' · ')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {souvenirResult.recommandations.map((item, idx) => (
              <PerfumeCard
                key={item.perfume.id}
                item={item}
                rank={idx + 1}
                onLogJournal={onLogJournal}
              />
            ))}
          </div>
        </div>
      )}

      {/* Séparateur sobre */}
      <hr className="border-[#E6DDD0]" />

      {/* Section 2 : Météo du jour */}
      <div className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#B08A42] mb-1">
              Météo & sillage du jour
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#1E181B] mb-2">
              Quel parfum porter aujourd’hui selon la météo ?
            </h2>
            <p className="text-sm text-[#5F5459] max-w-2xl">
              Saisis ta ville pour consulter la température réelle et obtenir des suggestions légères par temps chaud ou enveloppantes par temps froid, toujours filtrées selon tes allergies.
            </p>
          </div>

          <form onSubmit={handleWeatherSubmit} className="flex gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-56">
              <MapPin
                className="w-4 h-4 text-[#7D6E75] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex. Lyon, Paris..."
                aria-label="Ville pour la météo"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#D8CBB8] bg-white text-sm text-[#1E181B] focus:outline-none focus:border-[#4A1942]"
              />
            </div>
            <button
              type="submit"
              disabled={weatherLoading || city.trim().length < 2}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#4A1942] text-white text-sm font-medium hover:bg-[#3B1234] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              {weatherLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <CloudSun className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Voir la suggestion</span>
            </button>
          </form>
        </div>

        {weatherError && (
          <div
            role="alert"
            className="p-4 rounded-xl border border-[#B94A48]/40 bg-[#FDF2F2] text-sm text-[#842029]"
          >
            {weatherError}
          </div>
        )}

        {weatherResult && (
          <div className="space-y-5 pt-2">
            <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#1E181B]">
                  <span>{weatherResult.ville}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-[#4A1942]">
                    {weatherResult.temperature} °C
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-normal text-[#5F5459]">
                    {weatherResult.conditionLabel} (humidité {weatherResult.humidite} %)
                  </span>
                </div>
                <p className="text-sm text-[#332B2F] mt-1">
                  {weatherResult.conseilOlfactif}
                </p>
              </div>
              <span className="text-xs text-[#5F5459] whitespace-nowrap tabular-nums">
                {weatherResult.ecartesCount} parfums écartés par sécurité
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {weatherResult.recommandations.map((item, idx) => (
                <PerfumeCard
                  key={item.perfume.id}
                  item={item}
                  rank={idx + 1}
                  onLogJournal={onLogJournal}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
