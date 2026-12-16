// Liaison du site avec l'API PHP/MariaDB.
// Tant que `apiUrl` est vide dans config.json, le site fonctionne en mode local
// (données dans le navigateur) : c'est le mode utilisé par l'aperçu Craft Anything.
// Sur ton serveur, indique l'adresse de api.php, par exemple "/backend/api.php".

const CONFIG_URL = `${import.meta.env.BASE_URL}config.json`;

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

export async function loadApiConfig() {
  try {
    const response = await fetch(CONFIG_URL, { cache: 'no-store' });
    if (!response.ok) return { apiUrl: '' };
    const config = await response.json();
    apiUrl = String(config?.apiUrl || '').trim().replace(/\/$/, '');
    return { apiUrl };
  } catch {
    apiUrl = '';
    return { apiUrl: '' };
  }
}

export function hasApi() {
  return Boolean(apiUrl);
}

async function call(action, payload = {}) {
  if (!apiUrl) throw new Error('Aucune API configurée.');
  const separator = apiUrl.includes('?') ? '&' : '?';
  const response = await fetch(`${apiUrl}${separator}action=${encodeURIComponent(action)}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('Le serveur a renvoyé une réponse illisible.');
  }
  if (!response.ok || data?.ok === false) {
    throw new Error(data?.error || `Erreur du serveur (${response.status}).`);
  }
  return data;
}

export const api = {
  bootstrap: () => call('bootstrap'),
  login: (email, password) => call('login', { email, password }),
  register: (payload) => call('register', payload),
  setup: (payload) => call('setup', payload),
  logout: () => call('logout').catch(() => null),
  createUser: (payload) => call('create_user', payload),
  sync: (ops) => call('sync', { ops }),
  reset: () => call('reset'),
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
