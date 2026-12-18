import { createEmptyDatabase } from '../data/seed.js';
import { normalizeSettings } from '../lib/settings.js';

export const DB_KEY = 'foyerpulse.database.v2';
export const SESSION_KEY = 'foyerpulse.session.v1';
// Jeton de session serveur : garde la connexion active si le cookie n'est pas renvoyé.
export const TOKEN_KEY = 'foyerpulse.sessionToken.v1';
export const CART_KEY = 'foyerpulse.cart.v1';
export const NAV_KEY = 'foyerpulse.admin.nav.v1';

function clone(value) {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

export function saveDatabase(db) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch (error) {
    console.warn('Impossible de sauvegarder la base locale.', error);
  }
}

export function loadDatabase() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 2 && Array.isArray(parsed.users)) {
        return { ...parsed, settings: normalizeSettings(parsed.settings) };
      }
    }
  } catch (error) {
    console.warn('Base locale illisible, réinitialisation.', error);
  }
  const empty = createEmptyDatabase();
  saveDatabase(empty);
  return empty;
}

export function resetDatabase() {
  const empty = createEmptyDatabase();
  saveDatabase(empty);
  return empty;
}

export function freshDatabase() {
  return clone(createEmptyDatabase());
}
