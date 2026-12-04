import type {
  Allergen,
  AllergenFamilyKey,
  AllergyProfile,
  EvaluatedPerfume,
  ExcludedPerfumeSummary,
  JournalEntry,
  JournalTrend,
  Perfume,
  PerfumeRecommendationItem,
} from './types.ts';

export const SAFETY_DISCLAIMER_FR =
  'Cette recommandation est une aide. Fais un test sur une petite zone de peau et consulte un allergologue en cas d’allergie sévère.';

const FAMILY_SYNONYMS: Record<AllergenFamilyKey, { label: string; terms: string[] }> = {
  agrumes: {
    label: 'Famille agrumes',
    terms: [
      'citrus',
      'bergamia',
      'bergamote',
      'bergamot',
      'limonene',
      'limonène',
      'citral',
      'citron',
      'lemon',
      'orange',
      'mandarine',
      'mandarin',
      'pamplemousse',
      'grapefruit',
      'cedrat',
      'cédrat',
      'neroli',
      'néroli',
      'petit-grain',
      'petitgrain',
      'yuzu',
      'aurantium',
    ],
  },
  musc: {
    label: 'Famille musc',
    terms: [
      'musc',
      'musk',
      'galaxolide',
      'ambrettolide',
      'ethylene brassylate',
      'hexamethylindanopyran',
      'muscone',
      'tonalide',
      'cashmeran',
    ],
  },
  noix: {
    label: 'Famille noix / fruits à coque',
    terms: [
      'amande',
      'almond',
      'prunus amygdalus',
      'noisette',
      'hazelnut',
      'corylus avellana',
      'noix',
      'walnut',
      'juglans',
      'macadamia',
      'pistacia',
      'pistache',
      'arachis',
    ],
  },
  alcool: {
    label: 'Alcool',
    terms: [
      'alcohol denat',
      'sd alcohol',
      'ethanol',
      'éthanol',
      'alcohol',
      'alcool',
    ],
  },
};

/**
 * Normalise une chaîne pour une comparaison stricte mais tolérante aux accents et à la casse.
 */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Vérifie si un terme normalisé apparaît dans un ingrédient ou une note normalisée.
 * Utilise des bornes de mots pour les termes courts afin d'éviter les faux négatifs/positifs ambigus.
 */
function matchesNormalizedTerm(haystack: string, normalizedTerm: string): boolean {
  if (!normalizedTerm) return false;
  if (haystack === normalizedTerm) return true;
  // Échappe les caractères spéciaux regex
  const escaped = normalizedTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordBoundaryRegex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
  return wordBoundaryRegex.test(haystack);
}

export interface ForbiddenRule {
  displayName: string;
  normalizedTerms: string[];
}

/**
 * Construit la liste déterministe des règles d'exclusion à partir du profil allergique.
 */
export function buildForbiddenRules(
  profile: AllergyProfile,
  allAllergens: Allergen[]
): ForbiddenRule[] {
  const rules: ForbiddenRule[] = [];

  for (const allergenId of profile.selectedAllergenIds) {
    const found = allAllergens.find((a) => a.id === allergenId);
    if (found) {
      const terms = Array.from(
        new Set([found.nom, ...found.synonymes].map(normalizeText).filter(Boolean))
      );
      rules.push({
        displayName: found.nom,
        normalizedTerms: terms,
      });
    }
  }

  for (const familyKey of profile.selectedFamilies) {
    const familyDef = FAMILY_SYNONYMS[familyKey];
    if (familyDef) {
      rules.push({
        displayName: familyDef.label,
        normalizedTerms: Array.from(new Set(familyDef.terms.map(normalizeText))),
      });
    }
  }

  for (const custom of profile.customIngredients) {
    const trimmed = custom.trim();
    if (trimmed.length >= 2) {
      rules.push({
        displayName: `Ingrédient personnalisé (${trimmed})`,
        normalizedTerms: [normalizeText(trimmed)],
      });
    }
  }

  return rules;
}

/**
 * Détecte de façon 100 % déterministe les allergènes présents dans un parfum.
 */
export function detectPerfumeAllergens(
  perfume: Perfume,
  rules: ForbiddenRule[]
): string[] {
  const reasons = new Set<string>();

  const searchableItems = [
    ...perfume.ingredients,
    ...perfume.notes_tete,
    ...perfume.notes_coeur,
    ...perfume.notes_fond,
  ];

  for (const rule of rules) {
    for (const rawItem of searchableItems) {
      const normItem = normalizeText(rawItem);
      for (const term of rule.normalizedTerms) {
        if (matchesNormalizedTerm(normItem, term)) {
          const isExactSameLabel = normalizeText(rule.displayName) === normalizeText(rawItem);
          reasons.add(
            isExactSameLabel
              ? `contient ${rule.displayName}`
              : `contient ${rule.displayName} (détecté : ${rawItem})`
          );
          break;
        }
      }
    }
  }

  return Array.from(reasons);
}

/**
 * ÉTAPE (a) OBLIGATOIRE DU PIPELINE DE SÉCURITÉ :
 * Filtre par code déterministe l'ensemble des parfums avant tout appel à l'IA.
 */
export function filterPerfumesSafely(
  perfumes: Perfume[],
  profile: AllergyProfile,
  allAllergens: Allergen[]
): {
  allowed: EvaluatedPerfume[];
  excluded: ExcludedPerfumeSummary[];
} {
  const rules = buildForbiddenRules(profile, allAllergens);
  const allowed: EvaluatedPerfume[] = [];
  const excluded: ExcludedPerfumeSummary[] = [];

  for (const perfume of perfumes) {
    const matchedReasons = detectPerfumeAllergens(perfume, rules);

    // Règle 1 : présence d'au moins un allergène ou synonyme ou famille interdite -> écarté
    if (matchedReasons.length > 0) {
      excluded.push({
        perfume,
        raisons: matchedReasons,
      });
      continue;
    }

    // Règle 3 & 4 : En cas de composition incomplète :
    // - Si mode très prudent ("Je ne sais pas"), on écarte strictement.
    // - Sinon, il n'est JAMAIS marqué "sûr" ("Aucun de tes allergènes détecté") et porte l'alerte "Composition incomplète".
    if (!perfume.ingredients_complets) {
      if (profile.unknownAllergies) {
        excluded.push({
          perfume,
          raisons: ['composition incomplète (écarté par le mode très prudent)'],
        });
        continue;
      }

      allowed.push({
        perfume,
        safetyStatus: 'INCOMPLETE_WARNING',
        badgeText: 'Composition incomplète',
        matchedReasons: [],
      });
      continue;
    }

    allowed.push({
      perfume,
      safetyStatus: 'SAFE_VERIFIED',
      badgeText: 'Aucun de tes allergènes détecté',
      matchedReasons: [],
    });
  }

  return { allowed, excluded };
}

/**
 * ÉTAPE (c) POST-IA OBLIGATOIRE (Règle 5) :
 * Revérifie en code que chaque parfum recommandé par l'IA figure bien dans la liste autorisée.
 * Supprime toute invention ou tout parfum contenant un allergène.
 */
export function verifyAiRecommendations(
  aiRankedItems: Array<{ perfume_id: number; score: number; explication: string }>,
  allowedEvaluations: EvaluatedPerfume[],
  limit = 5
): PerfumeRecommendationItem[] {
  const allowedMap = new Map<number, EvaluatedPerfume>();
  for (const ev of allowedEvaluations) {
    allowedMap.set(ev.perfume.id, ev);
  }

  const verified: PerfumeRecommendationItem[] = [];
  const seenIds = new Set<number>();

  for (const item of aiRankedItems) {
    const id = Number(item.perfume_id);
    if (!Number.isInteger(id) || seenIds.has(id)) {
      continue;
    }

    const evaluation = allowedMap.get(id);
    if (!evaluation) {
      // L'IA a tenté de recommander un parfum inexistant ou écarté -> bloqué en code
      continue;
    }

    seenIds.add(id);
    const boundedScore = Math.max(0, Math.min(100, Math.round(Number(item.score) || 0)));

    verified.push({
      perfume: evaluation.perfume,
      score: boundedScore,
      explication:
        typeof item.explication === 'string' && item.explication.trim().length > 0
          ? item.explication.trim()
          : `Sélectionné selon tes goûts dans la famille ${evaluation.perfume.famille_olfactive}.`,
      safetyStatus:
        evaluation.safetyStatus === 'SAFE_VERIFIED' ? 'SAFE_VERIFIED' : 'INCOMPLETE_WARNING',
      badgeText:
        evaluation.safetyStatus === 'SAFE_VERIFIED'
          ? 'Aucun de tes allergènes détecté'
          : 'Composition incomplète',
      verifiedIngredientsCount: evaluation.perfume.ingredients.length,
    });

    if (verified.length >= limit) break;
  }

  return verified;
}

/**
 * Analyse les tendances du journal olfactif pour repérer les ingrédients associés à des réactions.
 */
export function analyzeJournalTrends(
  entries: JournalEntry[],
  allPerfumes: Perfume[],
  allAllergens: Allergen[]
): JournalTrend[] {
  const reactionEntries = entries.filter((e) => e.reaction !== 'aucune');
  if (reactionEntries.length === 0) return [];

  const perfumeMap = new Map<number, Perfume>(allPerfumes.map((p) => [p.id, p]));
  const counter = new Map<
    string,
    { label: string; suggestion: string; count: number; reactions: Set<string> }
  >();

  const trackedFamilies: AllergenFamilyKey[] = ['musc', 'agrumes', 'noix', 'alcool'];

  for (const entry of reactionEntries) {
    const perfume = perfumeMap.get(entry.perfume_id);
    if (!perfume) continue;

    const normIngredients = perfume.ingredients.map(normalizeText);

    // Vérifier les 26 allergènes UE
    for (const allergen of allAllergens) {
      const terms = [allergen.nom, ...allergen.synonymes].map(normalizeText);
      const present = normIngredients.some((ing) =>
        terms.some((t) => matchesNormalizedTerm(ing, t))
      );
      if (present) {
        const key = `allergen:${allergen.nom}`;
        const existing = counter.get(key) ?? {
          label: allergen.nom,
          suggestion: allergen.nom,
          count: 0,
          reactions: new Set<string>(),
        };
        existing.count += 1;
        existing.reactions.add(entry.reaction);
        counter.set(key, existing);
      }
    }

    // Vérifier les familles (ex: musc)
    for (const fam of trackedFamilies) {
      const def = FAMILY_SYNONYMS[fam];
      const present = normIngredients.some((ing) =>
        def.terms.some((t) => matchesNormalizedTerm(ing, normalizeText(t)))
      );
      if (present) {
        const key = `family:${fam}`;
        const existing = counter.get(key) ?? {
          label: fam,
          suggestion: fam,
          count: 0,
          reactions: new Set<string>(),
        };
        existing.count += 1;
        existing.reactions.add(entry.reaction);
        counter.set(key, existing);
      }
    }
  }

  return Array.from(counter.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
    .map((item) => {
      const reactionsList = Array.from(item.reactions);
      return {
        ingredientOuFamille: item.label,
        occurrences: item.count,
        reactionsObservees: reactionsList,
        message:
          item.count > 1
            ? `Tu réagis souvent mal (${reactionsList.join(', ')}) aux parfums contenant : ${item.label} (${item.count} essais).`
            : `Une réaction (${reactionsList.join(', ')}) a été signalée sur un parfum contenant : ${item.label}.`,
        suggestionAjout: item.suggestion,
      };
    });
}

/**
 * Trouve les alternatives sûres ("Jumeau plus doux") les plus proches d'un parfum contenant un allergène.
 */
export function findGentlerTwinsDeterministically(
  originalPerfume: Perfume,
  allPerfumes: Perfume[],
  profile: AllergyProfile,
  allAllergens: Allergen[],
  limit = 3
): {
  allergenesDetectes: string[];
  candidates: Array<{
    perfume: Perfume;
    similarite: number;
    notesCommunes: string[];
    safetyStatus: 'SAFE_VERIFIED' | 'INCOMPLETE_WARNING';
    badgeText: string;
  }>;
} {
  const rules = buildForbiddenRules(profile, allAllergens);
  const allergenesDetectes = detectPerfumeAllergens(originalPerfume, rules);

  const { allowed } = filterPerfumesSafely(
    allPerfumes.filter((p) => p.id !== originalPerfume.id),
    profile,
    allAllergens
  );

  // On privilégie les parfums à composition complète vérifiée pour un jumeau plus doux
  const safePool = allowed.filter((ev) => ev.safetyStatus === 'SAFE_VERIFIED');
  const poolToScore = safePool.length > 0 ? safePool : allowed;

  const originalNotes = new Set(
    [
      ...originalPerfume.notes_tete,
      ...originalPerfume.notes_coeur,
      ...originalPerfume.notes_fond,
    ].map(normalizeText)
  );

  const scored = poolToScore.map((ev) => {
    const candidate = ev.perfume;
    let score = 35;

    if (candidate.famille_olfactive === originalPerfume.famille_olfactive) {
      score += 30;
    }

    const candidateAllNotes = [
      ...candidate.notes_tete,
      ...candidate.notes_coeur,
      ...candidate.notes_fond,
    ];
    const notesCommunes: string[] = [];

    for (const note of candidateAllNotes) {
      const normNote = normalizeText(note);
      for (const orig of originalNotes) {
        if (normNote === orig || normNote.includes(orig) || orig.includes(normNote)) {
          notesCommunes.push(note);
          break;
        }
      }
    }

    score += Math.min(25, notesCommunes.length * 10);

    const intensityDiff = Math.abs(candidate.intensite - originalPerfume.intensite);
    score += Math.max(0, 10 - intensityDiff * 3);

    return {
      perfume: candidate,
      similarite: Math.min(98, score),
      notesCommunes: Array.from(new Set(notesCommunes)),
      safetyStatus: (ev.safetyStatus === 'SAFE_VERIFIED'
        ? 'SAFE_VERIFIED'
        : 'INCOMPLETE_WARNING') as 'SAFE_VERIFIED' | 'INCOMPLETE_WARNING',
      badgeText: ev.badgeText,
    };
  });

  scored.sort((a, b) => b.similarite - a.similarite);

  return {
    allergenesDetectes,
    candidates: scored.slice(0, limit),
  };
}
