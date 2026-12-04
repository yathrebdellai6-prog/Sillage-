import Database from 'better-sqlite3';
import path from 'path';
import type {
  Allergen,
  AllergyProfile,
  JournalEntry,
  OlfactoryFamily,
  Perfume,
} from '../shared/types.ts';
import { FICTIONAL_PERFUMES, OFFICIAL_EU_ALLERGENS } from './seedData.ts';

const DB_PATH = path.resolve(process.cwd(), 'sillage.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/**
 * Initialise les tables SQLite et peuple la base si elle est vide.
 */
export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS perfumes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      marque TEXT NOT NULL,
      famille_olfactive TEXT NOT NULL,
      notes_tete TEXT NOT NULL,
      notes_coeur TEXT NOT NULL,
      notes_fond TEXT NOT NULL,
      ingredients TEXT NOT NULL,
      intensite INTEGER NOT NULL,
      saisons TEXT NOT NULL,
      occasions TEXT NOT NULL,
      ingredients_complets INTEGER NOT NULL DEFAULT 1,
      prix_eur INTEGER NOT NULL DEFAULT 95,
      description_courte TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS allergens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL UNIQUE,
      synonymes TEXT NOT NULL,
      famille TEXT NOT NULL,
      est_officiel_ue INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS users_profiles (
      id TEXT PRIMARY KEY,
      familles_preferees TEXT NOT NULL,
      intensite_souhaitee TEXT NOT NULL,
      allergenes TEXT NOT NULL,
      profil_ia TEXT,
      cree_le TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS journal (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      perfume_id INTEGER NOT NULL,
      avis TEXT NOT NULL,
      reaction TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      FOREIGN KEY (perfume_id) REFERENCES perfumes(id) ON DELETE CASCADE
    );
  `);

  const allergenCount = (db.prepare('SELECT COUNT(*) as count FROM allergens').get() as { count: number }).count;
  if (allergenCount === 0) {
    const insertAllergen = db.prepare(`
      INSERT INTO allergens (nom, synonymes, famille, est_officiel_ue)
      VALUES (?, ?, ?, ?)
    `);
    const insertManyAllergens = db.transaction((items: typeof OFFICIAL_EU_ALLERGENS) => {
      for (const item of items) {
        insertAllergen.run(
          item.nom,
          JSON.stringify(item.synonymes),
          item.famille,
          item.est_officiel_ue ? 1 : 0
        );
      }
    });
    insertManyAllergens(OFFICIAL_EU_ALLERGENS);
  }

  const perfumeCount = (db.prepare('SELECT COUNT(*) as count FROM perfumes').get() as { count: number }).count;
  if (perfumeCount === 0) {
    const insertPerfume = db.prepare(`
      INSERT INTO perfumes (
        nom, marque, famille_olfactive, notes_tete, notes_coeur, notes_fond,
        ingredients, intensite, saisons, occasions, ingredients_complets, prix_eur, description_courte
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertManyPerfumes = db.transaction((items: typeof FICTIONAL_PERFUMES) => {
      for (const p of items) {
        insertPerfume.run(
          p.nom,
          p.marque,
          p.famille_olfactive,
          JSON.stringify(p.notes_tete),
          JSON.stringify(p.notes_coeur),
          JSON.stringify(p.notes_fond),
          JSON.stringify(p.ingredients),
          p.intensite,
          JSON.stringify(p.saisons),
          JSON.stringify(p.occasions),
          p.ingredients_complets ? 1 : 0,
          p.prix_eur,
          p.description_courte
        );
      }
    });
    insertManyPerfumes(FICTIONAL_PERFUMES);
  }
}

interface PerfumeRow {
  id: number;
  nom: string;
  marque: string;
  famille_olfactive: string;
  notes_tete: string;
  notes_coeur: string;
  notes_fond: string;
  ingredients: string;
  intensite: number;
  saisons: string;
  occasions: string;
  ingredients_complets: number;
  prix_eur: number;
  description_courte: string;
}

function mapPerfumeRow(row: PerfumeRow): Perfume {
  return {
    id: row.id,
    nom: row.nom,
    marque: row.marque,
    famille_olfactive: row.famille_olfactive as OlfactoryFamily,
    notes_tete: JSON.parse(row.notes_tete),
    notes_coeur: JSON.parse(row.notes_coeur),
    notes_fond: JSON.parse(row.notes_fond),
    ingredients: JSON.parse(row.ingredients),
    intensite: row.intensite as 1 | 2 | 3 | 4 | 5,
    saisons: JSON.parse(row.saisons),
    occasions: JSON.parse(row.occasions),
    ingredients_complets: Boolean(row.ingredients_complets),
    prix_eur: row.prix_eur,
    description_courte: row.description_courte,
  };
}

export function getAllPerfumes(): Perfume[] {
  const rows = db.prepare('SELECT * FROM perfumes ORDER BY id ASC').all() as PerfumeRow[];
  return rows.map(mapPerfumeRow);
}

export function getPerfumeById(id: number): Perfume | undefined {
  const row = db.prepare('SELECT * FROM perfumes WHERE id = ?').get(id) as PerfumeRow | undefined;
  return row ? mapPerfumeRow(row) : undefined;
}

export function getAllAllergens(): Allergen[] {
  const rows = db.prepare('SELECT * FROM allergens ORDER BY id ASC').all() as Array<{
    id: number;
    nom: string;
    synonymes: string;
    famille: string;
    est_officiel_ue: number;
  }>;
  return rows.map((r) => ({
    id: r.id,
    nom: r.nom,
    synonymes: JSON.parse(r.synonymes),
    famille: r.famille,
    est_officiel_ue: Boolean(r.est_officiel_ue),
  }));
}

export function saveUserProfile(params: {
  id: string;
  familles_preferees: OlfactoryFamily[];
  intensite_souhaitee: string;
  allergenes: AllergyProfile;
  profil_ia: unknown;
}): void {
  db.prepare(`
    INSERT INTO users_profiles (id, familles_preferees, intensite_souhaitee, allergenes, profil_ia, cree_le)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      familles_preferees = excluded.familles_preferees,
      intensite_souhaitee = excluded.intensite_souhaitee,
      allergenes = excluded.allergenes,
      profil_ia = excluded.profil_ia
  `).run(
    params.id,
    JSON.stringify(params.familles_preferees),
    params.intensite_souhaitee,
    JSON.stringify(params.allergenes),
    params.profil_ia ? JSON.stringify(params.profil_ia) : null,
    new Date().toISOString()
  );
}

export function getUserProfile(id: string): {
  id: string;
  familles_preferees: OlfactoryFamily[];
  intensite_souhaitee: string;
  allergenes: AllergyProfile;
  profil_ia: unknown;
  cree_le: string;
} | null {
  const row = db.prepare('SELECT * FROM users_profiles WHERE id = ?').get(id) as
    | {
        id: string;
        familles_preferees: string;
        intensite_souhaitee: string;
        allergenes: string;
        profil_ia: string | null;
        cree_le: string;
      }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    familles_preferees: JSON.parse(row.familles_preferees),
    intensite_souhaitee: row.intensite_souhaitee,
    allergenes: JSON.parse(row.allergenes),
    profil_ia: row.profil_ia ? JSON.parse(row.profil_ia) : null,
    cree_le: row.cree_le,
  };
}

export function deleteAllUserData(userId: string): void {
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM journal WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM users_profiles WHERE id = ?').run(userId);
  });
  tx();
}

export function getJournalEntries(userId: string): JournalEntry[] {
  const rows = db
    .prepare(`
      SELECT j.*, p.nom as perfume_nom, p.marque as perfume_marque, p.famille_olfactive as perfume_famille
      FROM journal j
      JOIN perfumes p ON p.id = j.perfume_id
      WHERE j.user_id = ?
      ORDER BY j.date DESC, j.id DESC
    `)
    .all(userId) as Array<{
    id: number;
    user_id: string;
    perfume_id: number;
    avis: JournalEntry['avis'];
    reaction: JournalEntry['reaction'];
    note: string;
    date: string;
    perfume_nom: string;
    perfume_marque: string;
    perfume_famille: OlfactoryFamily;
  }>;
  return rows;
}

export function addJournalEntry(entry: {
  user_id: string;
  perfume_id: number;
  avis: JournalEntry['avis'];
  reaction: JournalEntry['reaction'];
  note: string;
}): JournalEntry {
  const date = new Date().toISOString();
  const result = db
    .prepare(`
      INSERT INTO journal (user_id, perfume_id, avis, reaction, note, date)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(entry.user_id, entry.perfume_id, entry.avis, entry.reaction, entry.note, date);

  const created = db
    .prepare(`
      SELECT j.*, p.nom as perfume_nom, p.marque as perfume_marque, p.famille_olfactive as perfume_famille
      FROM journal j
      JOIN perfumes p ON p.id = j.perfume_id
      WHERE j.id = ?
    `)
    .get(result.lastInsertRowid) as JournalEntry;
  return created;
}

export function deleteJournalEntry(entryId: number, userId: string): boolean {
  const res = db.prepare('DELETE FROM journal WHERE id = ? AND user_id = ?').run(entryId, userId);
  return res.changes > 0;
}
