import { useEffect, useState } from 'react';
import { Menu, ShieldCheck, X } from 'lucide-react';
import { SAFETY_DISCLAIMER_FR } from '../shared/allergyFilter.ts';
import type {
  Allergen,
  AllergyProfile,
  JournalEntry,
  JournalTrend,
  Perfume,
  QuestionnaireAnswers,
  RecommendationResponse,
} from '../shared/types.ts';
import { GentlerTwinView } from './components/GentlerTwinView.tsx';
import { GiftModeView } from './components/GiftModeView.tsx';
import { JournalView } from './components/JournalView.tsx';
import { QuestionnaireView } from './components/QuestionnaireView.tsx';
import { ResultsView } from './components/ResultsView.tsx';
import { SouvenirWeatherView } from './components/SouvenirWeatherView.tsx';

type PageTab =
  | 'home'
  | 'quiz'
  | 'results'
  | 'souvenir'
  | 'twin'
  | 'gift'
  | 'journal';

function getOrCreateAnonymousProfileId(): string {
  const key = 'sillage_anonymous_profile_id';
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `slg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(key, generated);
    return generated;
  } catch {
    return 'sillage-session-locale';
  }
}

const DEFAULT_ANSWERS: QuestionnaireAnswers = {
  souvenirVisuel: 'pluie sur la terre',
  famillesPreferees: ['boisé'],
  occasion: 'quotidien',
  intensiteSouhaitee: 'présent',
  souvenirLibre: '',
};

const DEFAULT_ALLERGY_PROFILE: AllergyProfile = {
  consentGiven: false,
  selectedAllergenIds: [],
  selectedFamilies: [],
  customIngredients: [],
  unknownAllergies: false,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<PageTab>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profileId, setProfileId] = useState<string>(() =>
    getOrCreateAnonymousProfileId()
  );
  const [perfumes, setPerfumes] = useState<Perfume[]>([]);
  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<QuestionnaireAnswers>(DEFAULT_ANSWERS);
  const [allergyProfile, setAllergyProfile] = useState<AllergyProfile>(
    DEFAULT_ALLERGY_PROFILE
  );

  const [results, setResults] = useState<RecommendationResponse | null>(null);
  const [recommendLoading, setRecommendLoading] = useState(false);
  const [recommendError, setRecommendError] = useState<string | null>(null);

  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [journalTrends, setJournalTrends] = useState<JournalTrend[]>([]);

  const [twinTargetId, setTwinTargetId] = useState<number | null>(null);
  const [journalPreselectId, setJournalPreselectId] = useState<number | null>(null);
  const [privacyNotice, setPrivacyNotice] = useState<string | null>(null);

  // Chargement initial du catalogue et du profil anonyme
  useEffect(() => {
    async function loadInitial() {
      try {
        const catRes = await fetch('/api/catalog');
        if (!catRes.ok) throw new Error('Impossible de charger le catalogue.');
        const catData = (await catRes.json()) as {
          perfumes: Perfume[];
          allergens: Allergen[];
        };
        setPerfumes(catData.perfumes);
        setAllergens(catData.allergens);
      } catch (err) {
        setCatalogError(
          err instanceof Error ? err.message : 'Erreur de chargement.'
        );
      }

      try {
        const profRes = await fetch(`/api/profile/${encodeURIComponent(profileId)}`);
        if (profRes.ok) {
          const profData = await profRes.json();
          if (profData.profile?.allergenes) {
            setAllergyProfile(profData.profile.allergenes);
          }
          if (Array.isArray(profData.journal)) {
            setJournalEntries(profData.journal);
          }
          if (Array.isArray(profData.trends)) {
            setJournalTrends(profData.trends);
          }
        }
      } catch {
        // Profil inexistant au premier passage : normal
      }
    }
    loadInitial();
  }, [profileId]);

  const navigate = (tab: PageTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const runRecommendation = async () => {
    setRecommendLoading(true);
    setRecommendError(null);
    setActiveTab('results');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const res = await fetch('/api/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId,
          answers,
          allergyProfile,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erreur lors de la recommandation.');
      }
      setResults(data as RecommendationResponse);
    } catch (err) {
      setRecommendError(
        err instanceof Error ? err.message : 'Une erreur est survenue.'
      );
    } finally {
      setRecommendLoading(false);
    }
  };

  const handleFindTwin = (perfumeId: number) => {
    setTwinTargetId(perfumeId);
    navigate('twin');
  };

  const handleLogJournal = (perfumeId: number) => {
    setJournalPreselectId(perfumeId);
    navigate('journal');
  };

  const handleAddSuspectedIngredient = (ingredient: string) => {
    const lower = ingredient.toLowerCase();
    setAllergyProfile((prev) => {
      const next = { ...prev, consentGiven: true };
      if (lower === 'musc' || lower === 'agrumes' || lower === 'noix' || lower === 'alcool') {
        if (!prev.selectedFamilies.includes(lower)) {
          next.selectedFamilies = [...prev.selectedFamilies, lower];
        }
      } else if (
        !prev.customIngredients.some((c) => c.toLowerCase() === lower)
      ) {
        next.customIngredients = [...prev.customIngredients, ingredient];
      }
      return next;
    });
  };

  const handleDeleteAllUserData = async () => {
    await fetch(`/api/profile/${encodeURIComponent(profileId)}`, {
      method: 'DELETE',
    });
    try {
      localStorage.removeItem('sillage_anonymous_profile_id');
    } catch {
      // Ignorer
    }
    setProfileId(getOrCreateAnonymousProfileId());
    setAnswers(DEFAULT_ANSWERS);
    setAllergyProfile(DEFAULT_ALLERGY_PROFILE);
    setResults(null);
    setJournalEntries([]);
    setJournalTrends([]);
    setPrivacyNotice('Toutes tes données personnelles ont été effacées.');
    navigate('home');
  };

  const navItems: Array<{ id: PageTab; label: string }> = [
    { id: 'home', label: 'Accueil' },
    { id: 'souvenir', label: 'Souvenir & Météo' },
    { id: 'twin', label: 'Jumeau doux' },
    { id: 'gift', label: 'Mode Cadeau' },
    { id: 'journal', label: 'Journal' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1E181B]">
      {/* Barre de navigation à 3 zones strictes */}
      <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E6DDD0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1 : Marque seule */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="font-serif text-2xl font-semibold tracking-wider text-[#4A1942] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A1942]"
          >
            SILLAGE
          </button>

          {/* Zone 2 : 5 liens texte concis sur une ligne */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4F454A]"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-[#4A1942] border-[#4A1942]'
                      : 'border-transparent hover:text-[#1E181B] hover:border-[#B08A42]/60'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3 : 1 action principale */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('quiz')}
              className="px-4 py-2 rounded-lg bg-[#4A1942] text-white text-xs sm:text-sm font-medium hover:bg-[#3B1234] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Trouver mon parfum
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg text-[#1E181B] hover:bg-[#EFE8DC] min-w-[40px] min-h-[40px] flex items-center justify-center"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Menu mobile */}
        {mobileMenuOpen && (
          <nav
            aria-label="Navigation mobile"
            className="md:hidden border-t border-[#E6DDD0] bg-[#FAF7F2] px-4 py-3 flex flex-col gap-1"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium min-h-[44px] ${
                  activeTab === item.id
                    ? 'bg-[#4A1942]/10 text-[#4A1942]'
                    : 'text-[#332B2F] hover:bg-[#F3EDE3]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {privacyNotice && (
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div className="rounded-xl border border-[#B9D9C0] bg-[#EAF3EC] px-4 py-3 text-sm text-[#1D5B2B] flex items-center justify-between gap-3">
            <span>{privacyNotice}</span>
            <button
              type="button"
              onClick={() => setPrivacyNotice(null)}
              className="text-xs font-semibold underline"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {catalogError && (
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div
            role="alert"
            className="rounded-xl border border-[#B94A48]/40 bg-[#FDF2F2] px-4 py-3 text-sm text-[#842029]"
          >
            {catalogError}
          </div>
        </div>
      )}

      {/* Contenu principal */}
      <main className="flex-1">
        {activeTab === 'home' && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-14 space-y-14">
            {/* Hero éditorial 2 colonnes */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-6 py-2">
                <p className="text-xs font-semibold text-[#B08A42] tracking-wide">
                  Haute tolérance olfactive & conseil sur mesure
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold text-[#1E181B] leading-[1.08] [text-wrap:balance]">
                  Le parfum qui vous ressemble et qui vous respecte.
                </h1>
                <p className="text-base sm:text-lg text-[#4F454A] leading-relaxed max-w-xl">
                  SILLAGE apprend vos goûts olfactifs et élimine automatiquement par vérification stricte chaque parfum contenant vos allergènes, leurs synonymes INCI ou les formules incomplètes.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('quiz')}
                    className="px-6 py-3.5 rounded-lg bg-[#4A1942] text-white text-sm sm:text-base font-medium hover:bg-[#3B1234] transition-colors whitespace-nowrap shrink-0 min-h-[48px]"
                  >
                    Trouver mon parfum
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('souvenir')}
                    className="px-4 py-3 text-sm font-medium text-[#4A1942] underline underline-offset-4 hover:text-[#3B1234] whitespace-nowrap shrink-0 min-h-[44px]"
                  >
                    Explorer le Parfum du souvenir
                  </button>
                </div>

                <div className="flex items-start gap-2.5 pt-3 text-xs sm:text-sm text-[#5F5459] max-w-xl">
                  <ShieldCheck
                    className="w-4 h-4 text-[#4A1942] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Filtrage déterministe avant toute intelligence artificielle : l’IA ne décide jamais de votre sécurité cutanée. Vos données restent privées et supprimables en un clic.
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#E6DDD0] bg-[#EFE8DC] min-h-[280px]">
                <img
                  src="/src/assets/images/hero_perfume_flacon_1796386490570.jpg"
                  alt="Flacon de parfum en verre et bouchon prune posé sur du travertin crème avec fleurs de jasmin"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </section>

            {/* Chiffres clés sobres adjacents au Hero */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-8 border-y border-[#E6DDD0]">
              <div>
                <p className="font-serif text-3xl font-semibold text-[#4A1942] tabular-nums">
                  {perfumes.length || 30} créations
                </p>
                <p className="text-sm text-[#5F5459] mt-1">
                  Compositions INCI analysées note par note, incluant des formules sans alcool ni allergènes.
                </p>
              </div>
              <div>
                <p className="font-serif text-3xl font-semibold text-[#4A1942] tabular-nums">
                  {allergens.length || 26} allergènes UE
                </p>
                <p className="text-sm text-[#5F5459] mt-1">
                  Contrôle strict des allergènes officiels européens, de leurs synonymes et de tes familles sensibles.
                </p>
              </div>
              <div>
                <p className="font-serif text-3xl font-semibold text-[#4A1942] tabular-nums">
                  0 compromis
                </p>
                <p className="text-sm text-[#5F5459] mt-1">
                  Toute liste d’ingrédients incomplète est signalée clairement et écartée en mode très prudent.
                </p>
              </div>
            </section>

            {/* Section Atelier & Modes complémentaires */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#E6DDD0] bg-[#EFE8DC] min-h-[240px]">
                <img
                  src="/src/assets/images/atelier_botanical_notes_1796386490883.jpg"
                  alt="Matières premières de parfumerie sur papier crème : gousses de vanille, bergamote, roses séchées et santal"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1E181B]">
                  Quatre façons d’explorer en toute sérénité
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => navigate('souvenir')}
                    className="text-left p-4 rounded-xl bg-[#FFFDF9] border border-[#E6DDD0] hover:border-[#B08A42] transition-colors"
                  >
                    <span className="block font-serif text-xl font-semibold text-[#1E181B]">
                      Parfum du souvenir
                    </span>
                    <span className="block text-xs text-[#5F5459] mt-1">
                      Décris un souvenir et découvre ses notes olfactives sûres.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('souvenir')}
                    className="text-left p-4 rounded-xl bg-[#FFFDF9] border border-[#E6DDD0] hover:border-[#B08A42] transition-colors"
                  >
                    <span className="block font-serif text-xl font-semibold text-[#1E181B]">
                      Météo du jour
                    </span>
                    <span className="block text-xs text-[#5F5459] mt-1">
                      Adapte ton sillage à la température et à l’humidité de ta ville.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('twin')}
                    className="text-left p-4 rounded-xl bg-[#FFFDF9] border border-[#E6DDD0] hover:border-[#B08A42] transition-colors"
                  >
                    <span className="block font-serif text-xl font-semibold text-[#1E181B]">
                      Jumeau plus doux
                    </span>
                    <span className="block text-xs text-[#5F5459] mt-1">
                      Trouve l’équivalent sans allergènes d’un parfum que tu aimes déjà.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('gift')}
                    className="text-left p-4 rounded-xl bg-[#FFFDF9] border border-[#E6DDD0] hover:border-[#B08A42] transition-colors"
                  >
                    <span className="block font-serif text-xl font-semibold text-[#1E181B]">
                      Mode Cadeau
                    </span>
                    <span className="block text-xs text-[#5F5459] mt-1">
                      Offre un parfum choisi avec prudence selon le budget et les goûts.
                    </span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'quiz' && (
          <QuestionnaireView
            allergens={allergens}
            answers={answers}
            allergyProfile={allergyProfile}
            onChangeAnswers={setAnswers}
            onChangeAllergy={setAllergyProfile}
            onSubmit={runRecommendation}
            isSubmitting={recommendLoading}
            error={recommendError}
          />
        )}

        {activeTab === 'results' && (
          <ResultsView
            results={results}
            isLoading={recommendLoading}
            error={recommendError}
            onRetry={runRecommendation}
            onEditQuiz={() => navigate('quiz')}
            onFindTwin={handleFindTwin}
            onLogJournal={handleLogJournal}
          />
        )}

        {activeTab === 'souvenir' && (
          <SouvenirWeatherView
            allergyProfile={allergyProfile}
            onLogJournal={handleLogJournal}
          />
        )}

        {activeTab === 'twin' && (
          <GentlerTwinView
            perfumes={perfumes}
            allergyProfile={allergyProfile}
            initialPerfumeId={twinTargetId}
            onLogJournal={handleLogJournal}
          />
        )}

        {activeTab === 'gift' && (
          <GiftModeView
            allergens={allergens}
            onLogJournal={handleLogJournal}
          />
        )}

        {activeTab === 'journal' && (
          <JournalView
            profileId={profileId}
            perfumes={perfumes}
            allergyProfile={allergyProfile}
            entries={journalEntries}
            trends={journalTrends}
            initialPerfumeId={journalPreselectId}
            onJournalUpdated={(entries, trends) => {
              setJournalEntries(entries);
              setJournalTrends(trends);
            }}
            onAddSuspectedIngredient={handleAddSuspectedIngredient}
            onDeleteAllUserData={handleDeleteAllUserData}
          />
        )}
      </main>

      {/* Pied de page sobre + avertissement médical permanent + bouton vie privée */}
      <footer className="border-t border-[#E6DDD0] bg-[#F5EFE6] mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-4">
          <p className="text-xs sm:text-sm text-[#332B2F] font-medium">
            {SAFETY_DISCLAIMER_FR}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#5F5459]">
            <span>
              SILLAGE · Le parfum qui vous ressemble et qui vous respecte.
            </span>
            <button
              type="button"
              onClick={() => navigate('journal')}
              className="underline underline-offset-4 hover:text-[#4A1942]"
            >
              Gérer ou supprimer mes données personnelles
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
