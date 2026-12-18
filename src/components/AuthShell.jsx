import { Link } from 'react-router-dom';
import { ArrowRight, Check, Clock, Sparkles, Ticket } from 'lucide-react';
import { PulseMark } from './Logo.jsx';
import { useApp } from '../context/AppContext.jsx';
import { primarySlot, schoolYearShort, slotRange } from '../lib/settings.js';

export default function AuthShell({ eyebrow, title, subtitle, children, footer }) {
  const { db } = useApp();
  const settings = db.settings;
  const slot = primarySlot(settings);

  return (
    <div className="auth-page">
      <div className="container auth-page__inner">
        <div className="auth-card">
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          {subtitle ? <p className="auth-card__sub">{subtitle}</p> : null}
          {children}
          {footer ? <div className="auth-card__footer">{footer}</div> : null}
        </div>

        <aside className="auth-art">
          <div className="auth-art__shape auth-art__shape--one" aria-hidden="true" />
          <div className="auth-art__shape auth-art__shape--two" aria-hidden="true" />
          <div className="auth-art__brand">
            <PulseMark className="auth-art__mark" />
            <span>Foyer<span>Pulse</span></span>
          </div>
          <div className="auth-art__copy">
            <span className="eyebrow eyebrow--light"><Sparkles size={15} /> Le foyer du lycée Saint-Michel</span>
            <h2>Le foyer,<br />dans ta poche.</h2>
            <p>
              Commande ton goûter, inscris-toi aux activités et retrouve ta carte de membre, où que
              tu sois.
            </p>
            <ul className="auth-art__list">
              <li><span><Check size={14} /></span> Commande et paiement au retrait</li>
              <li><span><Ticket size={14} /></span> Ta carte de membre numérique</li>
              <li><span><Clock size={14} /></span> Toutes les activités du foyer</li>
            </ul>
          </div>
          <div className="auth-art__card">
            <div className="auth-art__card-top">
              <span>Carte de membre</span>
              <span>{schoolYearShort(settings)}</span>
            </div>
            <strong>Ton nom</strong>
            <span>Ta classe · carte à demander</span>
            <div className="auth-art__stripe" />
          </div>
          <div className="auth-art__foot">
            <span>{slot ? `${slot.label} · ${slotRange(slot)}` : 'Foyer fermé pour le moment'}</span>
            <Link to="/">Découvrir le foyer <ArrowRight size={14} /></Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
