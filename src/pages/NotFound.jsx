import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="notfound">
      <div className="container notfound__inner">
        <span className="notfound__code">404</span>
        <span className="notfound__icon"><Compass size={30} /></span>
        <h1>Cette page a filé au foyer…</h1>
        <p>La page que tu cherches n’existe pas ou a été déplacée. Pas de panique, on te ramène.</p>
        <div className="notfound__actions">
          <Link to="/" className="btn btn--primary btn--lg">
            <Home size={18} /> Retour à l’accueil
          </Link>
          <Link to="/boutique" className="btn btn--outline btn--lg">
            <ArrowLeft size={18} /> Voir la boutique
          </Link>
        </div>
      </div>
    </div>
  );
}
