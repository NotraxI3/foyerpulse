import { Link } from 'react-router-dom';

export function PulseMark({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="1.5" y="1.5" width="45" height="45" rx="14" fill="currentColor" />
      <path
        d="M8 26h7.5l3.6-8.6 6 17.2 4-11.1 2.6 5.4H40"
        stroke="#F4C95D"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Logo({ light = false, to = '/' }) {
  return (
    <Link to={to} className={`brand ${light ? 'brand--light' : ''}`} aria-label="FoyerPulse, accueil">
      <PulseMark className="brand__mark" />
      <span className="brand__text">
        <span className="brand__name">
          Foyer<span>Pulse</span>
        </span>
        <span className="brand__sub">Lycée Saint-Michel</span>
      </span>
    </Link>
  );
}
