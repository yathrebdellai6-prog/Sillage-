// Types partagés entre le serveur et l'interface client SILLAGE

export type OlfactoryFamily = 'floral' | 'boisé' | 'oriental' | 'frais' | 'gourmand';

export type OccasionType = 'quotidien' | 'travail' | 'soirée' | 'cadeau';

export type SeasonType = 'printemps' | 'été' | 'automne' | 'hiver';

export type IntensityPreference = 'discret' | 'présent' | 'signature forte';

export type AllergenFamilyKey = 'agrumes' | 'musc' | 'noix' | 'alcool';

export interface Perfume {
  id: number;
  nom: string;
  marque: string;
  famille_olfactive: OlfactoryFamily;
  notes_tete: string[];
  notes_coeur: string[];
  notes_fond: string[];
  ingredients: string[];
  intensite: 1 | 2 | 3 | 4 | 5;
  saisons: SeasonType[];
  occasions: OccasionType[];
  ingredients_complets: boolean;
  prix_eur: number;
  description_courte: string;
}

export interface Allergen {
  id: number;
  nom: string;
  synonymes: string[];
  famille: string;
  est_officiel_ue: boolean;
}

export interface AllergyProfile {
  consentGiven: boolean;
  selectedAllergenIds: number[];
  selectedFamilies: AllergenFamilyKey[];
  customIngredients: string[];
  unknownAllergies: boolean; // Active le mode très prudent (exclut les compositions incomplètes)
}

export interface QuestionnaireAnswers {
  souvenirVisuel: string;
  famillesPreferees: OlfactoryFamily[];
  occasion: OccasionType;
  intensiteSouhaitee: IntensityPreference;
  souvenirLibre: string;
}

export type SafetyStatus = 'SAFE_VERIFIED' | 'INCOMPLETE_WARNING' | 'EXCLUDED';

export interface EvaluatedPerfume {
  perfume: Perfume;
  safetyStatus: SafetyStatus;
  badgeText: string; // "Aucun de tes allergènes détecté" | "Composition incomplète" | "Écarté"
  matchedReasons: string[];
}

export interface ExcludedPerfumeSummary {
  perfume: Perfume;
  raisons: string[];
}

export interface AiOlfactoryProfile {
  titre: string;
  resume: string;
  notes_cles: string[];
  atmosphere: string;
}

export interface PerfumeRecommendationItem {
  perfume: Perfume;
  score: number;
  explication: string;
  safetyStatus: 'SAFE_VERIFIED' | 'INCOMPLETE_WARNING';
  badgeText: string;
  verifiedIngredientsCount: number;
}

export interface RecommendationResponse {
  profil: AiOlfactoryProfile;
  recommandations: PerfumeRecommendationItem[];
  ecartes: ExcludedPerfumeSummary[];
  modePrudentActif: boolean;
  avertissement: string;
}

export type JournalAvis = 'aimé' | 'neutre' | 'pas aimé';
export type JournalReaction = 'aucune' | 'rougeur' | 'mal de tête' | 'autre';

export interface JournalEntry {
  id: number;
  user_id: string;
  perfume_id: number;
  perfume_nom?: string;
  perfume_marque?: string;
  perfume_famille?: OlfactoryFamily;
  avis: JournalAvis;
  reaction: JournalReaction;
  note: string;
  date: string;
}

export interface JournalTrend {
  ingredientOuFamille: string;
  occurrences: number;
  reactionsObservees: string[];
  message: string;
  suggestionAjout: string;
}

export interface WeatherRecommendationResponse {
  ville: string;
  temperature: number;
  humidite: number;
  conditionLabel: string;
  conseilOlfactif: string;
  recommandations: PerfumeRecommendationItem[];
  ecartesCount: number;
}

export interface SouvenirResponse {
  notes_deduites: string[];
  ambiance_olfactive: string;
  recommandations: PerfumeRecommendationItem[];
  ecartes: ExcludedPerfumeSummary[];
}

export interface GentlerTwinResponse {
  original: Perfume;
  allergenesDetectesDansOriginal: string[];
  jumeaux: Array<{
    perfume: Perfume;
    similarite: number;
    notesCommunes: string[];
    explication: string;
    safetyStatus: 'SAFE_VERIFIED' | 'INCOMPLETE_WARNING';
    badgeText: string;
  }>;
}

export interface GiftRequest {
  personnalite: string;
  famillesAimees: OlfactoryFamily[];
  occasion: string;
  budgetMax: number;
  allergyProfile: AllergyProfile;
}

export interface GiftResponse {
  conseilCadeau: string;
  recommandations: PerfumeRecommendationItem[];
  ecartes: ExcludedPerfumeSummary[];
}
