import { GoogleGenAI, Type } from '@google/genai';
import type {
  AiOlfactoryProfile,
  EvaluatedPerfume,
  GiftRequest,
  JournalTrend,
  QuestionnaireAnswers,
} from '../shared/types.ts';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function cleanJsonString(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

/**
 * Helper générique d'appel IA structuré en JSON strict.
 * Utilise le SDK @google/genai côté serveur (ou Anthropic si ANTHROPIC_API_KEY est configurée seule).
 */
async function callStructuredAi<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  geminiSchema: Record<string, unknown>;
}): Promise<T> {
  const gemini = getGeminiClient();

  if (gemini) {
    const response = await gemini.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: params.userPrompt,
      config: {
        systemInstruction: params.systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: params.geminiSchema,
      },
    });

    const text = cleanJsonString(response.text ?? '');
    if (!text) {
      throw new Error("L'assistant olfactif n'a renvoyé aucune réponse.");
    }
    return JSON.parse(text) as T;
  }

  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (anthropicKey) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1500,
        system: `${params.systemInstruction}\nRéponds UNIQUEMENT avec un objet JSON valide sans texte ni markdown autour.`,
        messages: [{ role: 'user', content: params.userPrompt }],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Erreur API IA (${res.status}): ${errBody}`);
    }
    const data = (await res.json()) as { content?: Array<{ text?: string }> };
    const text = cleanJsonString(data.content?.[0]?.text ?? '');
    if (!text) {
      throw new Error("L'assistant olfactif n'a renvoyé aucune réponse.");
    }
    return JSON.parse(text) as T;
  }

  throw new Error(
    "Clé API IA manquante côté serveur. Configure GEMINI_API_KEY dans les secrets pour activer l'analyse olfactive."
  );
}

function serializeSafeCatalogForAi(allowed: EvaluatedPerfume[]) {
  return allowed.map((ev) => ({
    perfume_id: ev.perfume.id,
    nom: ev.perfume.nom,
    marque: ev.perfume.marque,
    famille: ev.perfume.famille_olfactive,
    notes: [
      ...ev.perfume.notes_tete,
      ...ev.perfume.notes_coeur,
      ...ev.perfume.notes_fond,
    ],
    intensite: ev.perfume.intensite,
    saisons: ev.perfume.saisons,
    occasions: ev.perfume.occasions,
    composition_complete: ev.perfume.ingredients_complets,
    prix_eur: ev.perfume.prix_eur,
    description: ev.perfume.description_courte,
  }));
}

export async function generatePersonalizedRecommendations(params: {
  answers: QuestionnaireAnswers;
  allowed: EvaluatedPerfume[];
  journalTrends: JournalTrend[];
  likedFamiliesFromJournal: string[];
}): Promise<{
  profil: AiOlfactoryProfile;
  classement: Array<{ perfume_id: number; score: number; explication: string }>;
}> {
  const safeCatalog = serializeSafeCatalogForAi(params.allowed);

  const systemInstruction = `Tu es le nez conseil de SILLAGE, maison de parfumerie attentive aux peaux sensibles.
RÈGLES STRICTES :
1. Tu reçois UNIQUEMENT des parfums déjà validés par le filtre anti-allergie. Tu ne dois JAMAIS inventer un perfume_id absent de la liste fournie.
2. Privilégie en priorité les parfums dont composition_complete est true.
3. Rédige tout en français élégant, chaleureux et clair (tutoiement doux).
4. Chaque explication doit faire UNE phrase claire mentionnant les goûts de l'utilisateur et le respect de ses tolérances (sans promettre une innocuité médicale absolue si composition_complete est false).
5. Réponds uniquement selon le schéma JSON demandé.`;

  const userPrompt = JSON.stringify({
    preferences_anonymisees: {
      souvenir_sensoriel_choisi: params.answers.souvenirVisuel,
      familles_preferees: params.answers.famillesPreferees,
      occasion: params.answers.occasion,
      intensite_souhaitee: params.answers.intensiteSouhaitee,
      souvenir_ou_ambiance_libre: params.answers.souvenirLibre || 'Non précisé',
      tendances_journal_reactions: params.journalTrends.map((t) => t.message),
      familles_aimees_journal: params.likedFamiliesFromJournal,
    },
    parfums_autorises: safeCatalog,
    instruction:
      'Construis un profil olfactif personnalisé et classe jusqu’à 5 parfums parmi parfums_autorises du meilleur score (0-100) au moins élevé.',
  });

  return callStructuredAi({
    systemInstruction,
    userPrompt,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        profil: {
          type: Type.OBJECT,
          properties: {
            titre: { type: Type.STRING, description: 'Titre poétique du profil olfactif en 3 à 5 mots.' },
            resume: { type: Type.STRING, description: 'Portrait olfactif en 2 phrases max.' },
            notes_cles: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '4 à 5 notes olfactives clés.',
            },
            atmosphere: { type: Type.STRING, description: 'Ambiance évocatrice courte.' },
          },
          required: ['titre', 'resume', 'notes_cles', 'atmosphere'],
        },
        classement: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              perfume_id: { type: Type.INTEGER },
              score: { type: Type.INTEGER },
              explication: { type: Type.STRING },
            },
            required: ['perfume_id', 'score', 'explication'],
          },
        },
      },
      required: ['profil', 'classement'],
    },
  });
}

export async function generateSouvenirRecommendations(params: {
  memoryText: string;
  allowed: EvaluatedPerfume[];
}): Promise<{
  notes_deduites: string[];
  ambiance_olfactive: string;
  classement: Array<{ perfume_id: number; score: number; explication: string }>;
}> {
  const safeCatalog = serializeSafeCatalogForAi(params.allowed);

  const systemInstruction = `Tu es un parfumeur narratif pour SILLAGE.
Traduis un souvenir décrit en français en notes olfactives concrètes, puis sélectionne jusqu'à 4 parfums EXCLUSIVEMENT parmi la liste parfums_autorises.
Ne choisis jamais un perfume_id absent de la liste.`;

  const userPrompt = JSON.stringify({
    souvenir_utilisateur: params.memoryText,
    parfums_autorises: safeCatalog,
  });

  return callStructuredAi({
    systemInstruction,
    userPrompt,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        notes_deduites: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '4 à 6 notes olfactives traduites du souvenir.',
        },
        ambiance_olfactive: {
          type: Type.STRING,
          description: 'Description sensible en 1 à 2 phrases du paysage olfactif du souvenir.',
        },
        classement: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              perfume_id: { type: Type.INTEGER },
              score: { type: Type.INTEGER },
              explication: { type: Type.STRING },
            },
            required: ['perfume_id', 'score', 'explication'],
          },
        },
      },
      required: ['notes_deduites', 'ambiance_olfactive', 'classement'],
    },
  });
}

export async function generateGiftRecommendations(params: {
  gift: Omit<GiftRequest, 'allergyProfile'>;
  allowed: EvaluatedPerfume[];
}): Promise<{
  conseilCadeau: string;
  classement: Array<{ perfume_id: number; score: number; explication: string }>;
}> {
  const safeCatalog = serializeSafeCatalogForAi(params.allowed);

  const systemInstruction = `Tu es conseiller cadeaux chez SILLAGE.
Tu sélectionnes des parfums sûrs pour offrir à un proche, en privilégiant des compositions complètes et sans allergènes détectés.
Utilise EXCLUSIVEMENT les perfume_id fournis dans parfums_autorises.`;

  const userPrompt = JSON.stringify({
    destinataire_anonymise: {
      personnalite: params.gift.personnalite,
      familles_aimees: params.gift.famillesAimees,
      occasion: params.gift.occasion,
      budget_max_eur: params.gift.budgetMax,
    },
    parfums_autorises: safeCatalog,
  });

  return callStructuredAi({
    systemInstruction,
    userPrompt,
    geminiSchema: {
      type: Type.OBJECT,
      properties: {
        conseilCadeau: {
          type: Type.STRING,
          description: 'Conseil court et bienveillant en français pour offrir ce parfum sereinement.',
        },
        classement: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              perfume_id: { type: Type.INTEGER },
              score: { type: Type.INTEGER },
              explication: { type: Type.STRING },
            },
            required: ['perfume_id', 'score', 'explication'],
          },
        },
      },
      required: ['conseilCadeau', 'classement'],
    },
  });
}
