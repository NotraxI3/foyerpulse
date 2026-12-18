import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Box,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  CircleDollarSign,
  Clock,
  ExternalLink,
  LayoutDashboard,
  Megaphone,
  Minus,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Ticket,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { PageHeader, OrderStatusBadge, MembershipStatusBadge, RoleBadge, EmptyState, ConfirmDialog, ClassSelect } from '../components/UI.jsx';
import Modal from '../components/Modal.jsx';
import { useApp } from '../context/AppContext.jsx';
import { NAV_KEY } from '../store/db.js';
import {
  DAY_OPTIONS,
  deadlineForSlot,
  normalizeSettings,
  openingSummary,
  orderingStatus,
  schoolYearOptions,
  slotRange,
} from '../lib/settings.js';
import {
  adminStats,
  allMemberships,
  budgetTotals,
  getUser,
  orderUserId,
  pendingMemberships,
} from '../lib/selectors.js';
import {
  MANAGER_ROLES,
  ROLE_LABELS,
  formatDate,
  formatDateTime,
  formatPrice,
  formatTime,
  fullName,
  initials,
} from '../lib/utils.js';

const GRADIENTS = ['sun', 'caramel', 'citrus', 'cocoa', 'berry', 'sage', 'brick', 'wheat', 'plum'];
const CATEGORIES = ['Snacks', 'Boissons', 'Sucré', 'Goodies'];

// `manager` : accessible au Bureau, à l'Admin et au propriétaire (pas au vendeur).
const TABS = [
  { key: 'apercu', label: 'Vue d’ensemble', icon: LayoutDashboard },
  { key: 'commandes', label: 'Commandes', icon: Package },
  { key: 'produits', label: 'Produits', icon: ShoppingBag },
  { key: 'activites', label: 'Activités', icon: CalendarDays, manager: true },
  { key: 'adhesions', label: 'Adhésions', icon: Ticket, manager: true },
  { key: 'actualites', label: 'Actualités', icon: Megaphone, manager: true },
  { key: 'budget', label: 'Budget', icon: Wallet, manager: true },
  { key: 'equipe', label: 'Équipe', icon: UserCog, manager: true },
  { key: 'reglages', label: 'Réglages', icon: SlidersHorizontal, manager: true },
];

function toInputDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultActivityDate() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  date.setHours(14, 0, 0, 0);
  return toInputDate(date.toISOString());
}

function StatCard({ icon: Icon, label, value, note, tone = 'cream', onClick }) {
  const content = (
    <>
      <span className={`stat-card__icon stat-card__icon--${tone}`}><Icon size={22} /></span>
      <div>
        <span className="stat-card__label">{label}</span>
        <strong className="stat-card__value">{value}</strong>
        {note ? <span className="stat-card__note">{note}</span> : null}
      </div>
      {onClick ? <ArrowRight size={17} className="stat-card__arrow" /> : null}
    </>
  );
  if (onClick) {
    return (
      <button type="button" className="stat-card stat-card--link" onClick={onClick}>
        {content}
      </button>
    );
  }
  return <div className="stat-card">{content}</div>;
}

function ProductForm({ initial, onCancel, onSave }) {
  const [form, setForm] = useState({
    id: initial?.id,
    name: initial?.name || '',
    description: initial?.description || '',
    price: initial?.price ?? '',
    stock: initial?.stock ?? 0,
    category: initial?.category || 'Snacks',
    emoji: initial?.emoji || '🍽️',
    gradient: initial?.gradient || 'sun',
    active: initial?.active !== false,
  });
  const [error, setError] = useState('');
  const update = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((previous) => ({ ...previous, [key]: value }));
  };
  const submit = async (event) => {
    event.preventDefault();
    const result = await onSave(form);
    if (!result.ok) setError(result.error || 'Une erreur est survenue.');
  };
  return (
    <form className="form" onSubmit={submit}>
      <div className="form__row">
        <label className="field">
          <span>Nom du produit</span>
          <input value={form.name} onChange={update('name')} placeholder="Cookie chocolat" required />
        </label>
        <label className="field">
          <span>Catégorie</span>
          <select value={form.category} onChange={update('category')}>
            {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Description</span>
        <textarea value={form.description} onChange={update('description')} rows={3} placeholder="Une courte description appétissante…" />
      </label>
      <div className="form__row">
        <label className="field">
          <span>Prix (€)</span>
          <input type="number" min="0" step="0.01" value={form.price} onChange={update('price')} required />
        </label>
        <label className="field">
          <span>Stock disponible</span>
          <input type="number" min="0" step="1" value={form.stock} onChange={update('stock')} required />
        </label>
        <label className="field">
          <span>Emoji</span>
          <input value={form.emoji} onChange={update('emoji')} maxLength={4} />
        </label>
      </div>
      <label className="field">
        <span>Couleur de la vignette</span>
        <select value={form.gradient} onChange={update('gradient')}>
          {GRADIENTS.map((gradient) => <option key={gradient} value={gradient}>{gradient}</option>)}
        </select>
      </label>
      <label className="checkbox">
        <input type="checkbox" checked={form.active} onChange={update('active')} />
        <span>Produit visible dans la boutique</span>
      </label>
      {error ? <p className="form__error">{error}</p> : null}
      <div className="modal-actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>Annuler</button>
        <button type="submit" className="btn btn--primary">{initial ? 'Enregistrer' : 'Ajouter le produit'}</button>
      </div>
    </form>
  );
}

function ActivityForm({ initial, onCancel, onSave }) {
  const [form, setForm] = useState({
    id: initial?.id,
    title: initial?.title || '',
    description: initial?.description || '',
    date: initial ? toInputDate(initial.date) : defaultActivityDate(),
    endDate: initial?.endDate ? toInputDate(initial.endDate) : '',
    location: initial?.location || 'Salle du foyer',
    capacity: initial?.capacity ?? 20,
    price: initial?.price ?? 0,
    emoji: initial?.emoji || '🎉',
    gradient: initial?.gradient || 'sun',
    published: initial?.published !== false,
  });
  const [error, setError] = useState('');
  const update = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((previous) => ({ ...previous, [key]: value }));
  };
  const submit = async (event) => {
    event.preventDefault();
    const result = await onSave(form);
    if (!result.ok) setError(result.error || 'Une erreur est survenue.');
  };
  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        <span>Titre de l’activité</span>
        <input value={form.title} onChange={update('title')} placeholder="Tournoi de foot en salle" required />
      </label>
      <label className="field">
        <span>Description</span>
        <textarea value={form.description} onChange={update('description')} rows={3} placeholder="Ce qui attend les participants…" />
      </label>
      <div className="form__row">
        <label className="field">
          <span>Date et heure</span>
          <input type="datetime-local" value={form.date} onChange={update('date')} required />
        </label>
        <label className="field">
          <span>Fin (optionnel)</span>
          <input type="datetime-local" value={form.endDate} onChange={update('endDate')} />
        </label>
      </div>
      <div className="form__row">
        <label className="field">
          <span>Lieu</span>
          <input value={form.location} onChange={update('location')} placeholder="Gymnase du lycée" />
        </label>
        <label className="field">
          <span>Places disponibles</span>
          <input type="number" min="0" value={form.capacity} onChange={update('capacity')} />
        </label>
        <label className="field">
          <span>Tarif (€)</span>
          <input type="number" min="0" step="0.5" value={form.price} onChange={update('price')} />
        </label>
      </div>
      <div className="form__row">
        <label className="field">
          <span>Emoji</span>
          <input value={form.emoji} onChange={update('emoji')} maxLength={4} />
        </label>
        <label className="field">
          <span>Couleur</span>
          <select value={form.gradient} onChange={update('gradient')}>
            {GRADIENTS.map((gradient) => <option key={gradient} value={gradient}>{gradient}</option>)}
          </select>
        </label>
      </div>
      <label className="checkbox">
        <input type="checkbox" checked={form.published} onChange={update('published')} />
        <span>Activité publiée sur le site</span>
      </label>
      {error ? <p className="form__error">{error}</p> : null}
      <div className="modal-actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>Annuler</button>
        <button type="submit" className="btn btn--primary">{initial ? 'Enregistrer' : 'Créer l’activité'}</button>
      </div>
    </form>
  );
}

function NewsForm({ initial, onCancel, onSave }) {
  const [form, setForm] = useState({
    id: initial?.id,
    title: initial?.title || '',
    excerpt: initial?.excerpt || '',
    body: initial?.body || '',
    tag: initial?.tag || 'Vie du foyer',
    emoji: initial?.emoji || '📰',
    gradient: initial?.gradient || 'wheat',
    date: toInputDate(initial?.date || new Date().toISOString()),
    author: initial?.author || 'Le Bureau',
    featured: Boolean(initial?.featured),
  });
  const [error, setError] = useState('');
  const update = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((previous) => ({ ...previous, [key]: value }));
  };
  const submit = async (event) => {
    event.preventDefault();
    const result = await onSave(form);
    if (!result.ok) setError(result.error || 'Une erreur est survenue.');
  };
  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        <span>Titre</span>
        <input value={form.title} onChange={update('title')} placeholder="Une grande nouvelle…" required />
      </label>
      <label className="field">
        <span>Résumé</span>
        <textarea value={form.excerpt} onChange={update('excerpt')} rows={2} placeholder="Une phrase pour donner envie de lire." />
      </label>
      <label className="field">
        <span>Article</span>
        <textarea value={form.body} onChange={update('body')} rows={6} placeholder="Le contenu de l’article…" />
      </label>
      <div className="form__row">
        <label className="field">
          <span>Rubrique</span>
          <input value={form.tag} onChange={update('tag')} placeholder="Vie du foyer" />
        </label>
        <label className="field">
          <span>Auteur</span>
          <input value={form.author} onChange={update('author')} />
        </label>
        <label className="field">
          <span>Date</span>
          <input type="datetime-local" value={form.date} onChange={update('date')} />
        </label>
      </div>
      <div className="form__row">
        <label className="field">
          <span>Emoji</span>
          <input value={form.emoji} onChange={update('emoji')} maxLength={4} />
        </label>
        <label className="field">
          <span>Couleur</span>
          <select value={form.gradient} onChange={update('gradient')}>
            {GRADIENTS.map((gradient) => <option key={gradient} value={gradient}>{gradient}</option>)}
          </select>
        </label>
      </div>
      <label className="checkbox">
        <input type="checkbox" checked={form.featured} onChange={update('featured')} />
        <span>Mettre en avant cet article</span>
      </label>
      {error ? <p className="form__error">{error}</p> : null}
      <div className="modal-actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>Annuler</button>
        <button type="submit" className="btn btn--primary">{initial ? 'Enregistrer' : 'Publier'}</button>
      </div>
    </form>
  );
}

function BudgetForm({ onCancel, onSave }) {
  const [form, setForm] = useState({
    type: 'recette',
    label: '',
    amount: '',
    category: '',
    date: toInputDate(new Date().toISOString()),
  });
  const [error, setError] = useState('');
  const update = (key) => (event) => setForm((previous) => ({ ...previous, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    const result = await onSave(form);
    if (!result.ok) setError(result.error || 'Une erreur est survenue.');
  };
  return (
    <form className="form" onSubmit={submit}>
      <div className="segmented">
        <button type="button" className={`segmented__btn ${form.type === 'recette' ? 'segmented__btn--active' : ''}`} onClick={() => setForm({ ...form, type: 'recette' })}>
          <TrendingUp size={16} /> Recette
        </button>
        <button type="button" className={`segmented__btn ${form.type === 'depense' ? 'segmented__btn--active' : ''}`} onClick={() => setForm({ ...form, type: 'depense' })}>
          <TrendingDown size={16} /> Dépense
        </button>
      </div>
      <label className="field">
        <span>Libellé</span>
        <input value={form.label} onChange={update('label')} placeholder={form.type === 'recette' ? 'Vente de crêpes' : 'Achat de boissons'} required />
      </label>
      <div className="form__row">
        <label className="field">
          <span>Montant (€)</span>
          <input type="number" min="0" step="0.01" value={form.amount} onChange={update('amount')} required />
        </label>
        <label className="field">
          <span>Catégorie</span>
          <input value={form.category} onChange={update('category')} placeholder={form.type === 'recette' ? 'Boutique' : 'Stock'} />
        </label>
      </div>
      <label className="field">
        <span>Date</span>
        <input type="datetime-local" value={form.date} onChange={update('date')} />
      </label>
      {error ? <p className="form__error">{error}</p> : null}
      <div className="modal-actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>Annuler</button>
        <button type="submit" className="btn btn--primary">Enregistrer l’opération</button>
      </div>
    </form>
  );
}

function UserForm({ actorRole, onCancel, onSave }) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    classe: '',
    email: '',
    password: '',
    role: 'vendeur',
  });
  const [error, setError] = useState('');
  const update = (key) => (event) => {
    setForm((previous) => ({ ...previous, [key]: event.target.value }));
  };
  const submit = async (event) => {
    event.preventDefault();
    const result = await onSave(form);
    if (!result.ok) setError(result.error || 'Une erreur est survenue.');
  };
  const roles = actorRole === 'proprietaire'
    ? ['vendeur', 'admin', 'bureau', 'eleve']
    : ['vendeur', 'admin', 'eleve'];

  return (
    <form className="form" onSubmit={submit}>
      <div className="form__row">
        <label className="field">
          <span>Prénom</span>
          <input value={form.firstName} onChange={update('firstName')} placeholder="Camille" required />
        </label>
        <label className="field">
          <span>Nom</span>
          <input value={form.lastName} onChange={update('lastName')} placeholder="Dupont" required />
        </label>
      </div>
      <div className="form__row">
        <label className="field">
          <span>Classe</span>
          <ClassSelect value={form.classe} onChange={update('classe')} id="new-user-classe" />
        </label>
        <label className="field">
          <span>Rôle</span>
          <select value={form.role} onChange={update('role')}>
            {roles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Adresse e-mail</span>
        <input type="email" value={form.email} onChange={update('email')} placeholder="prenom@exemple.fr" required />
      </label>
      <label className="field">
        <span>Mot de passe (6 caractères minimum)</span>
        <input type="text" value={form.password} onChange={update('password')} placeholder="Mot de passe provisoire" minLength={6} required />
      </label>
      <p className="form__hint">
        Communique ces identifiants à la personne. Un Admin gère toutes les rubriques du Bureau ;
        un Vendeur gère les commandes et les produits.
      </p>
      {error ? <p className="form__error">{error}</p> : null}
      <div className="modal-actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>Annuler</button>
        <button type="submit" className="btn btn--primary">Créer le compte</button>
      </div>
    </form>
  );
}

function SettingsPanel({ settings, onSave }) {
  const [form, setForm] = useState(() => normalizeSettings(settings));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));
  const updateSlot = (index, key, value) =>
    setForm((previous) => ({
      ...previous,
      slots: previous.slots.map((slot, position) =>
        position === index ? { ...slot, [key]: value } : slot,
      ),
    }));
  const toggleDay = (index, day) =>
    setForm((previous) => ({
      ...previous,
      slots: previous.slots.map((slot, position) => {
        if (position !== index) return slot;
        const days = slot.days.includes(day)
          ? slot.days.filter((value) => value !== day)
          : [...slot.days, day].sort((a, b) => a - b);
        return { ...slot, days };
      }),
    }));
  const addSlot = () =>
    setForm((previous) => ({
      ...previous,
      slots: [
        ...previous.slots,
        {
          id: `plage_${previous.slots.length + 1}`,
          label: `Autre plage ${previous.slots.length + 1}`,
          days: [1, 2, 3, 4, 5],
          open: '12:00',
          close: '14:00',
          enabled: true,
        },
      ].slice(0, 4),
    }));
  const removeSlot = (index) =>
    setForm((previous) => ({ ...previous, slots: previous.slots.filter((_, position) => position !== index) }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const result = await onSave(form);
    setSaving(false);
    if (!result.ok) setError(result.error || 'Les réglages n’ont pas pu être enregistrés.');
  };

  const preview = normalizeSettings(form);
  const status = orderingStatus(preview, new Date());
  const example = preview.slots
    .filter((slot) => slot.enabled)
    .map((slot) => {
      const deadline = deadlineForSlot(slot, preview.orderLeadMinutes);
      return deadline ? `${slot.label} : ${deadline}` : null;
    })
    .filter(Boolean)
    .join(' · ');

  return (
    <form className="settings-form" onSubmit={submit}>
      <section className="admin-panel settings-panel">
        <div className="admin-panel__head">
          <div>
            <h3>Année et informations du foyer</h3>
            <p>Ces informations apparaissent sur le site, y compris sur la carte de membre.</p>
          </div>
        </div>
        <div className="form__row">
          <label className="field">
            <span>Année scolaire</span>
            <input
              list="annees-scolaires"
              value={form.schoolYear}
              onChange={(event) => update('schoolYear', event.target.value)}
              placeholder="2026-2027"
              required
            />
            <datalist id="annees-scolaires">
              {schoolYearOptions().map((year) => <option key={year} value={year} />)}
            </datalist>
          </label>
          <label className="field">
            <span>Lieu du foyer</span>
            <input
              value={form.location}
              onChange={(event) => update('location', event.target.value)}
              placeholder="Salle du foyer, bâtiment B"
            />
          </label>
        </div>
        <label className="field">
          <span>Adresse e-mail de contact</span>
          <input
            type="email"
            value={form.email}
            onChange={(event) => update('email', event.target.value)}
            placeholder="foyer@lycee-saint-michel.fr"
          />
        </label>
      </section>

      <section className="admin-panel settings-panel">
        <div className="admin-panel__head">
          <div>
            <h3>Horaires d’ouverture</h3>
            <p>Indique les plages pendant lesquelles le foyer accueille les élèves.</p>
          </div>
          <button type="button" className="btn btn--outline btn--sm" onClick={addSlot} disabled={form.slots.length >= 4}>
            <Plus size={16} /> Ajouter une plage
          </button>
        </div>
        {form.slots.map((slot, index) => (
          <div className="settings-slot" key={slot.id || index}>
            <div className="settings-slot__head">
              <label className="field settings-slot__label">
                <span>Nom de la plage</span>
                <input
                  value={slot.label}
                  onChange={(event) => updateSlot(index, 'label', event.target.value)}
                  placeholder="Lundi – vendredi"
                />
              </label>
              <button
                type="button"
                className="icon-btn"
                onClick={() => removeSlot(index)}
                disabled={form.slots.length <= 1}
                aria-label={`Supprimer la plage ${index + 1}`}
                title="Supprimer cette plage"
              >
                <Trash2 size={16} />
              </button>
            </div>
            <div className="form__row">
              <label className="field">
                <span>Ouverture</span>
                <input type="time" value={slot.open} onChange={(event) => updateSlot(index, 'open', event.target.value)} />
              </label>
              <label className="field">
                <span>Fermeture</span>
                <input type="time" value={slot.close} onChange={(event) => updateSlot(index, 'close', event.target.value)} />
              </label>
            </div>
            <span className="field-label">Jours d’ouverture</span>
            <div className="settings-days" role="group" aria-label={`Jours de la plage ${index + 1}`}>
              {DAY_OPTIONS.map((day) => (
                <button
                  key={day.value}
                  type="button"
                  className={`day-chip ${slot.days.includes(day.value) ? 'day-chip--on' : ''}`}
                  onClick={() => toggleDay(index, day.value)}
                  aria-pressed={slot.days.includes(day.value)}
                  title={day.label}
                >
                  {day.short}
                </button>
              ))}
            </div>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={slot.enabled}
                onChange={(event) => updateSlot(index, 'enabled', event.target.checked)}
              />
              <span>Plage active ({slotRange(slot)})</span>
            </label>
          </div>
        ))}
      </section>

      <section className="admin-panel settings-panel">
        <div className="admin-panel__head">
          <div>
            <h3>Commandes en ligne</h3>
            <p>Tu décides jusqu’à quand les élèves peuvent commander avant la fermeture.</p>
          </div>
        </div>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={form.ordersOpen}
            onChange={(event) => update('ordersOpen', event.target.checked)}
          />
          <span>Autoriser les commandes en ligne</span>
        </label>
        <label className="field">
          <span>Délai maximum avant la fermeture (minutes)</span>
          <input
            type="number"
            min="0"
            max="240"
            step="5"
            value={form.orderLeadMinutes}
            onChange={(event) => update('orderLeadMinutes', event.target.value)}
          />
        </label>
        <p className="form__hint">
          Mets 60 pour arrêter les commandes une heure avant la fermeture du foyer. 0 autorise les
          commandes jusqu’à l’heure de fermeture.
        </p>
        {example ? <p className="form__hint"><strong>Dernières commandes :</strong> {example}.</p> : null}
        <label className="field">
          <span>Message quand les commandes sont fermées</span>
          <textarea
            rows={2}
            value={form.orderNotice}
            onChange={(event) => update('orderNotice', event.target.value)}
            placeholder="Les commandes en ligne sont fermées pour le moment…"
          />
        </label>
      </section>

      <div className="settings-actions">
        <div className={`settings-status ${status.open ? 'settings-status--open' : ''}`}>
          <strong>{status.open ? 'Commandes ouvertes actuellement' : status.title}</strong>
          <span>{status.reason}</span>
          {!preview.ordersOpen ? <span>Les commandes sont désactivées dans le formulaire.</span> : null}
        </div>
        {error ? <p className="form__error">{error}</p> : null}
        <button type="submit" className="btn btn--primary btn--lg" disabled={saving}>
          <Check size={18} /> {saving ? 'Enregistrement…' : 'Enregistrer les réglages'}
        </button>
      </div>
    </form>
  );
}

export default function Admin() {
  const {
    db,
    currentUser,
    isOwner,
    installedAt,
    updateOrderStatus,
    saveProduct,
    deleteProduct,
    saveActivity,
    deleteActivity,
    validateMembership,
    revokeMembership,
    saveNews,
    deleteNews,
    addBudgetEntry,
    deleteBudgetEntry,
    setUserRole,
    createUser,
    saveSettings,
    resetSite,
    notify,
  } = useApp();
  const canManage = MANAGER_ROLES.includes(currentUser.role);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const initialTab = params.get('onglet');
  const [tab, setTab] = useState(
    TABS.some((item) => item.key === initialTab && (!item.manager || canManage)) ? initialTab : 'apercu',
  );
  const [navCollapsed, setNavCollapsed] = useState(() => {
    try {
      return localStorage.getItem(NAV_KEY) === 'collapsed';
    } catch {
      return false;
    }
  });
  const [orderFilter, setOrderFilter] = useState('tous');
  const [orderSearch, setOrderSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [teamSearch, setTeamSearch] = useState('');
  const [expandedActivity, setExpandedActivity] = useState(null);
  const [productModal, setProductModal] = useState(null);
  const [activityModal, setActivityModal] = useState(null);
  const [newsModal, setNewsModal] = useState(null);
  const [budgetModal, setBudgetModal] = useState(false);
  const [userModal, setUserModal] = useState(false);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(NAV_KEY, navCollapsed ? 'collapsed' : 'open');
    } catch {
      /* stockage indisponible */
    }
  }, [navCollapsed]);

  useEffect(() => {
    const requested = params.get('onglet');
    if (requested && TABS.some((item) => item.key === requested && (!item.manager || canManage))) {
      setTab(requested);
    }
  }, [params, canManage]);

  const stats = adminStats(db);
  const totals = budgetTotals(db);
  const pending = pendingMemberships(db);
  const memberships = allMemberships(db);
  const sortedOrders = useMemo(
    () => [...db.orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [db.orders],
  );
  const filteredOrders = sortedOrders
    .filter((order) => orderFilter === 'tous' || order.status === orderFilter)
    .filter((order) => {
      const term = orderSearch.trim().toLowerCase();
      if (!term) return true;
      const user = getUser(db, orderUserId(order));
      return `${order.ref} ${user ? fullName(user) : ''}`.toLowerCase().includes(term);
    });
  const filteredProducts = db.products.filter((product) =>
    `${product.name} ${product.category}`.toLowerCase().includes(productSearch.trim().toLowerCase()),
  );
  const filteredUsers = db.users
    .filter((user) => `${fullName(user)} ${user.email} ${user.classe}`.toLowerCase().includes(teamSearch.trim().toLowerCase()))
    .sort((a, b) => {
      const weight = { proprietaire: 0, bureau: 1, admin: 1, vendeur: 2, eleve: 3 };
      return weight[a.role] - weight[b.role];
    });

  const selectTab = (key) => {
    const item = TABS.find((candidate) => candidate.key === key);
    if (item?.manager && !canManage) return;
    setTab(key);
    setParams(key === 'apercu' ? {} : { onglet: key }, { replace: true });
  };

  const run = async (resultPromise, successMessage) => {
    const result = await resultPromise;
    if (!result.ok) {
      notify(result.error, 'error');
      return false;
    }
    if (successMessage) notify(successMessage, 'success');
    return true;
  };

  const handleSettingsSave = async (input) => {
    const result = await saveSettings(input);
    if (result.ok) notify('Réglages enregistrés. Le site affiche maintenant ces informations.', 'success', 'Réglages du foyer');
    return result;
  };

  const handleProductSave = async (payload) => {
    const result = await saveProduct(payload);
    if (result.ok) {
      setProductModal(null);
      notify(payload.id ? 'Produit mis à jour.' : 'Nouveau produit ajouté à la boutique.', 'success');
    }
    return result;
  };

  const handleActivitySave = async (payload) => {
    const result = await saveActivity(payload);
    if (result.ok) {
      setActivityModal(null);
      notify(payload.id ? 'Activité mise à jour.' : 'Activité créée et publiée.', 'success');
    }
    return result;
  };

  const handleNewsSave = async (payload) => {
    const result = await saveNews(payload);
    if (result.ok) {
      setNewsModal(null);
      notify(payload.id ? 'Actualité mise à jour.' : 'Actualité publiée sur le site.', 'success');
    }
    return result;
  };

  const handleBudgetSave = async (payload) => {
    const result = await addBudgetEntry(payload);
    if (result.ok) {
      setBudgetModal(false);
      notify('Opération ajoutée au budget.', 'success');
    }
    return result;
  };

  const handleUserCreate = async (payload) => {
    const result = await createUser(payload);
    if (result.ok) {
      setUserModal(false);
      notify(`Compte ${ROLE_LABELS[result.user.role]} créé pour ${fullName(result.user)}.`, 'success');
    }
    return result;
  };

  const handleReset = () => {
    setConfirm({
      title: 'Repartir d’un site neuf ?',
      message: 'Tous les comptes, produits, commandes, activités, adhésions, actualités et opérations budgétaires seront supprimés. Tu devras recréer le compte propriétaire.',
      confirmLabel: 'Réinitialiser',
      danger: true,
      action: async () => {
        const result = await resetSite();
        if (result && result.ok === false) {
          notify(result.error || 'Réinitialisation impossible.', 'error');
          return;
        }
        setConfirm(null);
        navigate('/', { replace: true });
      },
    });
  };

  const confirmDeleteProduct = (product) => {
    setConfirm({
      title: 'Supprimer ce produit ?',
      message: `« ${product.name} » disparaîtra de la boutique. Les commandes déjà passées gardent leur historique.`,
      confirmLabel: 'Supprimer',
      danger: true,
      action: async () => {
        if (await run(deleteProduct(product.id), 'Produit supprimé.')) setConfirm(null);
      },
    });
  };

  const confirmDeleteActivity = (activity) => {
    setConfirm({
      title: 'Supprimer cette activité ?',
      message: `« ${activity.title} » et ses inscriptions seront supprimées. Cette action est définitive.`,
      confirmLabel: 'Supprimer',
      danger: true,
      action: async () => {
        if (await run(deleteActivity(activity.id), 'Activité supprimée.')) setConfirm(null);
      },
    });
  };

  const confirmDeleteNews = (article) => {
    setConfirm({
      title: 'Supprimer cette actualité ?',
      message: `« ${article.title} » sera retirée du site.`,
      confirmLabel: 'Supprimer',
      danger: true,
      action: async () => {
        if (await run(deleteNews(article.id), 'Actualité supprimée.')) setConfirm(null);
      },
    });
  };

  const confirmDeleteBudget = (entry) => {
    setConfirm({
      title: 'Supprimer cette opération ?',
      message: `« ${entry.label} » (${formatPrice(entry.amount)}) sera retirée du budget.`,
      confirmLabel: 'Supprimer',
      danger: true,
      action: async () => {
        if (await run(deleteBudgetEntry(entry.id), 'Opération supprimée.')) setConfirm(null);
      },
    });
  };

  const confirmRevoke = (membership) => {
    setConfirm({
      title: 'Révoquer cette adhésion ?',
      message: `La carte de ${membership.name} ne sera plus valide. L’élève pourra envoyer une nouvelle demande.`,
      confirmLabel: 'Révoquer',
      danger: true,
      action: async () => {
        if (await run(revokeMembership(membership.id), 'Adhésion révoquée.')) setConfirm(null);
      },
    });
  };

  const handleRole = (user, role) => {
    if (role === 'eleve') {
      setConfirm({
        title: 'Retirer l’accès Bureau ?',
        message: `${fullName(user)} redeviendra élève et perdra l’accès à l’espace Bureau.`,
        confirmLabel: 'Retirer l’accès',
        danger: true,
        action: async () => {
          if (await run(setUserRole(user.id, 'eleve'), `${fullName(user)} est maintenant élève.`)) setConfirm(null);
        },
      });
      return;
    }
    void run(setUserRole(user.id, role), `${fullName(user)} est maintenant ${ROLE_LABELS[role]}.`);
  };

  const nextStatus = (order) => {
    const label = order.status === 'en_attente' ? 'prête' : order.status === 'prete' ? 'récupérée' : null;
    if (!label) return;
    const status = order.status === 'en_attente' ? 'prete' : 'recuperee';
    void run(updateOrderStatus(order.id, status), `Commande ${order.ref} marquée ${label}.`);
  };

  const lowStock = [...db.products].filter((product) => product.active && product.stock <= 10).sort((a, b) => a.stock - b.stock);

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="Espace Bureau"
        title={`Pilote le foyer, ${currentUser.firstName}`}
        lead={canManage
          ? 'Commandes, produits, activités, adhésions, actualités et budget : tout se gère ici.'
          : 'Commandes et produits : tu prépares les ventes du foyer au comptoir.'}
        actions={
          <div className="admin-head-actions">
            <span className="badge badge--gold"><ShieldCheck size={14} /> {ROLE_LABELS[currentUser.role]}</span>
            {isOwner ? (
              <button type="button" className="btn btn--ghost btn--sm" onClick={handleReset}>
                <RotateCcw size={15} /> Site neuf
              </button>
            ) : null}
            <Link to="/" className="btn btn--outline btn--sm">
              Voir le site <ExternalLink size={15} />
            </Link>
          </div>
        }
      />

      <div className="container">
        <div className="admin-install-note">
          <span className="admin-install-note__label">Première installation du site</span>
          <strong>{installedAt ? formatDateTime(installedAt) : 'Date en cours d’enregistrement'}</strong>
          <span className="admin-install-note__text">Cette date est mémorisée pour confirmer que le site est bien installé.</span>
        </div>
      </div>

      <div className="container admin-layout">
        <aside className={`admin-nav ${navCollapsed ? 'admin-nav--collapsed' : ''}`} aria-label="Sections de l’espace Bureau">
          <button
            type="button"
            className="admin-nav__toggle"
            onClick={() => setNavCollapsed((value) => !value)}
            title={navCollapsed ? 'Agrandir le menu' : 'Réduire le menu'}
            aria-label={navCollapsed ? 'Agrandir le menu' : 'Réduire le menu'}
            aria-expanded={!navCollapsed}
          >
            {navCollapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
            {!navCollapsed ? <span>Réduire le menu</span> : null}
          </button>
          <span className="admin-nav__title">Gestion du foyer</span>
          {TABS.filter((item) => !item.manager || canManage).map((item) => {
            const Icon = item.icon;
            const badge =
              item.key === 'commandes' ? stats.pendingOrders :
              item.key === 'adhesions' ? stats.pendingMemberships :
              null;
            return (
              <button
                key={item.key}
                type="button"
                className={`admin-nav__item ${tab === item.key ? 'admin-nav__item--active' : ''}`}
                onClick={() => selectTab(item.key)}
                title={item.label}
                aria-label={item.label}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {badge ? <span className="admin-nav__badge">{badge}</span> : null}
              </button>
            );
          })}
          <div className="admin-nav__foot">
            <strong>{currentUser.firstName} {currentUser.lastName}</strong>
            <span>{ROLE_LABELS[currentUser.role]}</span>
            <Link to="/compte">Mon compte <ArrowRight size={14} /></Link>
          </div>
        </aside>

        <div className="admin-content">
          {tab === 'apercu' ? (
            <div className="admin-tab">
              <div className="admin-tab__head">
                <div>
                  <span className="eyebrow">Aujourd’hui</span>
                  <h2>Vue d’ensemble du foyer</h2>
                  <p>Les indicateurs à surveiller et les actions qui t’attendent.</p>
                </div>
                <span className="admin-date">{formatDate(new Date().toISOString(), { weekday: 'long' })}</span>
              </div>

              <div className="admin-stats">
                <StatCard icon={Package} label="Commandes en attente" value={stats.pendingOrders} note={`${stats.readyOrders} prête${stats.readyOrders > 1 ? 's' : ''} à retirer`} tone="gold" onClick={() => selectTab('commandes')} />
                {canManage ? (
                  <StatCard icon={Ticket} label="Adhésions à valider" value={stats.pendingMemberships} note="Demandes reçues" tone="brick" onClick={() => selectTab('adhesions')} />
                ) : null}
                <StatCard icon={Box} label="Produits à surveiller" value={stats.lowStock} note="Stocks faibles ou épuisés" tone="cream" onClick={() => selectTab('produits')} />
                {canManage ? (
                  <>
                    <StatCard icon={TrendingUp} label="Recettes" value={formatPrice(totals.income)} note="Boutique et événements" tone="green" onClick={() => selectTab('budget')} />
                    <StatCard icon={Wallet} label="Solde du foyer" value={formatPrice(totals.balance)} note={`${formatPrice(totals.expenses)} de dépenses`} tone="sky" onClick={() => selectTab('budget')} />
                  </>
                ) : null}
              </div>

              <div className="admin-grid">
                <section className="admin-panel">
                  <div className="admin-panel__head">
                    <div>
                      <h3>Dernières commandes</h3>
                      <p>Les commandes des élèves, de la plus récente à la plus ancienne.</p>
                    </div>
                    <button type="button" className="text-link" onClick={() => selectTab('commandes')}>Tout voir <ArrowRight size={15} /></button>
                  </div>
                  {sortedOrders.length ? (
                    <div className="admin-list">
                      {sortedOrders.slice(0, 4).map((order) => {
                        const user = getUser(db, orderUserId(order));
                        return (
                          <div className="admin-order-row" key={order.id}>
                            <span className="admin-order-row__emoji">{order.items[0]?.emoji || '🍽️'}</span>
                            <div className="admin-order-row__main">
                              <strong>{order.ref} · {user ? fullName(user) : 'Élève supprimé'}</strong>
                              <span>{order.items.reduce((sum, item) => sum + item.qty, 0)} article(s) · {formatDateTime(order.createdAt)}</span>
                            </div>
                            <strong className="admin-order-row__total">{formatPrice(order.total)}</strong>
                            <OrderStatusBadge status={order.status} />
                            {order.status !== 'recuperee' ? (
                              <button type="button" className="btn btn--outline btn--xs" onClick={() => nextStatus(order)}>
                                {order.status === 'en_attente' ? 'Prête' : 'Récupérée'}
                              </button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <EmptyState compact icon={Package} title="Aucune commande" text="Les commandes des élèves apparaîtront ici." />
                  )}
                </section>

                {canManage ? (
                  <section className="admin-panel">
                    <div className="admin-panel__head">
                      <div>
                        <h3>Adhésions en attente</h3>
                        <p>Valide les demandes pour activer les cartes.</p>
                      </div>
                      <button type="button" className="text-link" onClick={() => selectTab('adhesions')}>Tout voir <ArrowRight size={15} /></button>
                    </div>
                    {pending.length ? (
                      <div className="admin-list">
                        {pending.slice(0, 4).map((membership) => (
                          <div className="admin-member-row" key={membership.id}>
                            <span className="avatar avatar--sm">{initials(membership.name.split(' ')[0], membership.name.split(' ').slice(-1)[0])}</span>
                            <div className="admin-member-row__main">
                              <strong>{membership.name}</strong>
                              <span>{membership.classe} · demandé le {formatDate(membership.requestedAt)}</span>
                            </div>
                            <button type="button" className="btn btn--success-soft btn--sm" onClick={() => run(validateMembership(membership.id), `Adhésion de ${membership.name} validée.`)}>
                              <Check size={15} /> Valider
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyState compact icon={CheckCircle2} title="Tout est à jour" text="Aucune demande d’adhésion en attente." />
                    )}
                    <div className="admin-panel__foot">
                      <Link to="/actualites" className="text-link">Voir les actualités publiées <ArrowRight size={14} /></Link>
                    </div>
                  </section>
                ) : (
                  <section className="admin-panel">
                    <div className="admin-panel__head">
                      <div>
                        <h3>Commandes prêtes</h3>
                        <p>Les commandes à remettre aux élèves au comptoir.</p>
                      </div>
                      <button type="button" className="text-link" onClick={() => selectTab('commandes')}>Tout voir <ArrowRight size={15} /></button>
                    </div>
                    <EmptyState
                      compact
                      icon={Package}
                      title={`${stats.readyOrders} commande${stats.readyOrders > 1 ? 's' : ''} prête${stats.readyOrders > 1 ? 's' : ''}`}
                      text="Les commandes marquées prêtes apparaîtront ici pour le retrait."
                    />
                  </section>
                )}
              </div>

              <div className="admin-grid">
                <section className="admin-panel">
                  <div className="admin-panel__head">
                    <div>
                      <h3>Stock à surveiller</h3>
                      <p>Les produits à réapprovisionner prochainement.</p>
                    </div>
                    <button type="button" className="text-link" onClick={() => selectTab('produits')}>Gérer <ArrowRight size={15} /></button>
                  </div>
                  {lowStock.length ? (
                    <div className="admin-list">
                      {lowStock.slice(0, 5).map((product) => (
                        <div className="stock-row" key={product.id}>
                          <span className={`stock-row__thumb product-thumb--${product.gradient}`}>{product.emoji}</span>
                          <div className="stock-row__main">
                            <strong>{product.name}</strong>
                            <span>{product.category}</span>
                          </div>
                          <div className="stock-row__bar"><span style={{ width: `${Math.min(100, (product.stock / 20) * 100)}%` }} /></div>
                          <span className={`badge ${product.stock === 0 ? 'badge--red' : 'badge--gold'}`}>{product.stock === 0 ? 'Rupture' : `${product.stock} restants`}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState compact icon={Box} title="Stocks au vert" text="Tous les produits ont un stock confortable." />
                  )}
                </section>

                {canManage ? (
                  <section className="admin-panel admin-budget-mini">
                    <div className="admin-panel__head">
                      <div>
                        <h3>Budget du foyer</h3>
                        <p>Un aperçu des recettes et dépenses de l’année.</p>
                      </div>
                      <button type="button" className="text-link" onClick={() => selectTab('budget')}>Détail <ArrowRight size={15} /></button>
                    </div>
                    <div className="budget-summary">
                      <div>
                        <span className="budget-summary__label"><TrendingUp size={15} /> Recettes</span>
                        <strong className="budget-summary__value budget-summary__value--green">{formatPrice(totals.income)}</strong>
                      </div>
                      <div>
                        <span className="budget-summary__label"><TrendingDown size={15} /> Dépenses</span>
                        <strong className="budget-summary__value budget-summary__value--brick">{formatPrice(totals.expenses)}</strong>
                      </div>
                      <div>
                        <span className="budget-summary__label"><Wallet size={15} /> Solde</span>
                        <strong className="budget-summary__value">{formatPrice(totals.balance)}</strong>
                      </div>
                    </div>
                    <div className="budget-bar">
                      <span className="budget-bar__income" style={{ width: `${Math.min(100, (totals.income / Math.max(totals.income, totals.expenses, 1)) * 100)}%` }} />
                      <span className="budget-bar__expense" style={{ width: `${Math.min(100, (totals.expenses / Math.max(totals.income, totals.expenses, 1)) * 100)}%` }} />
                    </div>
                    <p className="budget-mini-note">Dont {formatPrice(totals.shopIncome)} de ventes boutique récupérées.</p>
                    <button type="button" className="btn btn--outline btn--sm btn--block" onClick={() => setBudgetModal(true)}>
                      <Plus size={15} /> Ajouter une opération
                    </button>
                  </section>
                ) : (
                  <section className="admin-panel">
                    <div className="admin-panel__head">
                      <div>
                        <h3>Rappel de paiement</h3>
                        <p>Le règlement se fait en espèces, au moment de la remise de la commande.</p>
                      </div>
                    </div>
                    <div className="owner-alert">
                      <ShieldCheck size={20} />
                      <p>
                        Ne marque une commande comme « récupérée » qu’après avoir reçu l’argent
                        au comptoir. Le Bureau valide les adhésions et tient le budget.
                      </p>
                    </div>
                  </section>
                )}
              </div>
            </div>
          ) : null}

          {tab === 'commandes' ? (
            <div className="admin-tab">
              <div className="admin-tab__head">
                <div>
                  <span className="eyebrow">Boutique</span>
                  <h2>Gérer les commandes</h2>
                  <p>Fais avancer chaque commande de « en attente » à « prête », puis « récupérée ».</p>
                </div>
                <span className="admin-count">{filteredOrders.length} commande{filteredOrders.length > 1 ? 's' : ''}</span>
              </div>

              <div className="admin-toolbar">
                <div className="filter-chips">
                  {[
                    ['tous', 'Toutes'],
                    ['en_attente', 'En attente'],
                    ['prete', 'Prêtes'],
                    ['recuperee', 'Récupérées'],
                  ].map(([key, label]) => (
                    <button key={key} type="button" className={`chip ${orderFilter === key ? 'chip--active' : ''}`} onClick={() => setOrderFilter(key)}>
                      {label}
                    </button>
                  ))}
                </div>
                <label className="search-field">
                  <Search size={17} />
                  <input type="search" value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} placeholder="Référence ou élève…" aria-label="Rechercher une commande" />
                </label>
              </div>

              {filteredOrders.length ? (
                <div className="admin-orders">
                  {filteredOrders.map((order) => {
                    const user = getUser(db, orderUserId(order));
                    return (
                      <article className="admin-order-card" key={order.id}>
                        <div className="admin-order-card__head">
                          <div>
                            <strong>{order.ref}</strong>
                            <span>{formatDateTime(order.createdAt)}</span>
                          </div>
                          <OrderStatusBadge status={order.status} />
                        </div>
                        <div className="admin-order-card__who">
                          <span className="avatar avatar--sm">{user ? initials(user.firstName, user.lastName) : '?'}</span>
                          <div>
                            <strong>{user ? fullName(user) : 'Élève supprimé'}</strong>
                            <span>{user ? `${user.classe} · ${user.email}` : 'Compte introuvable'}</span>
                          </div>
                        </div>
                        <div className="admin-order-card__items">
                          {order.items.map((item) => (
                            <div key={`${order.id}-${item.productId}`}>
                              <span>{item.emoji || '🍽️'}</span>
                              <span>{item.name} <small>× {item.qty}</small></span>
                              <strong>{formatPrice(item.price * item.qty)}</strong>
                            </div>
                          ))}
                        </div>
                        <div className="admin-order-card__foot">
                          <div className="admin-order-card__total">
                            <span>Total encaissé au retrait</span>
                            <strong>{formatPrice(order.total)}</strong>
                          </div>
                          {order.status === 'en_attente' ? (
                            <button type="button" className="btn btn--primary btn--sm" onClick={() => nextStatus(order)}>
                              <Package size={15} /> Marquer prête
                            </button>
                          ) : order.status === 'prete' ? (
                            <button type="button" className="btn btn--success-soft btn--sm" onClick={() => nextStatus(order)}>
                              <Check size={15} /> Marquer récupérée
                            </button>
                          ) : (
                            <span className="admin-order-card__done"><CheckCircle2 size={15} /> Commande terminée</span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <EmptyState icon={Package} title="Aucune commande dans cette vue" text="Change de filtre ou attends la prochaine commande d’un élève." />
              )}
            </div>
          ) : null}

          {tab === 'produits' ? (
            <div className="admin-tab">
              <div className="admin-tab__head">
                <div>
                  <span className="eyebrow">Boutique</span>
                  <h2>Produits et stocks</h2>
                  <p>Ajoute des produits, ajuste les prix et garde un œil sur les quantités.</p>
                </div>
                <button type="button" className="btn btn--primary" onClick={() => setProductModal({ mode: 'create' })}>
                  <Plus size={17} /> Nouveau produit
                </button>
              </div>

              <div className="admin-toolbar">
                <label className="search-field">
                  <Search size={17} />
                  <input type="search" value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Rechercher un produit…" aria-label="Rechercher un produit" />
                </label>
                <span className="admin-count">{filteredProducts.length} produit{filteredProducts.length > 1 ? 's' : ''}</span>
              </div>

              {filteredProducts.length ? (
                <div className="admin-products">
                  {filteredProducts.map((product) => (
                    <article className={`admin-product ${product.active ? '' : 'admin-product--inactive'}`} key={product.id}>
                      <span className={`admin-product__thumb product-thumb--${product.gradient}`}>{product.emoji}</span>
                      <div className="admin-product__info">
                        <div className="admin-product__title">
                          <strong>{product.name}</strong>
                          {!product.active ? <span className="badge badge--neutral">Masqué</span> : null}
                        </div>
                        <span>{product.category} · {formatPrice(product.price)}</span>
                        <div className="admin-product__stock">
                          <span>Stock</span>
                          <button type="button" className="mini-step" onClick={() => {
                            const result = saveProduct({ ...product, stock: Math.max(0, product.stock - 1) });
                            if (!result.ok) notify(result.error, 'error');
                          }} aria-label="Retirer une unité"><Minus size={13} /></button>
                          <strong className={product.stock <= 10 ? 'low' : ''}>{product.stock}</strong>
                          <button type="button" className="mini-step" onClick={() => {
                            const result = saveProduct({ ...product, stock: product.stock + 1 });
                            if (!result.ok) notify(result.error, 'error');
                          }} aria-label="Ajouter une unité"><Plus size={13} /></button>
                          {product.stock === 0 ? <span className="badge badge--red">Rupture</span> : product.stock <= 10 ? <span className="badge badge--gold">Faible</span> : null}
                        </div>
                      </div>
                      <div className="admin-product__actions">
                        <button type="button" className="icon-text-btn" onClick={() => setProductModal({ mode: 'edit', product })}>
                          <Pencil size={15} /> Modifier
                        </button>
                        <button type="button" className="icon-text-btn" onClick={() => {
                          const result = saveProduct({ ...product, active: !product.active });
                          if (result.ok) notify(product.active ? 'Produit masqué de la boutique.' : 'Produit visible dans la boutique.', 'info');
                          else notify(result.error, 'error');
                        }}>
                          {product.active ? 'Masquer' : 'Afficher'}
                        </button>
                        <button type="button" className="icon-text-btn icon-text-btn--danger" onClick={() => confirmDeleteProduct(product)}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState icon={ShoppingBag} title="Aucun produit" text="Ajoute ton premier produit pour alimenter la boutique du foyer." action={<button type="button" className="btn btn--primary" onClick={() => setProductModal({ mode: 'create' })}>Ajouter un produit</button>} />
              )}
            </div>
          ) : null}

          {tab === 'activites' ? (
            <div className="admin-tab">
              <div className="admin-tab__head">
                <div>
                  <span className="eyebrow">Vie du foyer</span>
                  <h2>Activités</h2>
                  <p>Crée les rendez-vous du foyer et consulte la liste des inscrits.</p>
                </div>
                <button type="button" className="btn btn--primary" onClick={() => setActivityModal({ mode: 'create' })}>
                  <Plus size={17} /> Créer une activité
                </button>
              </div>

              {db.activities.length ? (
                <div className="admin-activities">
                  {[...db.activities]
                    .sort((a, b) => new Date(b.date) - new Date(a.date))
                    .map((activity) => {
                      const registrations = db.registrations.filter((registration) => registration.activityId === activity.id);
                      const isPast = new Date(activity.date).getTime() < Date.now();
                      const expanded = expandedActivity === activity.id;
                      return (
                        <article className={`admin-activity ${isPast ? 'admin-activity--past' : ''}`} key={activity.id}>
                          <div className={`admin-activity__visual activity-visual--${activity.gradient}`}>
                            <span>{activity.emoji}</span>
                            <div className="admin-activity__date">
                              <strong>{new Date(activity.date).getDate()}</strong>
                              <small>{new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(new Date(activity.date))}</small>
                            </div>
                          </div>
                          <div className="admin-activity__body">
                            <div className="admin-activity__top">
                              <div>
                                <strong>{activity.title}</strong>
                                <span>{formatDate(activity.date)} · {formatTime(activity.date)} · {activity.location}</span>
                              </div>
                              <div className="admin-activity__badges">
                                {isPast ? <span className="badge badge--neutral">Terminée</span> : activity.published ? <span className="badge badge--green">Publiée</span> : <span className="badge badge--gold">Brouillon</span>}
                                <span className="badge badge--neutral"><Users size={12} /> {registrations.length}/{activity.capacity}</span>
                              </div>
                            </div>
                            <div className="admin-activity__actions">
                              <button type="button" className="btn btn--outline btn--sm" onClick={() => setExpandedActivity(expanded ? null : activity.id)}>
                                <Users size={15} /> {expanded ? 'Masquer les inscrits' : `Voir les inscrits (${registrations.length})`}
                                <ChevronDown size={14} className={expanded ? 'rotate' : ''} />
                              </button>
                              <button type="button" className="icon-text-btn" onClick={() => setActivityModal({ mode: 'edit', activity })}>
                                <Pencil size={15} /> Modifier
                              </button>
                              <button type="button" className="icon-text-btn icon-text-btn--danger" onClick={() => confirmDeleteActivity(activity)}>
                                <Trash2 size={15} /> Supprimer
                              </button>
                            </div>
                            {expanded ? (
                              <div className="registrants">
                                <span className="registrants__title">Inscrits à cette activité</span>
                                {registrations.length ? (
                                  registrations.map((registration) => {
                                    const user = getUser(db, registration.userId);
                                    return (
                                      <div className="registrant" key={registration.id}>
                                        <span className="avatar avatar--xs">{user ? initials(user.firstName, user.lastName) : '?'}</span>
                                        <span>{user ? fullName(user) : 'Élève supprimé'}</span>
                                        <span className="registrant__class">{user?.classe || '—'}</span>
                                        <span className="registrant__date">inscrit le {formatDate(registration.createdAt, { year: undefined })}</span>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <span className="registrants__empty">Aucun inscrit pour le moment.</span>
                                )}
                              </div>
                            ) : null}
                          </div>
                        </article>
                      );
                    })}
                </div>
              ) : (
                <EmptyState icon={CalendarDays} title="Aucune activité" text="Crée le premier rendez-vous du foyer." action={<button type="button" className="btn btn--primary" onClick={() => setActivityModal({ mode: 'create' })}>Créer une activité</button>} />
              )}
            </div>
          ) : null}

          {tab === 'adhesions' ? (
            <div className="admin-tab">
              <div className="admin-tab__head">
                <div>
                  <span className="eyebrow">Carte de membre</span>
                  <h2>Adhésions et cartes</h2>
                  <p>Valide les demandes, consulte les membres et révoque une adhésion si nécessaire.</p>
                </div>
                <span className="admin-count">{memberships.filter((membership) => membership.status === 'validee').length} membre{memberships.filter((membership) => membership.status === 'validee').length > 1 ? 's' : ''} actif{memberships.filter((membership) => membership.status === 'validee').length > 1 ? 's' : ''}</span>
              </div>

              <section className="admin-panel admin-panel--pending">
                <div className="admin-panel__head">
                  <div>
                    <h3>Demandes en attente <span className="count-pill">{pending.length}</span></h3>
                    <p>Valide une demande pour générer automatiquement le numéro de carte.</p>
                  </div>
                </div>
                {pending.length ? (
                  <div className="pending-grid">
                    {pending.map((membership) => (
                      <div className="pending-card" key={membership.id}>
                        <span className="avatar">{initials(membership.name.split(' ')[0], membership.name.split(' ').slice(-1)[0])}</span>
                        <div className="pending-card__info">
                          <strong>{membership.name}</strong>
                          <span>{membership.classe} · demande du {formatDate(membership.requestedAt)}</span>
                          <span className="pending-card__email">{membership.user?.email}</span>
                        </div>
                        <div className="pending-card__actions">
                          <button type="button" className="btn btn--success-soft btn--sm" onClick={() => run(validateMembership(membership.id), `Adhésion de ${membership.name} validée.`)}>
                            <Check size={15} /> Valider
                          </button>
                          <button type="button" className="btn btn--ghost btn--sm" onClick={() => confirmRevoke(membership)}>
                            <X size={15} /> Refuser
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState compact icon={CheckCircle2} title="Aucune demande en attente" text="Les nouvelles demandes des élèves apparaîtront ici." />
                )}
              </section>

              <section className="admin-panel">
                <div className="admin-panel__head">
                  <div>
                    <h3>Toutes les adhésions</h3>
                    <p>L’historique des demandes et des cartes du foyer.</p>
                  </div>
                </div>
                {memberships.length ? (
                  <div className="table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Membre</th>
                          <th>Classe</th>
                          <th>Statut</th>
                          <th>Numéro</th>
                          <th>Demande</th>
                          <th aria-label="Actions" />
                        </tr>
                      </thead>
                      <tbody>
                        {memberships.map((membership) => (
                          <tr key={membership.id}>
                            <td>
                              <div className="table-person">
                                <span className="avatar avatar--xs">{initials(membership.name.split(' ')[0], membership.name.split(' ').slice(-1)[0])}</span>
                                <span>{membership.name}</span>
                              </div>
                            </td>
                            <td>{membership.classe}</td>
                            <td><MembershipStatusBadge status={membership.status} /></td>
                            <td>{membership.number || '—'}</td>
                            <td>{formatDate(membership.requestedAt)}</td>
                            <td>
                              <div className="table-actions">
                                {membership.status !== 'validee' ? (
                                  <button type="button" className="btn btn--success-soft btn--xs" onClick={() => run(validateMembership(membership.id), `Adhésion de ${membership.name} validée.`)}>Valider</button>
                                ) : (
                                  <button type="button" className="btn btn--ghost btn--xs" onClick={() => confirmRevoke(membership)}>Révoquer</button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState compact icon={Ticket} title="Aucune adhésion" text="Les demandes des élèves apparaîtront ici." />
                )}
              </section>
            </div>
          ) : null}

          {tab === 'actualites' ? (
            <div className="admin-tab">
              <div className="admin-tab__head">
                <div>
                  <span className="eyebrow">Communication</span>
                  <h2>Actualités du foyer</h2>
                  <p>Publie les annonces et les nouvelles qui s’affichent sur l’accueil et la page Actualités.</p>
                </div>
                <button type="button" className="btn btn--primary" onClick={() => setNewsModal({ mode: 'create' })}>
                  <Plus size={17} /> Nouvelle actualité
                </button>
              </div>

              {db.news.length ? (
                <div className="admin-news">
                  {[...db.news]
                    .sort((a, b) => new Date(b.date) - new Date(a.date))
                    .map((article) => (
                      <article className="admin-news-card" key={article.id}>
                        <span className={`admin-news-card__cover news-cover--${article.gradient}`}>{article.emoji}</span>
                        <div className="admin-news-card__body">
                          <div className="admin-news-card__meta">
                            <span className="badge badge--gold">{article.tag}</span>
                            <span>{formatDate(article.date)}</span>
                            {article.featured ? <span className="badge badge--green">À la une</span> : null}
                          </div>
                          <h3>{article.title}</h3>
                          <p>{article.excerpt}</p>
                          <span className="admin-news-card__author">Par {article.author}</span>
                        </div>
                        <div className="admin-news-card__actions">
                          <Link to={`/actualites/${article.id}`} className="icon-text-btn" target="_blank">
                            <ExternalLink size={15} /> Voir
                          </Link>
                          <button type="button" className="icon-text-btn" onClick={() => setNewsModal({ mode: 'edit', article })}>
                            <Pencil size={15} /> Modifier
                          </button>
                          <button type="button" className="icon-text-btn icon-text-btn--danger" onClick={() => confirmDeleteNews(article)}>
                            <Trash2 size={15} /> Supprimer
                          </button>
                        </div>
                      </article>
                    ))}
                </div>
              ) : (
                <EmptyState icon={Megaphone} title="Aucune actualité" text="Publie la première nouvelle du foyer." action={<button type="button" className="btn btn--primary" onClick={() => setNewsModal({ mode: 'create' })}>Publier une actualité</button>} />
              )}
            </div>
          ) : null}

          {tab === 'budget' ? (
            <div className="admin-tab">
              <div className="admin-tab__head">
                <div>
                  <span className="eyebrow">Finances du foyer</span>
                  <h2>Suivi du budget</h2>
                  <p>Les recettes de la boutique s’ajoutent automatiquement aux opérations manuelles.</p>
                </div>
                <button type="button" className="btn btn--primary" onClick={() => setBudgetModal(true)}>
                  <Plus size={17} /> Ajouter une opération
                </button>
              </div>

              <div className="admin-stats admin-stats--budget">
                <StatCard icon={TrendingUp} label="Recettes totales" value={formatPrice(totals.income)} note={`dont ${formatPrice(totals.shopIncome)} de boutique`} tone="green" />
                <StatCard icon={TrendingDown} label="Dépenses totales" value={formatPrice(totals.expenses)} note={`${db.budget.filter((entry) => entry.type === 'depense').length} opérations`} tone="brick" />
                <StatCard icon={CircleDollarSign} label="Solde disponible" value={formatPrice(totals.balance)} note={totals.balance >= 0 ? 'Le foyer est dans le vert' : 'Attention au déficit'} tone="gold" />
              </div>

              <div className="budget-breakdown admin-panel">
                <div className="admin-panel__head">
                  <div>
                    <h3>Répartition des recettes</h3>
                    <p>Ce qui fait entrer de l’argent dans la caisse du foyer.</p>
                  </div>
                </div>
                <div className="budget-breakdown__bars">
                  <div>
                    <span>Ventes boutique récupérées</span>
                    <strong>{formatPrice(totals.shopIncome)}</strong>
                    <div className="budget-bar-line"><span style={{ width: `${totals.income ? (totals.shopIncome / totals.income) * 100 : 0}%` }} /></div>
                  </div>
                  <div>
                    <span>Autres recettes</span>
                    <strong>{formatPrice(totals.manualIncome)}</strong>
                    <div className="budget-bar-line budget-bar-line--gold"><span style={{ width: `${totals.income ? (totals.manualIncome / totals.income) * 100 : 0}%` }} /></div>
                  </div>
                </div>
              </div>

              <section className="admin-panel">
                <div className="admin-panel__head">
                  <div>
                    <h3>Toutes les opérations</h3>
                    <p>Recettes et dépenses enregistrées par le Bureau.</p>
                  </div>
                  <span className="admin-count">{db.budget.length} opération{db.budget.length > 1 ? 's' : ''}</span>
                </div>
                {db.budget.length ? (
                  <div className="budget-list">
                    {[...db.budget]
                      .sort((a, b) => new Date(b.date) - new Date(a.date))
                      .map((entry) => (
                        <div className="budget-row" key={entry.id}>
                          <span className={`budget-row__icon ${entry.type === 'recette' ? 'budget-row__icon--in' : 'budget-row__icon--out'}`}>
                            {entry.type === 'recette' ? <TrendingUp size={17} /> : <TrendingDown size={17} />}
                          </span>
                          <div className="budget-row__main">
                            <strong>{entry.label}</strong>
                            <span>{entry.category} · {formatDate(entry.date)}</span>
                          </div>
                          <span className={`budget-row__amount ${entry.type === 'recette' ? 'budget-row__amount--in' : 'budget-row__amount--out'}`}>
                            {entry.type === 'recette' ? '+' : '−'}{formatPrice(entry.amount)}
                          </span>
                          <button type="button" className="icon-text-btn icon-text-btn--danger" onClick={() => confirmDeleteBudget(entry)} aria-label={`Supprimer ${entry.label}`}>
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}
                  </div>
                ) : (
                  <EmptyState compact icon={Wallet} title="Aucune opération" text="Ajoute une recette ou une dépense pour suivre le budget." />
                )}
              </section>
            </div>
          ) : null}

          {tab === 'equipe' && canManage ? (
            <div className="admin-tab">
              <div className="admin-tab__head">
                <div>
                  <span className="eyebrow">Comptes du foyer</span>
                  <h2>Équipe et utilisateurs</h2>
                  <p>Crée des comptes Admin ou Vendeur, et retrouve tous les utilisateurs du foyer.</p>
                </div>
                <button type="button" className="btn btn--primary" onClick={() => setUserModal(true)}>
                  <Plus size={17} /> Créer un utilisateur
                </button>
              </div>

              <div className="owner-alert">
                <ShieldCheck size={20} />
                <p>
                  Le Bureau peut créer des comptes Admin (toutes les rubriques) et Vendeur
                  (commandes et produits). Seul le propriétaire peut changer le rôle d’une
                  personne déjà inscrite.
                </p>
              </div>

              <div className="admin-toolbar">
                <label className="search-field">
                  <Search size={17} />
                  <input type="search" value={teamSearch} onChange={(event) => setTeamSearch(event.target.value)} placeholder="Rechercher une personne…" aria-label="Rechercher une personne" />
                </label>
                <span className="admin-count">{db.users.length} compte{db.users.length > 1 ? 's' : ''}</span>
              </div>

              <section className="admin-panel">
                <div className="table-wrap">
                  <table className="admin-table admin-table--team">
                    <thead>
                      <tr>
                        <th>Personne</th>
                        <th>Classe</th>
                        <th>Adresse e-mail</th>
                        <th>Rôle</th>
                        <th aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((user) => (
                        <tr key={user.id}>
                          <td>
                            <div className="table-person">
                              <span className="avatar avatar--xs">{initials(user.firstName, user.lastName)}</span>
                              <span>{fullName(user)}{user.id === currentUser.id ? ' (toi)' : ''}</span>
                            </div>
                          </td>
                          <td>{user.classe}</td>
                          <td className="table-email">{user.email}</td>
                          <td><RoleBadge role={user.role} /></td>
                          <td>
                            <div className="table-actions">
                              {isOwner && user.role !== 'proprietaire' ? (
                                <>
                                  {user.role !== 'eleve' ? (
                                    <button type="button" className="btn btn--ghost btn--xs" onClick={() => handleRole(user, 'eleve')}>
                                      Retirer l’accès
                                    </button>
                                  ) : null}
                                  {user.role !== 'bureau' ? (
                                    <button type="button" className="btn btn--outline btn--xs" onClick={() => handleRole(user, 'bureau')}>Bureau</button>
                                  ) : null}
                                  {user.role !== 'admin' ? (
                                    <button type="button" className="btn btn--outline btn--xs" onClick={() => handleRole(user, 'admin')}>Admin</button>
                                  ) : null}
                                  {user.role !== 'vendeur' ? (
                                    <button type="button" className="btn btn--outline btn--xs" onClick={() => handleRole(user, 'vendeur')}>Vendeur</button>
                                  ) : null}
                                </>
                              ) : null}
                              {user.role === 'proprietaire' ? <span className="table-muted">Compte propriétaire</span> : null}
                              {!isOwner && user.role !== 'proprietaire' ? <span className="table-muted">Rôle géré par le propriétaire</span> : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          ) : null}

          {tab === 'reglages' && canManage ? (
            <div className="admin-tab">
              <div className="admin-tab__head">
                <div>
                  <span className="eyebrow">Réglages du foyer</span>
                  <h2>Informations et horaires</h2>
                  <p>
                    Choisis l’année scolaire, les horaires d’ouverture et le délai maximum pour
                    commander. Les changements sont enregistrés et visibles par les élèves.
                  </p>
                </div>
              </div>
              <div className="settings-grid">
                <SettingsPanel
                  key={JSON.stringify(db.settings)}
                  settings={db.settings}
                  onSave={handleSettingsSave}
                />
                <aside className="admin-panel settings-recap">
                  <div className="admin-panel__head">
                    <div>
                      <h3>En ce moment</h3>
                      <p>Un aperçu de ce que voient les élèves.</p>
                    </div>
                  </div>
                  <dl className="settings-recap__list">
                    <div>
                      <dt>Année scolaire</dt>
                      <dd>{db.settings.schoolYear}</dd>
                    </div>
                    <div>
                      <dt>Ouverture du foyer</dt>
                      <dd>{openingSummary(db.settings)}</dd>
                    </div>
                    <div>
                      <dt>Lieu</dt>
                      <dd>{db.settings.location}</dd>
                    </div>
                    <div>
                      <dt>Délai de commande</dt>
                      <dd>
                        {db.settings.ordersOpen
                          ? `${db.settings.orderLeadMinutes} min avant la fermeture`
                          : 'Commandes suspendues'}
                      </dd>
                    </div>
                    <div>
                      <dt>Commandes maintenant</dt>
                      <dd>{orderingStatus(db.settings, new Date()).title}</dd>
                    </div>
                  </dl>
                  <p className="form__hint">
                    Le paiement reste en espèces au retrait : aucun paiement en ligne n’est proposé.
                  </p>
                </aside>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {productModal ? (
        <Modal
          open
          title={productModal.mode === 'create' ? 'Nouveau produit' : 'Modifier le produit'}
          subtitle="Les changements sont immédiatement visibles dans la boutique."
          onClose={() => setProductModal(null)}
          footer={null}
        >
          <ProductForm
            key={productModal.mode === 'edit' ? productModal.product.id : 'new-product'}
            initial={productModal.mode === 'edit' ? productModal.product : null}
            onCancel={() => setProductModal(null)}
            onSave={handleProductSave}
          />
        </Modal>
      ) : null}

      {activityModal ? (
        <Modal
          open
          title={activityModal.mode === 'create' ? 'Créer une activité' : 'Modifier l’activité'}
          subtitle="Les élèves inscrits sont conservés lors d’une modification."
          onClose={() => setActivityModal(null)}
          size="lg"
        >
          <ActivityForm
            key={activityModal.mode === 'edit' ? activityModal.activity.id : 'new-activity'}
            initial={activityModal.mode === 'edit' ? activityModal.activity : null}
            onCancel={() => setActivityModal(null)}
            onSave={handleActivitySave}
          />
        </Modal>
      ) : null}

      {newsModal ? (
        <Modal
          open
          title={newsModal.mode === 'create' ? 'Publier une actualité' : 'Modifier l’actualité'}
          subtitle="L’article apparaît sur l’accueil et la page Actualités."
          onClose={() => setNewsModal(null)}
          size="lg"
        >
          <NewsForm
            key={newsModal.mode === 'edit' ? newsModal.article.id : 'new-news'}
            initial={newsModal.mode === 'edit' ? newsModal.article : null}
            onCancel={() => setNewsModal(null)}
            onSave={handleNewsSave}
          />
        </Modal>
      ) : null}

      {budgetModal ? (
        <Modal open title="Ajouter une opération" subtitle="Recette ou dépense du foyer." onClose={() => setBudgetModal(false)}>
          <BudgetForm onCancel={() => setBudgetModal(false)} onSave={handleBudgetSave} />
        </Modal>
      ) : null}

      {userModal ? (
        <Modal
          open
          title="Créer un utilisateur"
          subtitle="Le compte est actif immédiatement. Communique les identifiants à la personne."
          onClose={() => setUserModal(false)}
        >
          <UserForm
            actorRole={currentUser.role}
            onCancel={() => setUserModal(false)}
            onSave={handleUserCreate}
          />
        </Modal>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title || ''}
        message={confirm?.message || ''}
        confirmLabel={confirm?.confirmLabel || 'Confirmer'}
        danger={confirm?.danger}
        onCancel={() => setConfirm(null)}
        onConfirm={() => confirm?.action()}
      />
    </div>
  );
}
