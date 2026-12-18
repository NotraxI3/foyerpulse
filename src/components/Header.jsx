import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ChevronDown,
  Clock,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  ShoppingBag,
  Ticket,
  User,
  X,
} from 'lucide-react';
import Logo from './Logo.jsx';
import { useApp } from '../context/AppContext.jsx';
import { ROLE_LABELS, fullName, initials } from '../lib/utils.js';
import { primarySlot, slotRange } from '../lib/settings.js';

const NAV = [
  { to: '/', label: 'Accueil', end: true },
  { to: '/boutique', label: 'Boutique' },
  { to: '/activites', label: 'Activités' },
  { to: '/carte-membre', label: 'Carte de membre' },
  { to: '/actualites', label: 'Actualités' },
];

export default function Header() {
  const { db, currentUser, isStaff, cartCount, setCartOpen, logout, notify } = useApp();
  const settings = db.settings;
  const slot = primarySlot(settings);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const menuRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
    setUserOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setUserOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('no-scroll', mobileOpen);
    return () => document.body.classList.remove('no-scroll');
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    notify('Tu es bien déconnecté. À très vite au foyer !', 'info', 'À bientôt');
    navigate('/');
  };

  const navLinks = NAV.map((item) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      className={({ isActive }) => `nav__link ${isActive ? 'nav__link--active' : ''}`}
    >
      {item.label}
    </NavLink>
  ));

  return (
    <>
      <div className="topbar">
        <div className="container topbar__inner">
          <span className="topbar__item">
            <Clock size={14} /> {slot ? `${slot.label} · ${slotRange(slot)}` : 'Foyer fermé pour le moment'}
          </span>
          <span className="topbar__item topbar__item--place">
            <MapPin size={14} /> {settings.location}
          </span>
          <span className="topbar__note">
            <ShoppingBag size={14} /> Paiement en espèces au retrait
          </span>
        </div>
      </div>

      <header className="site-header">
        <div className="container site-header__inner">
          <Logo />

          <nav className="nav" aria-label="Navigation principale">
            {navLinks}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="cart-btn"
              onClick={() => setCartOpen(true)}
              aria-label={`Ouvrir le panier, ${cartCount} article${cartCount > 1 ? 's' : ''}`}
            >
              <ShoppingBag size={20} />
              <span className="cart-btn__label">Panier</span>
              {cartCount > 0 ? <span className="cart-btn__count">{cartCount}</span> : null}
            </button>

            {currentUser ? (
              <div className="user-menu" ref={menuRef}>
                <button
                  type="button"
                  className="user-menu__trigger"
                  onClick={() => setUserOpen((value) => !value)}
                  aria-expanded={userOpen}
                  aria-haspopup="menu"
                >
                  <span className="avatar avatar--sm">{initials(currentUser.firstName, currentUser.lastName)}</span>
                  <span className="user-menu__name">{currentUser.firstName}</span>
                  <ChevronDown size={15} className={userOpen ? 'rotate' : ''} />
                </button>
                {userOpen ? (
                  <div className="user-menu__panel" role="menu">
                    <div className="user-menu__head">
                      <span className="avatar">{initials(currentUser.firstName, currentUser.lastName)}</span>
                      <div>
                        <strong>{fullName(currentUser)}</strong>
                        <span className={`role-pill role-pill--${currentUser.role}`}>
                          {ROLE_LABELS[currentUser.role]}
                        </span>
                      </div>
                    </div>
                    <Link to="/compte" className="user-menu__item" role="menuitem">
                      <User size={17} /> Mon compte
                    </Link>
                    <Link to="/carte-membre" className="user-menu__item" role="menuitem">
                      <Ticket size={17} /> Ma carte de membre
                    </Link>
                    <Link to="/compte?onglet=activites" className="user-menu__item" role="menuitem">
                      <CalendarDays size={17} /> Mes activités
                    </Link>
                    {isStaff ? (
                      <Link to="/bureau" className="user-menu__item user-menu__item--admin" role="menuitem">
                        <LayoutDashboard size={17} /> Espace Bureau
                      </Link>
                    ) : null}
                    <button type="button" className="user-menu__item user-menu__item--out" onClick={handleLogout} role="menuitem">
                      <LogOut size={17} /> Se déconnecter
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="auth-actions">
                <Link to="/connexion" className="btn btn--ghost btn--sm">
                  Se connecter
                </Link>
                <Link to="/inscription" className="btn btn--primary btn--sm header-join">
                  Créer un compte
                </Link>
              </div>
            )}

            <button
              type="button"
              className="icon-btn menu-toggle"
              onClick={() => setMobileOpen(true)}
              aria-label="Ouvrir le menu"
              aria-expanded={mobileOpen}
            >
              <Menu size={24} />
            </button>
          </div>
        </div>
      </header>

      <div className={`mobile-drawer ${mobileOpen ? 'mobile-drawer--open' : ''}`} aria-hidden={!mobileOpen}>
        <button
          type="button"
          className="mobile-drawer__scrim"
          onClick={() => setMobileOpen(false)}
          aria-label="Fermer le menu"
          tabIndex={-1}
        />
        <div className="mobile-drawer__panel">
          <div className="mobile-drawer__head">
            <Logo />
            <button type="button" className="icon-btn" onClick={() => setMobileOpen(false)} aria-label="Fermer le menu">
              <X size={22} />
            </button>
          </div>
          <nav className="mobile-nav" aria-label="Navigation mobile">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `mobile-nav__link ${isActive ? 'mobile-nav__link--active' : ''}`}
              >
                <span>{item.label}</span>
                <span className="mobile-nav__arrow">→</span>
              </NavLink>
            ))}
          </nav>
          <div className="mobile-drawer__account">
            {currentUser ? (
              <>
                <div className="mobile-account">
                  <span className="avatar">{initials(currentUser.firstName, currentUser.lastName)}</span>
                  <div>
                    <strong>{fullName(currentUser)}</strong>
                    <span>{ROLE_LABELS[currentUser.role]} · {currentUser.classe}</span>
                  </div>
                </div>
                <Link to="/compte" className="btn btn--dark btn--block">
                  Mon compte
                </Link>
                {isStaff ? (
                  <Link to="/bureau" className="btn btn--outline btn--block">
                    Espace Bureau
                  </Link>
                ) : null}
                <button type="button" className="btn btn--ghost btn--block" onClick={handleLogout}>
                  Se déconnecter
                </button>
              </>
            ) : (
              <>
                <p>Connecte-toi pour commander, t’inscrire et retrouver ta carte.</p>
                <Link to="/connexion" className="btn btn--primary btn--block">
                  Se connecter
                </Link>
                <Link to="/inscription" className="btn btn--outline btn--block">
                  Créer un compte
                </Link>
              </>
            )}
          </div>
          <div className="mobile-drawer__hours">
            <Clock size={15} /> {slot ? `${slot.label}, ${slotRange(slot)}` : 'Foyer fermé pour le moment'}
          </div>
        </div>
      </div>
    </>
  );
}
