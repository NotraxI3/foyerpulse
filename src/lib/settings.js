// Réglages du foyer, modifiables depuis l'espace Bureau.
// Les mêmes valeurs sont utilisées par l'aperçu local (localStorage) et par
// l'API PHP/MariaDB (table site_meta) : une seule source de vérité par side.

export const DAY_OPTIONS = [
  { value: 1, label: 'Lundi', short: 'Lun' },
  { value: 2, label: 'Mardi', short: 'Mar' },
  { value: 3, label: 'Mercredi', short: 'Mer' },
  { value: 4, label: 'Jeudi', short: 'Jeu' },
  { value: 5, label: 'Vendredi', short: 'Ven' },
  { value: 6, label: 'Samedi', short: 'Sam' },
  { value: 7, label: 'Dimanche', short: 'Dim' },
];

function defaultSchoolYear() {
  const now = new Date();
  const start = now.getMonth() + 1 >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${start + 1}`;
}

export const DEFAULT_SETTINGS = {
  schoolYear: defaultSchoolYear(),
  location: 'Salle du foyer, bâtiment B',
  email: 'foyer@lycee-saint-michel.fr',
  ordersOpen: true,
  orderLeadMinutes: 60,
  orderNotice: 'Les commandes en ligne sont fermées pour le moment. Passe nous voir au foyer.',
  slots: [
    {
      id: 'midi',
      label: 'Lundi – vendredi',
      days: [1, 2, 3, 4, 5],
      open: '12:00',
      close: '14:00',
      enabled: true,
    },
    {
      id: 'jeudi',
      label: 'Jeudi après-midi',
      days: [4],
      open: '16:00',
      close: '18:00',
      enabled: true,
    },
  ],
};

export function schoolYearOptions() {
  const year = new Date().getFullYear();
  const options = [];
  for (let value = year - 2; value <= year + 2; value += 1) {
    options.push(`${value}-${value + 1}`);
  }
  if (!options.includes(DEFAULT_SETTINGS.schoolYear)) options.unshift(DEFAULT_SETTINGS.schoolYear);
  return options;
}

function clone(value) {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function text(value, fallback, max) {
  const clean = String(value ?? '').trim();
  return clean ? clean.slice(0, max) : fallback;
}

function time(value, fallback) {
  const clean = String(value ?? '').trim();
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(clean) ? clean : fallback;
}

function isValidYear(value) {
  const clean = String(value ?? '').trim();
  const match = clean.match(/^(\d{4})-(\d{4})$/);
  return Boolean(match && Number(match[2]) === Number(match[1]) + 1);
}

function normalizeSlot(slot, fallback, index) {
  if (!slot || typeof slot !== 'object') return null;
  const id = String(slot.id ?? '').trim();
  const days = Array.isArray(slot.days)
    ? [...new Set(slot.days.map(Number).filter((day) => Number.isInteger(day) && day >= 1 && day <= 7))].sort()
    : [...fallback.days];
  return {
    id: /^[a-zA-Z0-9_-]{1,24}$/.test(id) ? id : `plage_${index + 1}`,
    label: text(slot.label, fallback.label, 48),
    days,
    open: time(slot.open, fallback.open),
    close: time(slot.close, fallback.close),
    enabled: slot.enabled === undefined ? fallback.enabled : Boolean(slot.enabled),
  };
}

export function normalizeSettings(value) {
  const base = clone(DEFAULT_SETTINGS);
  if (!value || typeof value !== 'object' || Array.isArray(value)) return base;
  const lead = Number(value.orderLeadMinutes);
  const email = String(value.email ?? '').trim();
  const settings = {
    schoolYear: isValidYear(value.schoolYear) ? String(value.schoolYear).trim() : base.schoolYear,
    location: text(value.location, base.location, 120),
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.slice(0, 120) : base.email,
    ordersOpen: value.ordersOpen === undefined ? base.ordersOpen : Boolean(value.ordersOpen),
    orderLeadMinutes: Number.isFinite(lead)
      ? Math.min(240, Math.max(0, Math.round(lead)))
      : base.orderLeadMinutes,
    orderNotice: text(value.orderNotice, base.orderNotice, 220),
    slots: base.slots,
  };
  if (Array.isArray(value.slots) && value.slots.length) {
    const slots = value.slots
      .slice(0, 4)
      .map((slot, index) => normalizeSlot(slot, base.slots[index] || base.slots[0], index))
      .filter(Boolean);
    if (slots.length) settings.slots = slots;
  }
  return settings;
}

function minutesOf(value) {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatMinutes(total) {
  const minutes = ((Math.round(total) % 1440) + 1440) % 1440;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${hours}h${rest ? String(rest).padStart(2, '0') : ''}`;
}

export function formatTimeValue(value) {
  return formatMinutes(minutesOf(value));
}

export function slotRange(slot) {
  return `${formatTimeValue(slot.open)} – ${formatTimeValue(slot.close)}`;
}

export function enabledSlots(settings) {
  return normalizeSettings(settings).slots.filter((slot) => slot.enabled);
}

export function primarySlot(settings) {
  return enabledSlots(settings)[0] || null;
}

export function openingSummary(settings) {
  const slots = enabledSlots(settings);
  return slots.length
    ? slots.map((slot) => `${slot.label} · ${slotRange(slot)}`).join(' — ')
    : 'Le foyer est fermé pour le moment';
}

export function schoolYearShort(settings) {
  return String(normalizeSettings(settings).schoolYear).split('-')[0];
}

export function deadlineForSlot(slot, leadMinutes) {
  if (!slot || !slot.enabled) return null;
  const start = minutesOf(slot.open);
  const last = minutesOf(slot.close) - Number(leadMinutes || 0);
  return last > start ? formatMinutes(last) : null;
}

// Fenêtre de commande : l'admin choisit un délai maximum (60 min par défaut)
// avant la fermeture du foyer. Le même calcul est refait côté PHP.
export function orderingStatus(settings, now = new Date()) {
  const clean = normalizeSettings(settings);
  const closed = (title, reason, extra = {}) => ({ open: false, title, reason, ...extra });
  if (!clean.ordersOpen) {
    return closed(
      'Commandes suspendues',
      clean.orderNotice || 'Les commandes en ligne sont temporairement fermées.',
    );
  }
  const day = now.getDay() || 7;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const windows = enabledSlots(clean)
    .filter((slot) => slot.days.includes(day))
    .map((slot) => {
      const start = minutesOf(slot.open);
      const close = minutesOf(slot.close);
      return { slot, start, close, last: close - clean.orderLeadMinutes };
    });
  if (!windows.length) {
    return closed('Commandes fermées', 'Les commandes sont ouvertes pendant les horaires du foyer.');
  }
  const active = windows.find(
    (window) => window.last > window.start && minutes >= window.start && minutes < window.last,
  );
  if (active) {
    return {
      open: true,
      title: 'Commandes ouvertes',
      reason: `Dernière commande à ${formatMinutes(active.last)}, soit ${clean.orderLeadMinutes} min avant la fermeture.`,
      deadline: formatMinutes(active.last),
    };
  }
  const duringSlot = windows.find((window) => minutes >= window.start && minutes < window.close);
  if (duringSlot) {
    return closed(
      'Commandes fermées',
      `Les commandes sont acceptées jusqu’à ${formatMinutes(duringSlot.last)} (${clean.orderLeadMinutes} min avant la fermeture).`,
      { deadline: formatMinutes(duringSlot.last) },
    );
  }
  const first = Math.min(...windows.map((window) => window.start));
  return closed('Commandes fermées', `Les commandes reprennent à ${formatMinutes(first)} pendant les horaires du foyer.`);
}
