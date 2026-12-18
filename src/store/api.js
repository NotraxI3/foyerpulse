// Liaison du site avec l'API PHP/MariaDB.
// Tant que `apiUrl` est vide dans config.json, le site fonctionne en mode local
// (données dans le navigateur) : c'est le mode utilisé par l'aperçu Craft Anything.
// Sur ton serveur, indique l'adresse de api.php, par exemple "/backend/api.php".

import { TOKEN_KEY } from './db.js';

export const COLLECTIONS = [
  'users',
  'products',
  'orders',
  'activities',
  'registrations',
  'memberships',
  'news',
  'budget',
];

let apiUrl = '';
let apiError = '';

// L'API renvoie un jeton de session lors de la première ouverture. On le
// renvoie à chaque appel : ainsi la connexion tient même si le navigateur ne
// transmet pas le cookie (site et API sur des domaines différents, etc.).
let sessionToken = '';
try {
  sessionToken = localStorage.getItem(TOKEN_KEY) || '';
} catch {
  /* stockage indisponible */
}

export function setSessionToken(token) {
  sessionToken = typeof token === 'string' ? token : '';
  try {
    if (sessionToken) localStorage.setItem(TOKEN_KEY, sessionToken);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* stockage indisponible */
  }
}

function resolveApiUrl(raw, configUrl) {
  const value = String(raw || '').trim();
  if (!value) return '';
  // URL absolue (https://...) : on la garde telle quelle.
  if (/^https?:\/\//i.test(value)) return value.replace(/\/$/, '');
  // Chemin absolu depuis la racine du domaine (/backend/api.php) : tel quel.
  if (value.startsWith('/')) return value.replace(/\/$/, '');
  // Chemin relatif (backend/api.php) : on le résout par rapport au fichier config.json trouvé.
  try {
    const base = new URL(configUrl, window.location.href);
    return new URL(value, base).toString().replace(/\/$/, '');
  } catch {
    return value.replace(/\/$/, '');
  }
}

export async function loadApiConfig() {
  // On essaie plusieurs emplacements : selon la page (route directe ou sous-dossier),
  // le fichier config.json peut être à côté de la page ou à la racine du site.
  const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
  const candidates = [
    `${base}config.json`,
    './config.json',
    '../config.json',
    '/config.json',
  ];
  const tried = [...new Set(candidates)];
  for (const url of tried) {
    try {
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) continue;
      const config = await response.json();
      if (config && typeof config === 'object' && !Array.isArray(config)) {
        apiUrl = resolveApiUrl(config?.apiUrl, url);
        apiError = '';
        return { apiUrl };
      }
    } catch {
      /* on essaie l'emplacement suivant */
    }
  }
  apiUrl = '';
  return { apiUrl: '' };
}

export function hasApi() {
  return Boolean(apiUrl);
}

async function call(action, payload = {}) {
  if (!apiUrl) throw new Error('Aucune API configurée.');
  const separator = apiUrl.includes('?') ? '&' : '?';
  const headers = { 'Content-Type': 'application/json' };
  if (sessionToken) headers['X-FoyerPulse-Session'] = sessionToken;
  let response;
  try {
    response = await fetch(`${apiUrl}${separator}action=${encodeURIComponent(action)}`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify(payload),
    });
  } catch (networkError) {
    const err = new Error('Impossible de joindre le serveur (API introuvable ou réseau). Vérifie que le dossier backend/ est bien sur le serveur et que config.json pointe vers api.php.');
    err.kind = 'network';
    throw err;
  }
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    // Réponse non-JSON : souvent le fichier PHP servi tel quel (aperçu statique)
    // ou PHP non activé sur l'hébergement. On signale "pas de backend" pour
    // permettre le mode local en aperçu, sans confondre avec une vraie erreur BDD.
    const looksLikePhp = text.trimStart().startsWith('<?php') || text.includes('FoyerPulse — API PHP');
    const err = new Error(
      looksLikePhp
        ? "Le serveur ne fait pas tourner PHP (le fichier api.php est renvoyé tel quel). Installe le site sur un hébergement PHP/MariaDB."
        : 'Le serveur a répondu, mais pas au format attendu. Vérifie que PHP est bien activé sur ton hébergement et que backend/api.php est accessible.'
    );
    err.kind = looksLikePhp ? 'no_php' : 'server';
    throw err;
  }
  if (!response.ok || data?.ok === false) {
    const err = new Error(data?.error || `Erreur du serveur (${response.status}).`);
    err.kind = 'server';
    throw err;
  }
  if (typeof data?.sessionToken === 'string' && data.sessionToken && data.sessionToken !== sessionToken) {
    setSessionToken(data.sessionToken);
  }
  return data;
}

export const api = {
  bootstrap: () => call('bootstrap'),
  login: (email, password) => call('login', { email, password }),
  register: (payload) => call('register', payload),
  setup: (payload) => call('setup', payload),
  logout: async () => {
    try {
      await call('logout');
    } catch {
      /* déconnexion locale même si le serveur est momentanément absent */
    }
    setSessionToken('');
    return null;
  },
  createUser: (payload) => call('create_user', payload),
  saveProduct: (payload) => call('save_product', payload),
  deleteProduct: (id) => call('delete_product', { id }),
  saveActivity: (payload) => call('save_activity', payload),
  deleteActivity: (id) => call('delete_activity', { id }),
  saveNews: (payload) => call('save_news', payload),
  deleteNews: (id) => call('delete_news', { id }),
  saveBudget: (payload) => call('save_budget', payload),
  deleteBudget: (id) => call('delete_budget', { id }),
  // Actions de l'élève : écriture directe dans MariaDB, confirmée avant le message de réussite.
  placeOrder: (payload) => call('place_order', payload),
  requestMembership: (payload) => call('request_membership', payload),
  cancelMembership: () => call('cancel_membership'),
  signupActivity: (activityId) => call('signup_activity', { id: activityId }),
  cancelActivity: (activityId) => call('cancel_activity', { id: activityId }),
  updateProfile: (payload) => call('update_profile', payload),
  setOrderStatus: (id, status) => call('set_order_status', { id, status }),
  setMembershipStatus: (id, status) => call('set_membership_status', { id, status }),
  setUserRole: (id, role) => call('set_user_role', { id, role }),
  saveSettings: (payload) => call('save_settings', payload),
  sync: (ops) => call('sync', { ops }),
  reset: async () => {
    const data = await call('reset');
    setSessionToken('');
    return data;
  },
};

// Compare deux états et renvoie la liste minimale des changements à envoyer au serveur.
export function diffDatabases(previous, next, collections = COLLECTIONS) {
  const ops = [];
  for (const collection of collections) {
    const before = new Map((previous?.[collection] || []).map((item) => [item.id, item]));
    const after = new Map((next?.[collection] || []).map((item) => [item.id, item]));
    for (const [id, item] of after) {
      const old = before.get(id);
      if (!old || JSON.stringify(old) !== JSON.stringify(item)) {
        ops.push({ c: collection, id, data: item });
      }
    }
    for (const id of before.keys()) {
      if (!after.has(id)) ops.push({ c: collection, id, delete: true });
    }
  }
  return ops;
}
