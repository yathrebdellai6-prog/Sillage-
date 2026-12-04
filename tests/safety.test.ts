import assert from 'node:assert/strict';
import {
  filterPerfumesSafely,
  findGentlerTwinsDeterministically,
  verifyAiRecommendations,
} from '../shared/allergyFilter.ts';
import { FICTIONAL_PERFUMES, OFFICIAL_EU_ALLERGENS } from '../server/seedData.ts';
import type { Allergen, AllergyProfile, Perfume } from '../shared/types.ts';

const perfumes: Perfume[] = FICTIONAL_PERFUMES.map((p, idx) => ({ ...p, id: idx + 1 }));
const allergens: Allergen[] = OFFICIAL_EU_ALLERGENS.map((a, idx) => ({ ...a, id: idx + 1 }));

console.log('Exécution des tests critiques de sécurité SILLAGE...\n');

// TEST 1 : Un utilisateur allergique au linalol ne doit voir AUCUN parfum contenant du linalol, y compris sous un synonyme ("Linalool").
{
  const linalol = allergens.find((a) => a.nom === 'Linalol');
  assert(linalol, 'Linalol doit exister dans les 26 allergènes UE');

  const profile: AllergyProfile = {
    consentGiven: true,
    selectedAllergenIds: [linalol.id],
    selectedFamilies: [],
    customIngredients: [],
    unknownAllergies: false,
  };

  const { allowed, excluded } = filterPerfumesSafely(perfumes, profile, allergens);

  for (const item of allowed) {
    const joined = item.perfume.ingredients.join(' ').toLowerCase();
    assert(
      !joined.includes('linalool') && !joined.includes('linalol'),
      `ÉCHEC SÉCURITÉ : ${item.perfume.nom} contient du linalol/linalool et n'a pas été écarté !`
    );
  }

  assert(
    excluded.some((e) => e.perfume.nom === 'Cèdre de Brume'),
    'Cèdre de Brume (contenant Linalool) doit être écarté.'
  );
  console.log(
    `[OK] Test 1 : Exclusion stricte du Linalol et synonymes (${excluded.length} écartés, ${allowed.length} autorisés).`
  );
}

// TEST 2 : Un parfum à composition incomplète ne doit jamais être marqué "sûr" ("Aucun de tes allergènes détecté")
// et doit être strictement écarté en mode "Je ne sais pas" (unknownAllergies: true).
{
  const emptyProfile: AllergyProfile = {
    consentGiven: true,
    selectedAllergenIds: [],
    selectedFamilies: [],
    customIngredients: [],
    unknownAllergies: false,
  };

  const { allowed } = filterPerfumesSafely(perfumes, emptyProfile, allergens);
  const incompleteItems = allowed.filter((a) => !a.perfume.ingredients_complets);
  assert(incompleteItems.length === 4, 'Il doit y avoir 4 parfums à composition incomplète dans la base.');

  for (const inc of incompleteItems) {
    assert.notEqual(
      inc.safetyStatus,
      'SAFE_VERIFIED',
      `ÉCHEC : ${inc.perfume.nom} (incomplet) ne doit jamais être marqué SAFE_VERIFIED.`
    );
    assert.equal(
      inc.badgeText,
      'Composition incomplète',
      `ÉCHEC : ${inc.perfume.nom} doit porter le badge "Composition incomplète".`
    );
  }

  const prudentProfile: AllergyProfile = {
    ...emptyProfile,
    unknownAllergies: true,
  };
  const prudentResult = filterPerfumesSafely(perfumes, prudentProfile, allergens);
  assert(
    prudentResult.allowed.every((a) => a.perfume.ingredients_complets === true),
    'En mode très prudent ("Je ne sais pas"), aucun parfum incomplet ne doit rester autorisé.'
  );

  console.log('[OK] Test 2 : Compositions incomplètes jamais marquées sûres et écartées en mode très prudent.');
}

// TEST 3 : Si l'IA recommande un parfum non autorisé (ou inexistant), il doit être supprimé de l'affichage.
{
  const linalol = allergens.find((a) => a.nom === 'Linalol')!;
  const profile: AllergyProfile = {
    consentGiven: true,
    selectedAllergenIds: [linalol.id],
    selectedFamilies: [],
    customIngredients: [],
    unknownAllergies: false,
  };

  const { allowed, excluded } = filterPerfumesSafely(perfumes, profile, allergens);
  const forbiddenPerfume = excluded[0].perfume;
  const safePerfume = allowed[0].perfume;

  const fakeAiOutput = [
    { perfume_id: forbiddenPerfume.id, score: 99, explication: 'Hallucination interdite' },
    { perfume_id: 999999, score: 95, explication: 'ID inexistant' },
    { perfume_id: safePerfume.id, score: 91, explication: 'Parfum autorisé valide' },
  ];

  const verified = verifyAiRecommendations(fakeAiOutput, allowed, 5);
  assert.equal(verified.length, 1, 'Seul le parfum autorisé doit survivre à la revérification.');
  assert.equal(verified[0].perfume.id, safePerfume.id);

  console.log('[OK] Test 3 : Post-vérification anti-erreur et anti-invention IA validée.');
}

// TEST 4 : Jumeau plus doux trouve une alternative sûre sans l'allergène détecté.
{
  const mousse = allergens.find((a) => a.nom === 'Extrait de mousse de chêne')!;
  const profile: AllergyProfile = {
    consentGiven: true,
    selectedAllergenIds: [mousse.id],
    selectedFamilies: ['alcool'],
    customIngredients: [],
    unknownAllergies: false,
  };

  const original = perfumes.find((p) => p.nom === 'Sous-Bois de Chêne')!;
  const twinResult = findGentlerTwinsDeterministically(original, perfumes, profile, allergens, 3);
  assert(twinResult.allergenesDetectes.length > 0, 'Doit détecter les allergènes dans le parfum original.');
  assert(twinResult.candidates.length > 0, 'Doit trouver au moins un jumeau plus doux sûr.');
  for (const c of twinResult.candidates) {
    assert.equal(c.safetyStatus, 'SAFE_VERIFIED');
  }

  console.log('[OK] Test 4 : Jumeau plus doux propose des alternatives sûres sans alcool ni mousse de chêne.');
}

console.log('\nTous les tests de sécurité déterministe SILLAGE ont réussi.');
