import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  analyzeJournalTrends,
  filterPerfumesSafely,
  findGentlerTwinsDeterministically,
  SAFETY_DISCLAIMER_FR,
  verifyAiRecommendations,
} from './shared/allergyFilter.ts';
import type {
  AllergyProfile,
  GiftRequest,
  JournalAvis,
  JournalReaction,
  OlfactoryFamily,
  PerfumeRecommendationItem,
  QuestionnaireAnswers,
} from './shared/types.ts';
import {
  generateGiftRecommendations,
  generatePersonalizedRecommendations,
  generateSouvenirRecommendations,
} from './server/ai.ts';
import {
  addJournalEntry,
  deleteAllUserData,
  deleteJournalEntry,
  getAllAllergens,
  getAllPerfumes,
  getJournalEntries,
  getPerfumeById,
  getUserProfile,
  initDatabase,
  saveUserProfile,
} from './server/db.ts';

initDatabase();

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = 3000;

function sanitizeAllergyProfile(raw: unknown): AllergyProfile {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<AllergyProfile>;
  const validFamilies = new Set(['agrumes', 'musc', 'noix', 'alcool']);
  return {
    consentGiven: Boolean(input.consentGiven),
    selectedAllergenIds: Array.isArray(input.selectedAllergenIds)
      ? input.selectedAllergenIds.map(Number).filter((n) => Number.isInteger(n) && n > 0)
      : [],
    selectedFamilies: Array.isArray(input.selectedFamilies)
      ? input.selectedFamilies.filter((f): f is AllergyProfile['selectedFamilies'][number] =>
          validFamilies.has(String(f))
        )
      : [],
    customIngredients: Array.isArray(input.customIngredients)
      ? input.customIngredients
          .map((s) => String(s).trim())
          .filter((s) => s.length >= 2 && s.length <= 80)
          .slice(0, 30)
      : [],
    unknownAllergies: Boolean(input.unknownAllergies),
  };
}

// 1. Catalogue et référentiel des 26 allergènes UE
app.get('/api/catalog', (_req, res) => {
  try {
    const perfumes = getAllPerfumes();
    const allergens = getAllAllergens();
    res.json({ perfumes, allergens, avertissement: SAFETY_DISCLAIMER_FR });
  } catch (err) {
    res.status(500).json({ error: 'Impossible de charger le catalogue des parfums.' });
  }
});

// 2. Lecture et suppression complète du profil utilisateur (Vie privée)
app.get('/api/profile/:id', (req, res) => {
  const userId = String(req.params.id || '').trim();
  if (!userId || userId.length > 80) {
    res.status(400).json({ error: 'Identifiant de profil invalide.' });
    return;
  }
  const profile = getUserProfile(userId);
  const journal = getJournalEntries(userId);
  const trends = analyzeJournalTrends(journal, getAllPerfumes(), getAllAllergens());
  res.json({ profile, journal, trends });
});

app.delete('/api/profile/:id', (req, res) => {
  const userId = String(req.params.id || '').trim();
  if (!userId || userId.length > 80) {
    res.status(400).json({ error: 'Identifiant de profil invalide.' });
    return;
  }
  deleteAllUserData(userId);
  res.json({ deleted: true, message: 'Toutes tes données ont été supprimées.' });
});

// 3. Recommandation principale (Pipeline : filtre code -> IA -> revérification code)
app.post('/api/recommend', async (req, res) => {
  try {
    const body = req.body as {
      profileId?: string;
      answers?: QuestionnaireAnswers;
      allergyProfile?: AllergyProfile;
    };

    if (!body?.answers || !body?.allergyProfile) {
      res.status(400).json({ error: 'Données du questionnaire ou du profil allergique manquantes.' });
      return;
    }

    if (!body.allergyProfile.consentGiven) {
      res.status(400).json({
        error: 'Ton consentement explicite est requis avant le traitement de tes allergies.',
      });
      return;
    }

    const allergyProfile = sanitizeAllergyProfile(body.allergyProfile);
    const allPerfumes = getAllPerfumes();
    const allAllergens = getAllAllergens();

    // ÉTAPE (a) : Filtre déterministe AVANT toute IA
    const { allowed, excluded } = filterPerfumesSafely(allPerfumes, allergyProfile, allAllergens);

    if (allowed.length === 0) {
      res.json({
        profil: {
          titre: 'Tolérance extrême prioritaire',
          resume:
            'Tes critères de sécurité écartent actuellement toutes les formules du catalogue. Essaie d’ajuster un ingrédient personnalisé ou explore nos créations sans alcool et sans allergènes.',
          notes_cles: ['Squalane pur', 'Formules sans alcool'],
          atmosphere: 'Prudence maximale',
        },
        recommandations: [],
        ecartes: excluded,
        modePrudentActif: allergyProfile.unknownAllergies,
        avertissement: SAFETY_DISCLAIMER_FR,
      });
      return;
    }

    const userId = typeof body.profileId === 'string' && body.profileId.trim() ? body.profileId.trim() : null;
    const journal = userId ? getJournalEntries(userId) : [];
    const journalTrends = analyzeJournalTrends(journal, allPerfumes, allAllergens);
    const likedFamilies = Array.from(
      new Set(journal.filter((j) => j.avis === 'aimé' && j.perfume_famille).map((j) => j.perfume_famille!))
    );

    // ÉTAPE (b) : L'IA classe uniquement parmi les parfums déjà autorisés
    const aiResult = await generatePersonalizedRecommendations({
      answers: {
        souvenirVisuel: String(body.answers.souvenirVisuel || ''),
        famillesPreferees: Array.isArray(body.answers.famillesPreferees)
          ? body.answers.famillesPreferees
          : [],
        occasion: body.answers.occasion || 'quotidien',
        intensiteSouhaitee: body.answers.intensiteSouhaitee || 'présent',
        souvenirLibre: String(body.answers.souvenirLibre || '').slice(0, 400),
      },
      allowed,
      journalTrends,
      likedFamiliesFromJournal: likedFamilies,
    });

    // ÉTAPE (c) : Revérification stricte anti-erreur et anti-invention en code
    const verified = verifyAiRecommendations(aiResult.classement ?? [], allowed, 5);

    if (userId) {
      saveUserProfile({
        id: userId,
        familles_preferees: body.answers.famillesPreferees ?? [],
        intensite_souhaitee: body.answers.intensiteSouhaitee ?? 'présent',
        allergenes: allergyProfile,
        profil_ia: aiResult.profil,
      });
    }

    res.json({
      profil: aiResult.profil,
      recommandations: verified,
      ecartes: excluded,
      modePrudentActif: allergyProfile.unknownAllergies,
      avertissement: SAFETY_DISCLAIMER_FR,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de l'analyse olfactive par l'IA.";
    res.status(502).json({ error: message });
  }
});

// 4. "Parfum du souvenir"
app.post('/api/souvenir', async (req, res) => {
  try {
    const body = req.body as {
      memoryText?: string;
      allergyProfile?: AllergyProfile;
    };

    const memoryText = String(body?.memoryText || '').trim();
    if (memoryText.length < 3) {
      res.status(400).json({ error: 'Décris un souvenir d’au moins quelques mots.' });
      return;
    }

    const allergyProfile = sanitizeAllergyProfile(body?.allergyProfile);
    const { allowed, excluded } = filterPerfumesSafely(
      getAllPerfumes(),
      allergyProfile,
      getAllAllergens()
    );

    if (allowed.length === 0) {
      res.json({
        notes_deduites: [],
        ambiance_olfactive: 'Aucun parfum du catalogue ne respecte actuellement tous tes critères d’éviction.',
        recommandations: [],
        ecartes: excluded,
      });
      return;
    }

    const aiResult = await generateSouvenirRecommendations({
      memoryText: memoryText.slice(0, 450),
      allowed,
    });

    const verified = verifyAiRecommendations(aiResult.classement ?? [], allowed, 4);

    res.json({
      notes_deduites: Array.isArray(aiResult.notes_deduites) ? aiResult.notes_deduites : [],
      ambiance_olfactive: aiResult.ambiance_olfactive || '',
      recommandations: verified,
      ecartes: excluded,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur lors de la traduction du souvenir.';
    res.status(502).json({ error: message });
  }
});

// 5. "Jumeau plus doux"
app.post('/api/gentler-twin', (req, res) => {
  try {
    const body = req.body as {
      perfumeId?: number;
      allergyProfile?: AllergyProfile;
    };
    const perfumeId = Number(body?.perfumeId);
    const original = getPerfumeById(perfumeId);
    if (!original) {
      res.status(404).json({ error: 'Parfum de référence introuvable.' });
      return;
    }

    const allergyProfile = sanitizeAllergyProfile(body?.allergyProfile);
    const { allergenesDetectes, candidates } = findGentlerTwinsDeterministically(
      original,
      getAllPerfumes(),
      allergyProfile,
      getAllAllergens(),
      3
    );

    const jumeaux = candidates.map((c) => {
      const notesTxt =
        c.notesCommunes.length > 0
          ? `Il partage les notes de ${c.notesCommunes.slice(0, 3).join(', ')}`
          : `Il retrouve l’esprit ${c.perfume.famille_olfactive} de ${original.nom}`;
      const removedTxt =
        allergenesDetectes.length > 0
          ? `tout en évitant les allergènes détectés dans l’original.`
          : `avec une tolérance optimale.`;

      return {
        perfume: c.perfume,
        similarite: c.similarite,
        notesCommunes: c.notesCommunes,
        explication: `${notesTxt}, ${removedTxt}`,
        safetyStatus: c.safetyStatus,
        badgeText: c.badgeText,
      };
    });

    res.json({
      original,
      allergenesDetectesDansOriginal: allergenesDetectes,
      jumeaux,
    });
  } catch {
    res.status(500).json({ error: 'Impossible de calculer le jumeau plus doux.' });
  }
});

// 6. Recommandation selon la météo (Open-Meteo gratuite sans clé)
app.post('/api/weather-recommend', async (req, res) => {
  try {
    const body = req.body as {
      city?: string;
      allergyProfile?: AllergyProfile;
    };
    const city = String(body?.city || '').trim();
    if (city.length < 2 || city.length > 80) {
      res.status(400).json({ error: 'Saisis un nom de ville valide (ex. Lyon, Paris, Marseille).' });
      return;
    }

    const geoUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
    geoUrl.searchParams.set('name', city);
    geoUrl.searchParams.set('count', '1');
    geoUrl.searchParams.set('language', 'fr');
    geoUrl.searchParams.set('format', 'json');

    const geoRes = await fetch(geoUrl.toString(), { signal: AbortSignal.timeout(8000) });
    if (!geoRes.ok) {
      throw new Error('Service météo temporairement indisponible.');
    }
    const geoData = (await geoRes.json()) as {
      results?: Array<{ name: string; country?: string; latitude: number; longitude: number }>;
    };

    const place = geoData.results?.[0];
    if (!place) {
      res.status(404).json({ error: `Ville « ${city} » introuvable. Vérifie l’orthographe.` });
      return;
    }

    const forecastUrl = new URL('https://api.open-meteo.com/v1/forecast');
    forecastUrl.searchParams.set('latitude', String(place.latitude));
    forecastUrl.searchParams.set('longitude', String(place.longitude));
    forecastUrl.searchParams.set('current', 'temperature_2m,relative_humidity_2m,weather_code');
    forecastUrl.searchParams.set('timezone', 'auto');

    const weatherRes = await fetch(forecastUrl.toString(), { signal: AbortSignal.timeout(8000) });
    if (!weatherRes.ok) {
      throw new Error('Impossible de récupérer les données météorologiques actuelles.');
    }

    const weatherData = (await weatherRes.json()) as {
      current: { temperature_2m: number; relative_humidity_2m: number; weather_code: number };
    };

    const temp = Math.round(weatherData.current.temperature_2m);
    const humidity = Math.round(weatherData.current.relative_humidity_2m);
    const code = weatherData.current.weather_code;

    const isRainy = [51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code);
    let conditionLabel = 'Temps doux et équilibré';
    let targetFamilies: OlfactoryFamily[] = ['floral', 'boisé'];
    let targetSeason: 'été' | 'hiver' | 'printemps' | 'automne' = 'printemps';
    let conseilOlfactif =
      'Une température clémente permet aux fleurs délicates et aux bois légers de s’épanouir sans excès.';

    if (temp >= 23) {
      conditionLabel = 'Chaleur estivale';
      targetFamilies = ['frais', 'floral'];
      targetSeason = 'été';
      conseilOlfactif =
        'Avec cette chaleur, privilégie des sillages frais, aqueux et légers (intensité 1 à 2) qui restent confortables sur la peau.';
    } else if (temp <= 11) {
      conditionLabel = isRainy ? 'Froid humide' : 'Air frais ou hivernal';
      targetFamilies = ['boisé', 'oriental', 'gourmand'];
      targetSeason = 'hiver';
      conseilOlfactif =
        'Le temps froid retient mieux les matières chaudes : les bois crémeux, les résines douces et la vanille offrent un cocon durable.';
    } else if (isRainy) {
      conditionLabel = 'Temps pluvieux';
      targetFamilies = ['frais', 'boisé'];
      targetSeason = 'automne';
      conseilOlfactif =
        'L’air humide amplifie les notes minérales, vertes et d’iris boisé avec une belle élégance.';
    }

    const allergyProfile = sanitizeAllergyProfile(body?.allergyProfile);
    const { allowed, excluded } = filterPerfumesSafely(
      getAllPerfumes(),
      allergyProfile,
      getAllAllergens()
    );

    const scored: PerfumeRecommendationItem[] = allowed
      .map((ev) => {
        const p = ev.perfume;
        let score = ev.safetyStatus === 'SAFE_VERIFIED' ? 60 : 40;
        if (targetFamilies.includes(p.famille_olfactive)) score += 20;
        if (p.saisons.includes(targetSeason)) score += 12;
        if (temp >= 23 && p.intensite <= 2) score += 8;
        if (temp <= 11 && p.intensite >= 3) score += 8;

        return {
          perfume: p,
          score: Math.min(98, score),
          explication:
            temp >= 23
              ? `Idéal à ${temp} °C grâce à son sillage léger (${p.famille_olfactive}) et son respect de tes tolérances.`
              : temp <= 11
                ? `Parfait par ${temp} °C : sa structure ${p.famille_olfactive} enveloppe la peau par temps froid.`
                : `Accord équilibré pour ${temp} °C entre fraîcheur et tenue ${p.famille_olfactive}.`,
          safetyStatus: (ev.safetyStatus === 'SAFE_VERIFIED'
            ? 'SAFE_VERIFIED'
            : 'INCOMPLETE_WARNING') as 'SAFE_VERIFIED' | 'INCOMPLETE_WARNING',
          badgeText: ev.badgeText,
          verifiedIngredientsCount: p.ingredients.length,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    res.json({
      ville: `${place.name}${place.country ? `, ${place.country}` : ''}`,
      temperature: temp,
      humidite: humidity,
      conditionLabel,
      conseilOlfactif,
      recommandations: scored,
      ecartesCount: excluded.length,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur lors de la consultation météo.';
    res.status(502).json({ error: message });
  }
});

// 7. Mode Cadeau
app.post('/api/gift', async (req, res) => {
  try {
    const body = req.body as Partial<GiftRequest>;
    const budgetMax = Math.max(50, Math.min(300, Number(body?.budgetMax) || 140));
    const allergyProfile = sanitizeAllergyProfile(body?.allergyProfile);

    // Filtre code allergènes + filtre budget
    const { allowed, excluded } = filterPerfumesSafely(
      getAllPerfumes(),
      allergyProfile,
      getAllAllergens()
    );

    const withinBudget = allowed.filter((ev) => ev.perfume.prix_eur <= budgetMax);
    if (withinBudget.length === 0) {
      res.json({
        conseilCadeau:
          'Aucun parfum ne correspond à la fois à ce budget et à toutes les exclusions demandées. Essaie d’augmenter légèrement le budget maximal.',
        recommandations: [],
        ecartes: excluded,
      });
      return;
    }

    const aiResult = await generateGiftRecommendations({
      gift: {
        personnalite: String(body?.personnalite || 'Douce et attentive').slice(0, 200),
        famillesAimees: Array.isArray(body?.famillesAimees) ? body.famillesAimees : ['floral'],
        occasion: String(body?.occasion || 'Cadeau').slice(0, 100),
        budgetMax,
      },
      allowed: withinBudget,
    });

    const verified = verifyAiRecommendations(aiResult.classement ?? [], withinBudget, 4);

    res.json({
      conseilCadeau: aiResult.conseilCadeau,
      recommandations: verified,
      ecartes: excluded,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur lors de la recherche du cadeau.';
    res.status(502).json({ error: message });
  }
});

// 8. Journal Olfactif
app.get('/api/journal/:userId', (req, res) => {
  const userId = String(req.params.userId || '').trim();
  if (!userId || userId.length > 80) {
    res.status(400).json({ error: 'Identifiant utilisateur invalide.' });
    return;
  }
  const entries = getJournalEntries(userId);
  const trends = analyzeJournalTrends(entries, getAllPerfumes(), getAllAllergens());
  res.json({ entries, trends });
});

app.post('/api/journal', (req, res) => {
  const body = req.body as {
    userId?: string;
    perfumeId?: number;
    avis?: JournalAvis;
    reaction?: JournalReaction;
    note?: string;
  };

  const userId = String(body?.userId || '').trim();
  const perfumeId = Number(body?.perfumeId);
  const validAvis = new Set<JournalAvis>(['aimé', 'neutre', 'pas aimé']);
  const validReactions = new Set<JournalReaction>(['aucune', 'rougeur', 'mal de tête', 'autre']);

  if (!userId || !Number.isInteger(perfumeId) || !getPerfumeById(perfumeId)) {
    res.status(400).json({ error: 'Parfum ou utilisateur invalide.' });
    return;
  }

  const avis: JournalAvis = validAvis.has(body.avis as JournalAvis) ? body.avis! : 'neutre';
  const reaction: JournalReaction = validReactions.has(body.reaction as JournalReaction)
    ? body.reaction!
    : 'aucune';

  const entry = addJournalEntry({
    user_id: userId,
    perfume_id: perfumeId,
    avis,
    reaction,
    note: String(body.note || '').slice(0, 400),
  });

  const entries = getJournalEntries(userId);
  const trends = analyzeJournalTrends(entries, getAllPerfumes(), getAllAllergens());

  res.status(201).json({ entry, entries, trends });
});

app.delete('/api/journal/:entryId', (req, res) => {
  const entryId = Number(req.params.entryId);
  const userId = String(req.query.userId || '').trim();
  if (!Number.isInteger(entryId) || !userId) {
    res.status(400).json({ error: 'Paramètres invalides.' });
    return;
  }
  const removed = deleteJournalEntry(entryId, userId);
  if (!removed) {
    res.status(404).json({ error: 'Entrée introuvable.' });
    return;
  }
  const entries = getJournalEntries(userId);
  const trends = analyzeJournalTrends(entries, getAllPerfumes(), getAllAllergens());
  res.json({ entries, trends });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Serveur SILLAGE démarré sur http://localhost:${PORT}`);
  });
}

startServer();
