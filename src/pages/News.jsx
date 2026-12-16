import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, CalendarDays, Newspaper, Sparkles } from 'lucide-react';
import { PageHeader, EmptyState } from '../components/UI.jsx';
import { useApp } from '../context/AppContext.jsx';
import { formatDate, formatWeekday } from '../lib/utils.js';
import { sortedNews } from '../lib/selectors.js';

export default function News() {
  const { db } = useApp();
  const [tag, setTag] = useState('Toutes');
  const all = useMemo(() => sortedNews(db), [db]);
  const tags = useMemo(() => ['Toutes', ...Array.from(new Set(all.map((article) => article.tag)))], [all]);
  const filtered = tag === 'Toutes' ? all : all.filter((article) => article.tag === tag);
  const lead = filtered[0];
  const rest = filtered.slice(1);

  return (
    <div className="news-page">
      <PageHeader
        eyebrow="Le journal du foyer"
        title="Les actualités du foyer"
        lead="Annonces, projets, événements et petites victoires : retrouve tout ce qui fait vivre le foyer au quotidien."
        actions={
          <span className="page-head__pill">
            <Newspaper size={17} /> Publié par le Bureau
          </span>
        }
      >
        <div className="news-tagline">
          <Sparkles size={16} /> {all.length} articles à découvrir
        </div>
      </PageHeader>

      <section className="section section--tight">
        <div className="container">
          <div className="filter-chips news-filters" role="group" aria-label="Filtrer les actualités">
            {tags.map((item) => (
              <button
                key={item}
                type="button"
                className={`chip ${tag === item ? 'chip--active' : ''}`}
                onClick={() => setTag(item)}
                aria-pressed={tag === item}
              >
                {item}
              </button>
            ))}
          </div>

          {!filtered.length ? (
            <EmptyState
              icon={Newspaper}
              title="Aucune actualité dans cette rubrique"
              text="Le Bureau prépare peut-être quelque chose. Reviens bientôt ou parcours les autres rubriques."
              action={
                <button type="button" className="btn btn--outline" onClick={() => setTag('Toutes')}>
                  Voir toutes les actualités
                </button>
              }
            />
          ) : (
            <>
              {lead ? (
                <Link to={`/actualites/${lead.id}`} className="news-lead">
                  <div className={`news-lead__cover news-cover--${lead.gradient}`}>
                    <span className="news-lead__emoji" aria-hidden="true">{lead.emoji}</span>
                    <span className="news-lead__tag">{lead.tag}</span>
                    <span className="news-lead__stamp">À la une</span>
                  </div>
                  <div className="news-lead__body">
                    <span className="news-lead__date">
                      <CalendarDays size={15} /> {formatWeekday(lead.date)} · {formatDate(lead.date)}
                    </span>
                    <h2>{lead.title}</h2>
                    <p>{lead.excerpt}</p>
                    <div className="news-lead__foot">
                      <span>Par {lead.author}</span>
                      <span className="news-lead__cta">Lire l’article <ArrowRight size={16} /></span>
                    </div>
                  </div>
                </Link>
              ) : null}

              <div className="news-grid">
                {rest.map((article) => (
                  <Link to={`/actualites/${article.id}`} className="news-card" key={article.id}>
                    <div className={`news-card__cover news-cover--${article.gradient}`}>
                      <span className="news-card__emoji" aria-hidden="true">{article.emoji}</span>
                      <span className="news-card__tag">{article.tag}</span>
                    </div>
                    <div className="news-card__body">
                      <span className="news-card__date">{formatDate(article.date)}</span>
                      <h3>{article.title}</h3>
                      <p>{article.excerpt}</p>
                      <div className="news-card__foot">
                        <span>{article.author}</span>
                        <ArrowUpRight size={17} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
