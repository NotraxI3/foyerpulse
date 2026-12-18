import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  Lock,
  MapPin,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { PageHeader, EmptyState, SectionHead } from '../components/UI.jsx';
import { useApp } from '../context/AppContext.jsx';
import { formatDate, formatPrice, formatTime } from '../lib/utils.js';
import { upcomingActivities, pastActivities } from '../lib/selectors.js';

function ActivityCard({ activity, past = false }) {
  const { db, currentUser, signupActivity, cancelActivity, notify } = useApp();
  const navigate = useNavigate();
  const registrations = db.registrations.filter((registration) => registration.activityId === activity.id);
  const registered = currentUser
    ? registrations.some((registration) => registration.userId === currentUser.id)
    : false;
  const places = activity.capacity > 0 ? activity.capacity - registrations.length : null;
  const full = places !== null && places <= 0 && !registered;
  const ratio = activity.capacity > 0 ? Math.min(100, (registrations.length / activity.capacity) * 100) : 0;

  const handleSignup = async () => {
    if (!currentUser) {
      navigate(`/connexion?redirect=${encodeURIComponent('/activites')}`);
      notify('Connecte-toi pour t’inscrire à cette activité.', 'info', 'Un compte est nécessaire');
      return;
    }
    const result = await signupActivity(activity.id);
    if (result.ok) {
      notify(`Tu es inscrit à « ${activity.title} ». À très vite !`, 'success', 'Inscription confirmée');
    } else {
      notify(result.error, 'error');
    }
  };

  const handleCancel = async () => {
    const result = await cancelActivity(activity.id);
    if (result.ok) {
      notify(`Ton inscription à « ${activity.title} » a été annulée.`, 'info');
    } else {
      notify(result.error, 'error');
    }
  };

  return (
    <article className={`activity-card ${past ? 'activity-card--past' : ''}`}>
      <div className={`activity-card__visual activity-visual--${activity.gradient}`}>
        <span className="activity-card__emoji" aria-hidden="true">{activity.emoji}</span>
        <div className="activity-card__datebox">
          <span className="activity-card__day">{new Date(activity.date).getDate()}</span>
          <span className="activity-card__month">
            {new Intl.DateTimeFormat('fr-FR', { month: 'long' }).format(new Date(activity.date))}
          </span>
        </div>
        {!past && registered ? (
          <span className="activity-card__registered"><Check size={14} /> Inscrit</span>
        ) : null}
        {past ? <span className="activity-card__past-badge">Terminée</span> : null}
      </div>
      <div className="activity-card__body">
        <div className="activity-card__meta">
          <span><CalendarDays size={14} /> {formatDate(activity.date)}</span>
          <span><Clock size={14} /> {formatTime(activity.date)}{activity.endDate ? ` – ${formatTime(activity.endDate)}` : ''}</span>
          <span><MapPin size={14} /> {activity.location}</span>
        </div>
        <h2>{activity.title}</h2>
        <p>{activity.description}</p>
        <div className="activity-card__tags">
          <span className={`badge ${activity.price > 0 ? 'badge--gold' : 'badge--green'}`}>
            {activity.price > 0 ? formatPrice(activity.price) : 'Gratuit'}
          </span>
          <span className="badge badge--neutral"><Users size={13} /> {registrations.length} inscrit{registrations.length > 1 ? 's' : ''}</span>
          {places !== null && !past ? (
            <span className={`badge ${full ? 'badge--red' : 'badge--green'}`}>
              {full ? 'Complet' : `${places} place${places > 1 ? 's' : ''} restante${places > 1 ? 's' : ''}`}
            </span>
          ) : null}
        </div>

        {!past && activity.capacity > 0 ? (
          <div className="capacity">
            <div className="capacity__bar">
              <span style={{ width: `${registered && full ? 100 : ratio}%` }} />
            </div>
            <span className="capacity__label">
              {registered && full ? activity.capacity : registrations.length} / {activity.capacity} places
            </span>
          </div>
        ) : null}

        {!past ? (
          <div className="activity-card__actions">
            {registered ? (
              <>
                <button type="button" className="btn btn--success-soft" onClick={handleCancel}>
                  <Check size={17} /> Inscrit · Me désinscrire
                </button>
                <span className="activity-card__hint">Une place t’est réservée.</span>
              </>
            ) : full ? (
              <button type="button" className="btn btn--disabled" disabled>
                Activité complète
              </button>
            ) : (
              <button type="button" className="btn btn--primary" onClick={handleSignup}>
                {currentUser ? 'Je m’inscris' : 'Se connecter pour s’inscrire'} <ArrowRight size={16} />
              </button>
            )}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export default function Activities() {
  const { db, currentUser } = useApp();
  const [tab, setTab] = useState('upcoming');

  const upcoming = useMemo(() => upcomingActivities(db), [db]);
  const past = useMemo(() => pastActivities(db), [db]);
  const mine = useMemo(
    () =>
      currentUser
        ? upcoming.filter((activity) =>
            db.registrations.some(
              (registration) =>
                registration.activityId === activity.id && registration.userId === currentUser.id,
            ),
          )
        : [],
    [currentUser, db, upcoming],
  );

  const shown = tab === 'past' ? past : tab === 'mine' ? mine : upcoming;

  return (
    <div className="activities-page">
      <PageHeader
        eyebrow="La vie du foyer"
        title="Des activités pour souffler entre deux cours"
        lead="Tournois, ateliers, soirées et sorties : le foyer organise des moments ouverts à tous les élèves. Inscris-toi en un clic, désinscris-toi aussi."
        actions={
          <Link to={currentUser ? '/compte?onglet=activites' : '/connexion?redirect=/activites'} className="btn btn--outline">
            <Ticket size={18} /> Mes inscriptions
          </Link>
        }
      >
        <div className="activities-highlight">
          <Sparkles size={16} />
          <span>{upcoming.length} rendez-vous à venir</span>
          <span className="activities-highlight__dot" />
          <span>Inscription gratuite pour les adhérents</span>
        </div>
      </PageHeader>

      <section className="section section--tight">
        <div className="container">
          <div className="tabs-line">
            <div className="filter-chips" role="tablist" aria-label="Filtrer les activités">
              <button type="button" role="tab" aria-selected={tab === 'upcoming'} className={`chip ${tab === 'upcoming' ? 'chip--active' : ''}`} onClick={() => setTab('upcoming')}>
                À venir
              </button>
              <button type="button" role="tab" aria-selected={tab === 'mine'} className={`chip ${tab === 'mine' ? 'chip--active' : ''}`} onClick={() => setTab('mine')}>
                Mes inscriptions
              </button>
              <button type="button" role="tab" aria-selected={tab === 'past'} className={`chip ${tab === 'past' ? 'chip--active' : ''}`} onClick={() => setTab('past')}>
                Passées
              </button>
            </div>
            <span className="tabs-line__count">{shown.length} activité{shown.length > 1 ? 's' : ''}</span>
          </div>

          {tab === 'mine' && !currentUser ? (
            <EmptyState
              icon={Lock}
              title="Connecte-toi pour voir tes inscriptions"
              text="Retrouve les activités auxquelles tu participes et gère tes places depuis ton compte."
              action={
                <Link to="/connexion?redirect=/activites" className="btn btn--primary">
                  Se connecter
                </Link>
              }
            />
          ) : shown.length ? (
            <div className="activity-grid">
              {shown.map((activity) => (
                <ActivityCard activity={activity} key={activity.id} past={tab === 'past'} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={CalendarDays}
              title={tab === 'mine' ? 'Aucune inscription pour le moment' : 'Pas encore d’activité passée'}
              text={
                tab === 'mine'
                  ? 'Parcours les activités à venir et inscris-toi à celle qui te tente.'
                  : 'Les activités terminées apparaîtront ici.'
              }
              action={
                tab === 'mine' ? (
                  <button type="button" className="btn btn--primary" onClick={() => setTab('upcoming')}>
                    Voir les activités à venir
                  </button>
                ) : null
              }
            />
          )}
        </div>
      </section>

      <section className="section section--cream">
        <div className="container">
          <SectionHead
            eyebrow="Envie de proposer une idée ?"
            title="Le foyer, c’est aussi toi"
            text="Un tournoi, une soirée, une sortie ? Les idées des élèves font vivre le foyer. Parle-en au Bureau ou passe à la salle."
          />
          <div className="activities-note-grid">
            <div className="activities-note">
              <span className="activities-note__icon"><Users size={22} /></span>
              <h3>Ouvert à toutes les classes</h3>
              <p>Les activités sont pensées pour rassembler les élèves, de la seconde à la terminale.</p>
            </div>
            <div className="activities-note">
              <span className="activities-note__icon"><Ticket size={22} /></span>
              <h3>Adhésion recommandée</h3>
              <p>Certaines activités sont gratuites ou prioritaires pour les adhérents du foyer.</p>
              <Link to="/carte-membre" className="activities-note__link">Demander ma carte <ArrowRight size={15} /></Link>
            </div>
            <div className="activities-note">
              <span className="activities-note__icon"><Sparkles size={22} /></span>
              <h3>Une place se libère ?</h3>
              <p>Désinscris-toi depuis ton compte pour permettre à un autre élève de participer.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
