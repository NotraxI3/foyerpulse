export const EUR = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
});

export function formatPrice(value) {
  return EUR.format(Number(value) || 0);
}

export function formatDate(value, options = {}) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...options,
  }).format(date);
}

export function formatShortDate(value) {
  return formatDate(value, { year: undefined });
}

export function formatWeekday(value) {
  return formatDate(value, { weekday: 'long', year: undefined });
}

export function formatTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(date);
}

export function formatDateTime(value) {
  if (!value) return '—';
  return `${formatDate(value)} · ${formatTime(value)}`;
}

export function dateFromNow(days, hour = 12, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function hashPassword(password) {
  const salted = `foyerpulse::${password}::saint-michel`;
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < salted.length; i += 1) {
    const code = salted.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ code, 0x85ebca6b) >>> 0;
  }
  return `fp1_${h1.toString(16)}${h2.toString(16)}`;
}

export function uid(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function initials(firstName = '', lastName = '') {
  const f = String(firstName || '').trim();
  const l = String(lastName || '').trim();
  return `${(f[0] || '?').toUpperCase()}${(l[0] || '').toUpperCase()}`;
}

export function fullName(user) {
  if (!user) return '';
  const first = user.firstName ?? user.first_name ?? '';
  const last = user.lastName ?? user.last_name ?? '';
  return `${first} ${last}`.trim() || user.name || '';
}

export function cx(...names) {
  return names.filter(Boolean).join(' ');
}

export const ORDER_STATUS = {
  en_attente: { label: 'En attente', tone: 'gold', next: 'prete', nextLabel: 'Marquer prête' },
  prete: { label: 'Prête', tone: 'sky', next: 'recuperee', nextLabel: 'Marquer récupérée' },
  recuperee: { label: 'Récupérée', tone: 'green', next: null, nextLabel: null },
};

export const MEMBERSHIP_STATUS = {
  en_attente: { label: 'En attente de validation', tone: 'gold' },
  validee: { label: 'Adhésion validée', tone: 'green' },
  revoquee: { label: 'Adhésion révoquée', tone: 'red' },
  annulee: { label: 'Demande annulée', tone: 'neutral' },
};

export const CLASS_OPTIONS = [
  'Seconde 1',
  'Seconde 2',
  'Seconde 3',
  'Seconde 4',
  'Seconde 5',
  'Seconde 6',
  'Première 1',
  'Première 2',
  'Première 3',
  'Première 4',
  'Première 5',
  'Première 6',
  'Première ST2S',
  'Terminale 1',
  'Terminale 2',
  'Terminale 3',
  'Terminale 4',
  'Terminale 5',
  'Terminale 6',
  'Terminale ST2S',
];

export function normalizeClass(value) {
  const clean = String(value || '').trim();
  return CLASS_OPTIONS.includes(clean) ? clean : '';
}

export const STAFF_ROLES = ['bureau', 'admin', 'vendeur', 'proprietaire'];
export const MANAGER_ROLES = ['bureau', 'admin', 'proprietaire'];

export const ROLE_LABELS = {
  eleve: 'Élève',
  bureau: 'Bureau',
  admin: 'Admin',
  vendeur: 'Vendeur',
  proprietaire: 'Propriétaire',
};

export function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count > 1 ? pluralForm : singular}`;
}

export function makeOrderRef() {
  return `FP-${Math.floor(1000 + Math.random() * 9000)}`;
}

export function makeMemberNumber() {
  const year = new Date().getFullYear();
  return `FP-${year}-${String(Math.floor(1 + Math.random() * 899)).padStart(3, '0')}`;
}
