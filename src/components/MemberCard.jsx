import { PulseMark } from '../components/Logo.jsx';
import { formatDate } from '../lib/utils.js';
import { useApp } from '../context/AppContext.jsx';

const CELLS = [
  1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1,
  0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0,
];

export default function MemberCard({ membership, compact = false }) {
  const { db } = useApp();
  if (!membership) return null;
  return (
    <div className={`member-card ${compact ? 'member-card--compact' : ''}`}>
      <span className="member-card__orb member-card__orb--one" aria-hidden="true" />
      <span className="member-card__orb member-card__orb--two" aria-hidden="true" />
      <div className="member-card__top">
        <div className="member-card__brand">
          <PulseMark className="member-card__mark" />
          <span>FoyerPulse</span>
        </div>
        <span className="member-card__year">Carte {db.settings.schoolYear.replace('-', ' – ')}</span>
      </div>
      <div className="member-card__middle">
        <span className="member-card__label">Carte de membre</span>
        <strong className="member-card__name">{membership.name}</strong>
        <span className="member-card__class">{membership.classe} · Lycée Saint-Michel</span>
      </div>
      <div className="member-card__bottom">
        <div className="member-card__details">
          <span className="member-card__number">N° {membership.number}</span>
          <span className="member-card__since">
            Adhérent depuis {formatDate(membership.decidedAt || membership.requestedAt, { day: undefined })}
          </span>
        </div>
        <div className="member-card__qr" aria-hidden="true">
          {CELLS.map((cell, index) => (
            <span key={index} className={cell ? 'member-card__qr-cell member-card__qr-cell--on' : 'member-card__qr-cell'} />
          ))}
        </div>
      </div>
      <div className="member-card__footer">
        <span>Foyer des élèves · Lycée Saint-Michel</span>
        <span>Valable pour l’année scolaire</span>
      </div>
    </div>
  );
}
