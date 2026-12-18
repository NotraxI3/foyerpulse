import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, Sparkles } from 'lucide-react';
import Logo from './Logo.jsx';
import { useApp } from '../context/AppContext.jsx';
import { primarySlot, slotRange } from '../lib/settings.js';

export default function Footer() {
  const { db } = useApp();
  const settings = db.settings;
  const slot = primarySlot(settings);

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Logo light />
            <p>
              Le foyer du lycée Saint-Michel, un lieu pour se retrouver, grignoter et lancer de
              beaux projets ensemble.
            </p>
            <div className="footer-badge">
              <Sparkles size={16} />
              <span>Association des élèves · depuis 1998</span>
            </div>
          </div>

          <div className="footer-col">
            <h3>Le foyer</h3>
            <Link to="/boutique">La boutique</Link>
            <Link to="/activites">Les activités</Link>
            <Link to="/carte-membre">La carte de membre</Link>
            <Link to="/actualites">Les actualités</Link>
          </div>

          <div className="footer-col">
            <h3>Nous trouver</h3>
            <span className="footer-info">
              <MapPin size={16} /> {settings.location}
              <br />
              Lycée Saint-Michel
            </span>
            <span className="footer-info">
              <Clock size={16} /> {slot ? `${slot.label}, ${slotRange(slot)}` : 'Foyer fermé pour le moment'}
            </span>
            <a href={`mailto:${settings.email}`} className="footer-info">
              <Mail size={16} /> {settings.email}
            </a>
          </div>

          <div className="footer-join">
            <h3>Rejoins le foyer</h3>
            <p>Ta carte, tes avantages et toutes tes commandes au même endroit.</p>
            <Link to="/carte-membre" className="btn btn--gold btn--block">
              Demander ma carte
            </Link>
            <Link to="/connexion" className="footer-login">
              Déjà membre ? Se connecter
            </Link>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} FoyerPulse · Lycée Saint-Michel</span>
          <span>Fait avec soin par les élèves, pour les élèves.</span>
        </div>
      </div>
    </footer>
  );
}
