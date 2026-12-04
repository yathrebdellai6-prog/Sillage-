import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  AllergyProfile,
  JournalAvis,
  JournalEntry,
  JournalReaction,
  JournalTrend,
  Perfume,
} from '../../shared/types.ts';

interface JournalViewProps {
  profileId: string;
  perfumes: Perfume[];
  allergyProfile: AllergyProfile;
  entries: JournalEntry[];
  trends: JournalTrend[];
  initialPerfumeId?: number | null;
  onJournalUpdated: (entries: JournalEntry[], trends: JournalTrend[]) => void;
  onAddSuspectedIngredient: (ingredient: string) => void;
  onDeleteAllUserData: () => Promise<void>;
}

export function JournalView({
  profileId,
  perfumes,
  allergyProfile,
  entries,
  trends,
  initialPerfumeId,
  onJournalUpdated,
  onAddSuspectedIngredient,
  onDeleteAllUserData,
}: JournalViewProps) {
  const [perfumeId, setPerfumeId] = useState<number>(
    initialPerfumeId ?? perfumes[0]?.id ?? 1
  );
  const [avis, setAvis] = useState<JournalAvis>('aimé');
  const [reaction, setReaction] = useState<JournalReaction>('aucune');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);

  useEffect(() => {
    if (initialPerfumeId) {
      setPerfumeId(initialPerfumeId);
    }
  }, [initialPerfumeId]);

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: profileId,
          perfumeId,
          avis,
          reaction,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur lors de l’enregistrement.');
      onJournalUpdated(data.entries, data.trends);
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inattendue.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (entryId: number) => {
    try {
      const res = await fetch(
        `/api/journal/${entryId}?userId=${encodeURIComponent(profileId)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (res.ok) {
        onJournalUpdated(data.entries, data.trends);
      }
    } catch {
      // Ignorer silencieusement
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div>
        <p className="text-xs font-semibold text-[#B08A42] mb-1">
          Journal olfactif
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1E181B] mb-2">
          Suis tes essais et repère ce que ta peau tolère
        </h1>
        <p className="text-sm text-[#5F5459] max-w-2xl">
          Chaque retour affine tes prochaines recommandations et permet de détecter automatiquement les ingrédients récurrents en cas d’inconfort.
        </p>
      </div>

      {/* Tendances détectées à partir des réactions */}
      {trends.length > 0 && (
        <div className="bg-[#FDF3E3] border border-[#E7C286] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-[#8A4D09]">
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-semibold text-[#1E181B]">
              Tendances détectées dans ton journal
            </h2>
          </div>

          <div className="space-y-3">
            {trends.map((trend) => {
              const alreadyExcluded =
                allergyProfile.customIngredients.some(
                  (c) => c.toLowerCase() === trend.suggestionAjout.toLowerCase()
                ) ||
                allergyProfile.selectedFamilies.includes(
                  trend.suggestionAjout as 'musc' | 'agrumes' | 'noix' | 'alcool'
                );

              return (
                <div
                  key={trend.ingredientOuFamille}
                  className="bg-white/85 border border-[#E7C286]/70 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <p className="text-sm text-[#332B2F]">{trend.message}</p>
                  {!alreadyExcluded ? (
                    <button
                      type="button"
                      onClick={() => onAddSuspectedIngredient(trend.suggestionAjout)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4A1942] text-white text-xs font-medium hover:bg-[#3B1234] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Éviter « {trend.suggestionAjout} »</span>
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-[#1D5B2B] whitespace-nowrap">
                      Déjà exclu de tes recommandations
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Formulaire d'ajout */}
        <form
          onSubmit={handleAddEntry}
          className="lg:col-span-5 bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-serif text-2xl font-semibold text-[#1E181B]">
            Noter un parfum testé
          </h2>

          <div>
            <label
              htmlFor="journal-perfume"
              className="block text-xs font-semibold text-[#1E181B] mb-1.5"
            >
              Parfum testé
            </label>
            <select
              id="journal-perfume"
              value={perfumeId}
              onChange={(e) => setPerfumeId(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D8CBB8] bg-white text-sm text-[#1E181B] focus:outline-none focus:border-[#4A1942]"
            >
              {perfumes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom} — {p.marque}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#1E181B] mb-1.5">
              Ton avis olfactif
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['aimé', 'neutre', 'pas aimé'] as JournalAvis[]).map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => setAvis(choice)}
                  aria-pressed={avis === choice}
                  className={`py-2 px-2 rounded-lg border text-xs font-medium capitalize transition-colors min-h-[40px] ${
                    avis === choice
                      ? 'border-[#4A1942] bg-[#4A1942] text-white'
                      : 'border-[#D8CBB8] bg-white text-[#1E181B] hover:bg-[#F3EDE3]'
                  }`}
                >
                  {choice}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#1E181B] mb-1.5">
              Réaction physique ou cutanée
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                ['aucune', 'rougeur', 'mal de tête', 'autre'] as JournalReaction[]
              ).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReaction(r)}
                  aria-pressed={reaction === r}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-medium capitalize transition-colors min-h-[40px] ${
                    reaction === r
                      ? 'border-[#4A1942] bg-[#4A1942]/10 text-[#4A1942] font-semibold'
                      : 'border-[#D8CBB8] bg-white text-[#1E181B] hover:bg-[#F3EDE3]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="journal-note"
              className="block text-xs font-semibold text-[#1E181B] mb-1.5"
            >
              Note personnelle (optionnel)
            </label>
            <textarea
              id="journal-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tenue sur le poignet, ressenti après 2 heures..."
              className="w-full rounded-lg border border-[#D8CBB8] bg-white p-3 text-sm text-[#1E181B] focus:outline-none focus:border-[#4A1942]"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#9E2A2B]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#4A1942] text-white text-sm font-medium hover:bg-[#3B1234] disabled:opacity-40 transition-colors min-h-[44px]"
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Enregistrement...' : 'Ajouter au journal'}</span>
          </button>
        </form>

        {/* Historique */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#1E181B]">
            Historique de tes essais ({entries.length})
          </h2>

          {entries.length === 0 ? (
            <div className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-8 text-center text-sm text-[#5F5459]">
              Aucun essai enregistré pour le moment. Note un premier parfum pour commencer ton suivi de tolérance.
            </div>
          ) : (
            <div className="space-y-3">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-[#FFFDF9] border border-[#E6DDD0] rounded-xl p-4 sm:p-5 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5F5459]">
                      <span className="font-semibold text-sm text-[#1E181B]">
                        {entry.perfume_nom}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.perfume_marque}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(entry.date).toLocaleDateString('fr-FR')}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium text-[#4A1942] capitalize">
                        Avis : {entry.avis}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          entry.reaction === 'aucune'
                            ? 'text-[#1D5B2B] font-medium'
                            : 'text-[#9E2A2B] font-semibold'
                        }
                      >
                        Réaction : {entry.reaction}
                      </span>
                    </div>
                    {entry.note && (
                      <p className="text-sm text-[#332B2F] pt-1">{entry.note}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteEntry(entry.id)}
                    aria-label={`Supprimer l’essai de ${entry.perfume_nom}`}
                    className="p-2 rounded-lg text-[#7D6E75] hover:text-[#9E2A2B] hover:bg-[#FDF2F2] transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Bouton Vie privée : Supprimer toutes mes données */}
          <div className="pt-4 border-t border-[#E6DDD0]">
            {!confirmDeleteAll ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteAll(true)}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#8A2E2B] hover:underline underline-offset-4"
              >
                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                <span>Supprimer toutes mes données (profil, allergies et journal)</span>
              </button>
            ) : (
              <div className="p-4 rounded-xl border border-[#B94A48]/40 bg-[#FDF2F2] flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-[#842029]">
                  Confirmer la suppression définitive de ton profil et de ton journal ?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAll(false)}
                    className="px-3 py-1.5 rounded-lg border border-[#D8CBB8] bg-white text-xs font-medium text-[#1E181B]"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteAllUserData();
                      setConfirmDeleteAll(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#9E2A2B] text-white text-xs font-medium hover:bg-[#7D2021]"
                  >
                    Tout supprimer
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
