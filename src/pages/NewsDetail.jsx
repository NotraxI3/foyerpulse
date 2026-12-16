import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarDays, Newspaper, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { EmptyState } from '../components/UI.jsx';
import { formatDate, formatWeekday } from '../lib/utils.js';
import { sortedNews } from '../lib/selectors.js';

export default function NewsDetail() {
  const { id } = useParams();
  const { db } = useApp();
  const article = db.news.find((item) => item.id === id);
  const others = sortedNews(db).filter((item) => item.id !== id).slice(0, 3);

  if (!article) {
    return (
      <div className="container section">
        <EmptyState
          icon={Newspaper}
          title="Article introuvable"
          text="Cet article a peut-être été retiré ou son adresse a changé."
          action={<Link to="/actualites" className="btn btn--primary">Toutes les actualités</Link>}
        />
      </div>
    );
  }

  const paragraphs = article.body.split('\n').filter((line) => line.trim());

  return (
    <article className="article-page">
      <div className="container article-page__top">
        <Link to="/actualites" className="back-link">
          <ArrowLeft size={16} /> Toutes les actualités
        </Link>
        <div className="article-head">
          <span className="badge badge--gold">{article.tag}</span>
          <h1>{article.title}</h1>
          <p className="article-head__excerpt">{article.excerpt}</p>
          <div className="article-meta">
            <span><CalendarDays size={15} /> {formatWeekday(article.date)} · {formatDate(article.date)}</span>
            <span>Par {article.author}</span>
          </div>
        </div>
      </div>

      <div className="container">
        <div className={`article-cover news-cover--${article.gradient}`}>
          <span className="article-cover__emoji" aria-hidden="true">{article.emoji}</span>
          <div className="article-cover__badge">
            <Sparkles size={15} /> Le journal du foyer
          </div>
        </div>
      </div>

      <div className="container article-layout">
        <div className="article-body">
          {paragraphs.map((paragraph, index) => (
            <p key={index} className={index === 0 ? 'article-body__lead' : ''}>
              {paragraph}
            </p>
          ))}
          <div className="article-signature">
            <span>Publié par {article.author}</span>
            <span>FoyerPulse · Lycée Saint-Michel</span>
          </div>
        </div>

        <aside className="article-side">
          <div className="article-side__card">
            <h2>À lire aussi</h2>
            {others.map((item) => (
              <Link to={`/actualites/${item.id}`} className="article-side__item" key={item.id}>
                <span className={`article-side__thumb news-cover--${item.gradient}`}>{item.emoji}</span>
                <div>
                  <span>{formatDate(item.date)}</span>
                  <strong>{item.title}</strong>
                </div>
              </Link>
            ))}
            <Link to="/actualites" className="article-side__all">
              Toutes les actualités <ArrowRight size={15} />
            </Link>
          </div>
          <div className="article-side__cta">
            <span className="eyebrow eyebrow--light">Rejoins le foyer</span>
            <h3>Ta carte de membre t’attend.</h3>
            <p>Adhésion gratuite, avantages toute l’année.</p>
            <Link to="/carte-membre" className="btn btn--gold btn--block">
              Demander ma carte
            </Link>
          </div>
        </aside>
      </div>
    </article>
  );
}
