import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  Check,
  Clock,
  Coffee,
  MapPin,
  ShoppingBag,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { SectionHead } from '../components/UI.jsx';
import { PulseMark } from '../components/Logo.jsx';
import { formatPrice, formatShortDate, formatWeekday, formatTime } from '../lib/utils.js';
import { upcomingActivities, sortedNews } from '../lib/selectors.js';
import { enabledSlots, primarySlot, schoolYearShort, slotRange } from '../lib/settings.js';

const QR_CELLS = [
  1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1,
  0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0,
];

export default function Home() {
  const { db, addToCart, notify, setCartOpen, orderStatus } = useApp();
  const settings = db.settings;
  const slot = primarySlot(settings);
  const hours = enabledSlots(settings);
  const activities = upcomingActivities(db).slice(0, 3);
  const news = sortedNews(db).slice(0, 3);
  const nextActivity = activities[0];
  const picks = db.products.filter((product) => product.active).slice(0, 3);

  const handleAdd = (product) => {
    const result = addToCart(product.id, 1);
    if (result.ok) {
      notify(`${product.name} ajouté au panier.`, 'success');
      setCartOpen(true);
    } else {
      notify(result.error, 'error');
    }
  };

  return (
    <div className="home">
      <section className="hero">
        <div className="hero__shape hero__shape--one" aria-hidden="true" />
        <div className="hero__shape hero__shape--two" aria-hidden="true" />
        <div className="container hero__inner">
          <div className="hero__copy">
            <span className="eyebrow">
              <Sparkles size={15} /> Le foyer du lycée Saint-Michel
            </span>
            <h1>
              Le foyer a du rythme.
              <br />
              <em>Rejoins le pulse.</em>
            </h1>
            <p className="hero__lead">
              Commande ton goûter, inscris-toi aux activités et garde ta carte de membre dans ta
              poche. Tout le foyer, au même endroit.
            </p>
            <div className="hero__actions">
              <Link to="/boutique" className="btn btn--primary btn--lg">
                Découvrir la boutique <ArrowRight size={18} />
              </Link>
              <Link to="/activites" className="btn btn--outline btn--lg">
                Voir les activités
              </Link>
            </div>
            <ul className="hero__proof">
              <li><Clock size={16} /> {slot ? `${slot.label} · ${slotRange(slot)}` : 'Foyer fermé pour le moment'}</li>
              <li><Banknote size={16} /> Paiement au retrait</li>
              <li><Users size={16} /> Fait par les élèves</li>
            </ul>
          </div>

          <div className="hero__art" aria-label="Aperçu de la carte de membre et du foyer">
            <div className="art-blob art-blob--gold" aria-hidden="true" />
            <div className="art-blob art-blob--brick" aria-hidden="true" />
            <div className="member-card-preview">
              <div className="member-card-preview__top">
                <div className="member-card-preview__brand">
                  <PulseMark className="member-card-preview__mark" />
                  <span>FoyerPulse</span>
                </div>
                <span className="member-card-preview__tag">Carte {schoolYearShort(settings)}</span>
              </div>
              <div className="member-card-preview__body">
                <span className="member-card-preview__label">Carte de membre</span>
                <strong>Ton nom</strong>
                <span>Ta classe · Lycée Saint-Michel</span>
              </div>
              <div className="member-card-preview__foot">
                <span>N° à attribuer</span>
                <div className="qr" aria-hidden="true">
                  {QR_CELLS.map((cell, index) => (
                    <span key={index} className={cell ? 'qr__cell qr__cell--on' : 'qr__cell'} />
                  ))}
                </div>
              </div>
            </div>

            <div className="float-card float-card--order">
              <span className="float-card__icon float-card__icon--green">
                <Check size={18} />
              </span>
              <div>
                <strong>Commande au foyer</strong>
                <span>Paiement en espèces au retrait</span>
              </div>
            </div>

            <div className="float-card float-card--next">
              <div className="float-card__date">
                <span>{nextActivity ? formatShortDate(nextActivity.date).split(' ')[0] : '—'}</span>
                <small>{nextActivity ? formatShortDate(nextActivity.date).split(' ')[1] : 'À venir'}</small>
              </div>
              <div>
                <span className="float-card__overline">Prochaine activité</span>
                <strong>{nextActivity ? nextActivity.title : 'Prochaine activité à annoncer'}</strong>
              </div>
            </div>

            <div className="float-card float-card--hours">
              <Clock size={18} />
              <div>
                <strong>{slot ? 'Horaires du foyer' : 'Foyer fermé'}</strong>
                <span>{slot ? `${slot.label} · ${slotRange(slot)}` : 'Horaires à annoncer'}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section services">
        <div className="container">
          <SectionHead
            eyebrow="Trois façons de profiter du foyer"
            title="Un foyer, trois services"
            text="Tout ce dont tu as besoin pour profiter de la pause de midi, sans faire la queue pour rien."
          />
          <div className="service-grid">
            <Link to="/boutique" className="service-card service-card--shop">
              <span className="service-card__num">01</span>
              <span className="service-card__icon"><ShoppingBag size={24} /></span>
              <h3>La boutique</h3>
              <p>Snacks, boissons et goodies préparés par le foyer. Commande en ligne, retrait au comptoir.</p>
              <span className="service-card__link">Commander <ArrowUpRight size={16} /></span>
              <span className="service-card__shape" aria-hidden="true">🥪</span>
            </Link>
            <Link to="/activites" className="service-card service-card--activities">
              <span className="service-card__num">02</span>
              <span className="service-card__icon"><CalendarDays size={24} /></span>
              <h3>Les activités</h3>
              <p>Tournois, soirées jeux et sorties entre élèves. Inscris-toi en un clic, désinscris-toi aussi.</p>
              <span className="service-card__link">Voir le programme <ArrowUpRight size={16} /></span>
              <span className="service-card__shape" aria-hidden="true">🎲</span>
            </Link>
            <Link to="/carte-membre" className="service-card service-card--card">
              <span className="service-card__num">03</span>
              <span className="service-card__icon"><Ticket size={24} /></span>
              <h3>La carte de membre</h3>
              <p>Demande ton adhésion en ligne et retrouve ta carte numérique, avec tous ses avantages.</p>
              <span className="service-card__link">Demander ma carte <ArrowUpRight size={16} /></span>
              <span className="service-card__shape" aria-hidden="true">💳</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="section section--cream">
        <div className="container">
          <SectionHead
            eyebrow="Au programme"
            title="Les prochains rendez-vous"
            text="Les activités du foyer, pensées par les élèves et ouvertes à toutes les classes."
            action={
              <Link to="/activites" className="btn btn--outline btn--sm">
                Tout le programme <ArrowRight size={16} />
              </Link>
            }
          />
          <div className="home-agenda">
            <div className="agenda-list">
              {activities.map((activity, index) => {
                const registered = db.registrations.filter((r) => r.activityId === activity.id).length;
                const places = activity.capacity > 0 ? activity.capacity - registered : null;
                return (
                  <Link to="/activites" className={`agenda-item ${index === 0 ? 'agenda-item--featured' : ''}`} key={activity.id}>
                    <div className={`agenda-date agenda-date--${activity.gradient}`}>
                      <span className="agenda-date__day">{new Date(activity.date).getDate()}</span>
                      <span className="agenda-date__month">
                        {new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(new Date(activity.date)).replace('.', '')}
                      </span>
                    </div>
                    <div className="agenda-item__body">
                      <div className="agenda-item__meta">
                        <span><Clock size={14} /> {formatTime(activity.date)}</span>
                        <span><MapPin size={14} /> {activity.location}</span>
                      </div>
                      <h3>{activity.title}</h3>
                      <p>{activity.description}</p>
                      <div className="agenda-item__foot">
                        <span className={`badge ${places === 0 ? 'badge--red' : 'badge--green'}`}>
                          {places === null ? 'Places libres' : places === 0 ? 'Complet' : `${places} places restantes`}
                        </span>
                        <span className="agenda-item__cta">Je m’inscris <ArrowRight size={15} /></span>
                      </div>
                    </div>
                    <span className={`agenda-emoji agenda-emoji--${activity.gradient}`} aria-hidden="true">{activity.emoji}</span>
                  </Link>
                );
              })}
            </div>

            <aside className="home-hours-card">
              <div className="home-hours-card__top">
                <Coffee size={26} />
                <span className={`badge ${orderStatus.open ? 'badge--green' : 'badge--gold'}`}>
                  {orderStatus.open ? 'Commandes ouvertes' : 'Commandes fermées'}
                </span>
              </div>
              <h3>Passe nous voir</h3>
              <p>La salle du foyer t’accueille aux horaires choisis par l’équipe pour manger, traîner ou donner un coup de main.</p>
              <div className="home-hours">
                {hours.length ? (
                  hours.map((item) => (
                    <div key={item.id}>
                      <span>{item.label}</span><strong>{slotRange(item)}</strong>
                    </div>
                  ))
                ) : (
                  <div><span>Aucun horaire publié</span><strong>—</strong></div>
                )}
              </div>
              <div className="home-hours-card__place">
                <MapPin size={16} /> {settings.location}
              </div>
              <Link to="/actualites" className="home-hours-card__link">
                Les nouvelles du foyer <ArrowRight size={16} />
              </Link>
            </aside>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHead
            eyebrow="Au comptoir"
            title="Les favoris du moment"
            text="Préparés ou sélectionnés par le foyer. Commande maintenant, on prépare pour ton passage."
            action={
              <Link to="/boutique" className="btn btn--outline btn--sm">
                Toute la boutique <ArrowRight size={16} />
              </Link>
            }
          />
          <div className="home-products">
            {picks.map((product) => (
              <article className="mini-product" key={product.id}>
                <div className={`mini-product__visual product-thumb--${product.gradient}`}>
                  <span className="mini-product__emoji">{product.emoji}</span>
                  <span className="mini-product__price">{formatPrice(product.price)}</span>
                </div>
                <div className="mini-product__body">
                  <span className="mini-product__category">{product.category}</span>
                  <h3>{product.name}</h3>
                  <p>{product.description}</p>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => handleAdd(product)}
                    disabled={product.stock <= 0}
                  >
                    {product.stock <= 0 ? 'En rupture' : 'Ajouter au panier'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--cream">
        <div className="container">
          <SectionHead
            eyebrow="Le journal du foyer"
            title="Les dernières nouvelles"
            text="Les annonces, les projets et les petits moments du foyer, publiés par le Bureau."
            action={
              <Link to="/actualites" className="btn btn--outline btn--sm">
                Toutes les actualités <ArrowRight size={16} />
              </Link>
            }
          />
          <div className="home-news">
            {news.map((article, index) => (
              <Link
                to={`/actualites/${article.id}`}
                className={`news-card news-card--home ${index === 0 ? 'news-card--lead' : ''}`}
                key={article.id}
              >
                <div className={`news-card__cover news-cover--${article.gradient}`}>
                  <span className="news-card__emoji">{article.emoji}</span>
                  <span className="news-card__tag">{article.tag}</span>
                </div>
                <div className="news-card__body">
                  <span className="news-card__date">
                    {formatWeekday(article.date)} · {formatShortDate(article.date)}
                  </span>
                  <h3>{article.title}</h3>
                  <p>{article.excerpt}</p>
                  <span className="news-card__link">Lire l’article <ArrowRight size={15} /></span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section membership-cta-section">
        <div className="container">
          <div className="membership-cta">
            <div className="membership-cta__shape membership-cta__shape--one" aria-hidden="true" />
            <div className="membership-cta__shape membership-cta__shape--two" aria-hidden="true" />
            <div className="membership-cta__copy">
              <span className="eyebrow eyebrow--light"><Sparkles size={15} /> Adhésion {settings.schoolYear.replace('-', ' – ')}</span>
              <h2>Ta carte de membre t’ouvre toutes les portes du foyer.</h2>
              <p>
                Demande ton adhésion en quelques secondes, suis sa validation et retrouve ta carte
                numérique dans ton compte. Simple, gratuit et réservé aux élèves du lycée.
              </p>
              <div className="membership-cta__actions">
                <Link to="/carte-membre" className="btn btn--gold btn--lg">
                  Demander ma carte <ArrowRight size={18} />
                </Link>
                <Link to="/inscription" className="btn btn--ghost-light btn--lg">
                  Créer un compte
                </Link>
              </div>
            </div>
            <div className="membership-cta__steps">
              <div className="cta-step">
                <span>1</span>
                <div><strong>Je crée mon compte</strong><p>En une minute, avec ma classe.</p></div>
              </div>
              <div className="cta-step">
                <span>2</span>
                <div><strong>Je demande ma carte</strong><p>Le Bureau vérifie ma demande.</p></div>
              </div>
              <div className="cta-step">
                <span>3</span>
                <div><strong>Ma carte est prête</strong><p>Je la consulte depuis mon téléphone.</p></div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
