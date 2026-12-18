import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Package,
  Pencil,
  ShoppingBag,
  Ticket,
  User,
} from 'lucide-react';
import {
  PageHeader,
  EmptyState,
  OrderStatusBadge,
  OrderTimeline,
  MembershipStatusBadge,
  ClassSelect,
} from '../components/UI.jsx';
import MemberCard from '../components/MemberCard.jsx';
import { useApp } from '../context/AppContext.jsx';
import {
  getMembership,
  ordersForUser,
  registrationsForUser,
  upcomingActivities,
} from '../lib/selectors.js';
import { ROLE_LABELS, formatDate, formatDateTime, formatPrice, formatTime, fullName, initials } from '../lib/utils.js';

const TABS = [
  { key: 'apercu', label: 'Vue d’ensemble', icon: User },
  { key: 'commandes', label: 'Mes commandes', icon: Package },
  { key: 'activites', label: 'Mes activités', icon: CalendarDays },
  { key: 'carte', label: 'Ma carte', icon: Ticket },
  { key: 'infos', label: 'Mes informations', icon: Pencil },
];

export default function Account() {
  const {
    currentUser,
    db,
    isStaff,
    logout,
    notify,
    cancelActivity,
    updateProfile,
  } = useApp();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(params.get('onglet') || 'apercu');
  const [profile, setProfile] = useState({
    firstName: currentUser.firstName,
    lastName: currentUser.lastName,
    classe: currentUser.classe,
    email: currentUser.email,
  });
  const [profileError, setProfileError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const requested = params.get('onglet');
    if (requested && TABS.some((item) => item.key === requested)) setTab(requested);
  }, [params]);

  useEffect(() => {
    if (params.get('acces') === 'bureau') {
      notify('L’espace Bureau est réservé aux membres du Bureau et au propriétaire.', 'error', 'Accès réservé');
      setParams({ onglet: 'apercu' }, { replace: true });
    }
  }, [params, notify, setParams]);

  const membership = getMembership(db, currentUser.id);
  const orders = ordersForUser(db, currentUser.id);
  const registrations = registrationsForUser(db, currentUser.id);
  const upcomingRegistrations = registrations.filter(
    (registration) => new Date(registration.activity.date).getTime() >= Date.now(),
  );
  const nextActivities = upcomingActivities(db).slice(0, 2);
  const pendingOrders = orders.filter((order) => order.status !== 'recuperee');

  const selectTab = (key) => {
    setTab(key);
    setParams(key === 'apercu' ? {} : { onglet: key }, { replace: true });
  };

  const handleLogout = () => {
    logout();
    notify('Tu es bien déconnecté.', 'info', 'À bientôt');
    navigate('/');
  };

  const handleCancel = async (activity) => {
    const result = await cancelActivity(activity.id);
    if (result.ok) notify(`Inscription à « ${activity.title} » annulée.`, 'info');
    else notify(result.error, 'error');
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileError('');
    const result = await updateProfile(profile);
    if (!result.ok) {
      setProfileError(result.error);
      notify(result.error, 'error');
      return;
    }
    notify('Tes informations ont bien été mises à jour.', 'success', 'Profil enregistré');
  };

  return (
    <div className="account-page">
      <PageHeader
        eyebrow="Mon espace"
        title={`Bonjour, ${currentUser.firstName} !`}
        lead="Retrouve tes commandes, tes activités et ta carte de membre en un seul endroit."
        actions={
          <div className="account-identity">
            <span className="avatar avatar--lg">{initials(currentUser.firstName, currentUser.lastName)}</span>
            <div>
              <strong>{fullName(currentUser)}</strong>
              <span>{ROLE_LABELS[currentUser.role]} · {currentUser.classe}</span>
            </div>
            {isStaff ? (
              <Link to="/bureau" className="btn btn--dark btn--sm">
                <LayoutDashboard size={16} /> Bureau
              </Link>
            ) : null}
          </div>
        }
      />

      <section className="section section--tight">
        <div className="container">
          <div className="account-tabs" role="tablist" aria-label="Mon compte">
            {TABS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.key}
                  className={`account-tab ${tab === item.key ? 'account-tab--active' : ''}`}
                  onClick={() => selectTab(item.key)}
                >
                  <Icon size={17} /> {item.label}
                </button>
              );
            })}
          </div>

          {tab === 'apercu' ? (
            <div className="account-overview">
              <div className="account-stats">
                <div className="account-stat">
                  <span className="account-stat__icon"><Package size={20} /></span>
                  <div><strong>{pendingOrders.length}</strong><span>commande{pendingOrders.length > 1 ? 's' : ''} en cours</span></div>
                </div>
                <div className="account-stat">
                  <span className="account-stat__icon"><CalendarDays size={20} /></span>
                  <div><strong>{upcomingRegistrations.length}</strong><span>activité{upcomingRegistrations.length > 1 ? 's' : ''} à venir</span></div>
                </div>
                <div className="account-stat">
                  <span className="account-stat__icon"><Ticket size={20} /></span>
                  <div>
                    <strong>{membership?.status === 'validee' ? 'Active' : membership?.status === 'en_attente' ? 'En attente' : 'À demander'}</strong>
                    <span>carte de membre</span>
                  </div>
                </div>
              </div>

              <div className="account-columns">
                <div className="account-panel">
                  <div className="account-panel__head">
                    <h2>Mes dernières commandes</h2>
                    <button type="button" className="text-link" onClick={() => selectTab('commandes')}>
                      Tout voir <ArrowRight size={15} />
                    </button>
                  </div>
                  {orders.length ? (
                    <div className="mini-orders">
                      {orders.slice(0, 2).map((order) => (
                        <div className="mini-order" key={order.id}>
                          <div>
                            <span className="mini-order__ref">{order.ref}</span>
                            <span className="mini-order__date">{formatDateTime(order.createdAt)}</span>
                          </div>
                          <div className="mini-order__right">
                            <strong>{formatPrice(order.total)}</strong>
                            <OrderStatusBadge status={order.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      compact
                      icon={ShoppingBag}
                      title="Aucune commande"
                      text="Ton premier goûter du foyer t’attend à la boutique."
                      action={<Link to="/boutique" className="btn btn--outline btn--sm">Voir la boutique</Link>}
                    />
                  )}
                </div>

                <div className="account-panel">
                  <div className="account-panel__head">
                    <h2>Mes prochaines activités</h2>
                    <button type="button" className="text-link" onClick={() => selectTab('activites')}>
                      Tout voir <ArrowRight size={15} />
                    </button>
                  </div>
                  {upcomingRegistrations.length ? (
                    <div className="mini-activities">
                      {upcomingRegistrations.slice(0, 2).map((registration) => (
                        <div className="mini-activity" key={registration.id}>
                          <span className={`mini-activity__date activity-visual--${registration.activity.gradient}`}>
                            {new Date(registration.activity.date).getDate()}
                            <small>{new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(new Date(registration.activity.date))}</small>
                          </span>
                          <div>
                            <strong>{registration.activity.title}</strong>
                            <span><Clock size={13} /> {formatTime(registration.activity.date)} · {registration.activity.location}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      compact
                      icon={CalendarDays}
                      title="Aucune inscription"
                      text="Le foyer prépare plein de rendez-vous pour toi."
                      action={<Link to="/activites" className="btn btn--outline btn--sm">Voir les activités</Link>}
                    />
                  )}
                </div>
              </div>

              <div className="account-membership-strip">
                <div className="account-membership-strip__icon"><Ticket size={24} /></div>
                <div>
                  <h3>
                    {membership?.status === 'validee'
                      ? 'Ta carte de membre est active'
                      : membership?.status === 'en_attente'
                        ? 'Ta demande de carte est en attente'
                        : 'Tu n’as pas encore de carte de membre'}
                  </h3>
                  <p>
                    {membership?.status === 'validee'
                      ? 'Retrouve ta carte numérique et ton numéro de membre.'
                      : membership?.status === 'en_attente'
                        ? 'Le Bureau examine ta demande. Tu recevras ta carte dès validation.'
                        : 'Demande ton adhésion gratuite pour profiter des avantages du foyer.'}
                  </p>
                </div>
                {membership?.status === 'validee' ? (
                  <button type="button" className="btn btn--primary btn--sm" onClick={() => selectTab('carte')}>
                    Voir ma carte
                  </button>
                ) : (
                  <Link to="/carte-membre" className="btn btn--primary btn--sm">
                    {membership?.status === 'en_attente' ? 'Suivre ma demande' : 'Demander ma carte'}
                  </Link>
                )}
              </div>

              <div className="account-panel">
                <div className="account-panel__head">
                  <h2>À ne pas manquer au foyer</h2>
                  <Link to="/activites" className="text-link">Tout le programme <ArrowRight size={15} /></Link>
                </div>
                <div className="account-suggestions">
                  {nextActivities.map((activity) => (
                    <Link to="/activites" className="suggestion" key={activity.id}>
                      <span className={`suggestion__emoji activity-visual--${activity.gradient}`}>{activity.emoji}</span>
                      <div>
                        <strong>{activity.title}</strong>
                        <span><CalendarDays size={13} /> {formatDate(activity.date)} · {activity.location}</span>
                      </div>
                      <ArrowRight size={16} />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'commandes' ? (
            <div className="account-section">
              <div className="account-section__head">
                <div>
                  <h2>Mes commandes</h2>
                  <p>Suis l’avancement de ta commande : en attente, prête, puis récupérée.</p>
                </div>
                <Link to="/boutique" className="btn btn--outline btn--sm">
                  <ShoppingBag size={16} /> Commander
                </Link>
              </div>
              {orders.length ? (
                <div className="order-list">
                  {orders.map((order) => (
                    <article className="order-card" key={order.id}>
                      <div className="order-card__head">
                        <div>
                          <span className="order-card__ref">Commande {order.ref}</span>
                          <span className="order-card__date">{formatDateTime(order.createdAt)}</span>
                        </div>
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <div className="order-card__items">
                        {order.items.map((item) => (
                          <div className="order-item" key={`${order.id}-${item.productId}`}>
                            <span className="order-item__emoji">{item.emoji || '🍽️'}</span>
                            <span className="order-item__name">{item.name} <small>× {item.qty}</small></span>
                            <span>{formatPrice(item.price * item.qty)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="order-card__foot">
                        <OrderTimeline status={order.status} />
                        <div className="order-card__total">
                          <span>Total à régler en espèces</span>
                          <strong>{formatPrice(order.total)}</strong>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={ShoppingBag}
                  title="Aucune commande pour le moment"
                  text="Parcours la boutique du foyer et commande ton premier goûter. Tu paieras en espèces au retrait."
                  action={<Link to="/boutique" className="btn btn--primary">Découvrir la boutique</Link>}
                />
              )}
            </div>
          ) : null}

          {tab === 'activites' ? (
            <div className="account-section">
              <div className="account-section__head">
                <div>
                  <h2>Mes activités</h2>
                  <p>Gère tes inscriptions : une place se libère pour un autre élève si tu te désinscris.</p>
                </div>
                <Link to="/activites" className="btn btn--outline btn--sm">
                  <CalendarDays size={16} /> Voir le programme
                </Link>
              </div>
              {upcomingRegistrations.length ? (
                <div className="account-activity-list">
                  {upcomingRegistrations.map((registration) => (
                    <article className="account-activity" key={registration.id}>
                      <span className={`account-activity__date activity-visual--${registration.activity.gradient}`}>
                        <strong>{new Date(registration.activity.date).getDate()}</strong>
                        <small>{new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(new Date(registration.activity.date))}</small>
                      </span>
                      <div className="account-activity__body">
                        <h3>{registration.activity.title}</h3>
                        <div className="account-activity__meta">
                          <span><Clock size={14} /> {formatTime(registration.activity.date)}</span>
                          <span><MapPin size={14} /> {registration.activity.location}</span>
                        </div>
                      </div>
                      <div className="account-activity__actions">
                        <span className="badge badge--green"><CheckCircle2 size={13} /> Inscrit</span>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => handleCancel(registration.activity)}
                        >
                          Me désinscrire
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={CalendarDays}
                  title="Aucune activité à venir"
                  text="Jette un œil au programme : tournois, soirées jeux, ateliers et sorties."
                  action={<Link to="/activites" className="btn btn--primary">Voir les activités</Link>}
                />
              )}
            </div>
          ) : null}

          {tab === 'carte' ? (
            <div className="account-section">
              <div className="account-section__head">
                <div>
                  <h2>Ma carte de membre</h2>
                  <p>Ta carte numérique est personnelle et valable pour l’année scolaire.</p>
                </div>
                {membership ? <MembershipStatusBadge status={membership.status} /> : null}
              </div>
              {membership?.status === 'validee' ? (
                <div className="account-card-layout">
                  <MemberCard membership={membership} />
                  <div className="account-card-side">
                    <h3>Une carte, des avantages</h3>
                    <ul className="benefit-list benefit-list--compact">
                      <li><span><Ticket size={17} /></span><div><strong>Activités</strong><p>Accès prioritaire aux sorties et tournois.</p></div></li>
                      <li><span><ShoppingBag size={17} /></span><div><strong>Boutique</strong><p>Offres réservées aux adhérents.</p></div></li>
                      <li><span><CheckCircle2 size={17} /></span><div><strong>Vie du foyer</strong><p>Une voix lors des décisions du foyer.</p></div></li>
                    </ul>
                    <Link to="/carte-membre" className="btn btn--outline btn--block">
                      Gérer mon adhésion
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="membership-mini-status">
                  {membership?.status === 'en_attente' ? (
                    <>
                      <span className="membership-mini-status__icon"><Clock size={26} /></span>
                      <h3>Demande en attente de validation</h3>
                      <p>
                        Ta demande du {formatDate(membership.requestedAt)} a bien été reçue. Le Bureau
                        la valide sous quelques jours.
                      </p>
                      <MembershipStatusBadge status={membership.status} />
                    </>
                  ) : (
                    <>
                      <span className="membership-mini-status__icon"><Ticket size={26} /></span>
                      <h3>{membership?.status === 'revoquee' ? 'Adhésion révoquée' : 'Pas encore de carte'}</h3>
                      <p>
                        {membership?.status === 'revoquee'
                          ? 'Ton adhésion a été révoquée par le Bureau. Tu peux envoyer une nouvelle demande.'
                          : 'Demande ton adhésion gratuite pour retrouver ta carte numérique ici.'}
                      </p>
                      <Link to="/carte-membre" className="btn btn--primary">
                        {membership?.status === 'revoquee' ? 'Faire une nouvelle demande' : 'Demander ma carte'}
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>
          ) : null}

          {tab === 'infos' ? (
            <div className="account-section account-infos">
              <div className="account-section__head">
                <div>
                  <h2>Mes informations</h2>
                  <p>Garde tes coordonnées à jour pour que le Bureau puisse te joindre.</p>
                </div>
                <span className="badge badge--neutral"><Lock size={13} /> Données protégées</span>
              </div>
              <div className="account-infos__grid">
                <form className="form account-form" onSubmit={saveProfile}>
                  <div className="form__row">
                    <label className="field">
                      <span>Prénom</span>
                      <input type="text" value={profile.firstName} onChange={(event) => setProfile({ ...profile, firstName: event.target.value })} required />
                    </label>
                    <label className="field">
                      <span>Nom</span>
                      <input type="text" value={profile.lastName} onChange={(event) => setProfile({ ...profile, lastName: event.target.value })} required />
                    </label>
                  </div>
                  <label className="field">
                    <span>Classe</span>
                    <ClassSelect value={profile.classe} onChange={(event) => setProfile({ ...profile, classe: event.target.value })} id="profile-classe" />
                  </label>
                  <label className="field">
                    <span>Adresse e-mail</span>
                    <input type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} required />
                  </label>
                  {profileError ? <p className="form__error">{profileError}</p> : null}
                  <button type="submit" className="btn btn--primary">Enregistrer mes informations</button>
                </form>
                <aside className="account-security">
                  <span className="account-security__icon"><Lock size={22} /></span>
                  <h3>Ton compte, tes données</h3>
                  <p>
                    Seuls le Bureau et le propriétaire du foyer peuvent consulter les informations
                    nécessaires au suivi de tes commandes, inscriptions et adhésions.
                  </p>
                  <dl className="detail-list detail-list--compact">
                    <div><dt>Compte créé le</dt><dd>{formatDate(currentUser.createdAt)}</dd></div>
                    <div><dt>Rôle</dt><dd>{ROLE_LABELS[currentUser.role]}</dd></div>
                    <div><dt>Classe</dt><dd>{currentUser.classe}</dd></div>
                  </dl>
                  <button type="button" className="btn btn--ghost btn--block" onClick={handleLogout}>
                    <LogOut size={16} /> Se déconnecter
                  </button>
                </aside>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
