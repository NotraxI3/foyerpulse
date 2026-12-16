import { Check, Clock, Inbox, PackageCheck, ShieldCheck, X } from 'lucide-react';
import Modal from './Modal.jsx';
import { CLASS_OPTIONS, MEMBERSHIP_STATUS, ORDER_STATUS, ROLE_LABELS } from '../lib/utils.js';

export function ClassSelect({ value, onChange, id, required = true, placeholder = 'Choisir une classe' }) {
  return (
    <select id={id} value={value || ''} onChange={onChange} required={required}>
      <option value="">{placeholder}</option>
      {CLASS_OPTIONS.map((option) => (
        <option key={option} value={option}>{option}</option>
      ))}
      {value && !CLASS_OPTIONS.includes(value) ? <option value={value}>{value}</option> : null}
    </select>
  );
}

export function OrderStatusBadge({ status }) {
  const meta = ORDER_STATUS[status] || ORDER_STATUS.en_attente;
  return <span className={`badge badge--${meta.tone}`}>{meta.label}</span>;
}

export function MembershipStatusBadge({ status }) {
  const meta = MEMBERSHIP_STATUS[status] || MEMBERSHIP_STATUS.en_attente;
  return <span className={`badge badge--${meta.tone}`}>{meta.label}</span>;
}

export function RoleBadge({ role }) {
  return <span className={`role-pill role-pill--${role}`}>{ROLE_LABELS[role] || role}</span>;
}

export function OrderTimeline({ status }) {
  const steps = [
    { key: 'en_attente', label: 'En attente', icon: Clock },
    { key: 'prete', label: 'Prête', icon: PackageCheck },
    { key: 'recuperee', label: 'Récupérée', icon: Check },
  ];
  const index = Math.max(0, steps.findIndex((step) => step.key === status));
  return (
    <div className="timeline">
      {steps.map((step, stepIndex) => {
        const Icon = step.icon;
        const state = stepIndex < index ? 'done' : stepIndex === index ? 'current' : 'todo';
        return (
          <div key={step.key} className={`timeline__step timeline__step--${state}`}>
            <span className="timeline__dot">
              <Icon size={14} />
            </span>
            <span>{step.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function PageHeader({ eyebrow, title, lead, actions, children }) {
  return (
    <header className="page-head">
      <div className="container page-head__inner">
        <div className="page-head__copy">
          {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
          <h1>{title}</h1>
          {lead ? <p className="page-head__lead">{lead}</p> : null}
          {children}
        </div>
        {actions ? <div className="page-head__actions">{actions}</div> : null}
      </div>
    </header>
  );
}

export function SectionHead({ eyebrow, title, text, action, light = false }) {
  return (
    <div className={`section-head ${light ? 'section-head--light' : ''}`}>
      <div>
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h2>{title}</h2>
        {text ? <p>{text}</p> : null}
      </div>
      {action ? <div className="section-head__action">{action}</div> : null}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text, action, compact = false }) {
  return (
    <div className={`empty-state ${compact ? 'empty-state--compact' : ''}`}>
      <span className="empty-state__icon">
        <Icon size={26} />
      </span>
      <h3>{title}</h3>
      {text ? <p>{text}</p> : null}
      {action}
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirmer', onConfirm, onCancel, danger = false }) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onCancel}>
            Annuler
          </button>
          <button type="button" className={danger ? 'btn btn--danger' : 'btn btn--primary'} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="confirm-text">{message}</p>
    </Modal>
  );
}

export function SecureNote({ children }) {
  return (
    <p className="secure-note">
      <ShieldCheck size={16} /> {children}
    </p>
  );
}

export function StockPill({ stock }) {
  if (stock <= 0) return <span className="stock-pill stock-pill--out"><X size={13} /> Rupture</span>;
  if (stock <= 10) return <span className="stock-pill stock-pill--low">{stock} restants</span>;
  return <span className="stock-pill stock-pill--ok">En stock</span>;
}
