import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Banknote,
  Clock,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { PageHeader, SectionHead, EmptyState, StockPill } from '../components/UI.jsx';
import { useApp } from '../context/AppContext.jsx';
import { formatPrice } from '../lib/utils.js';
import { primarySlot, slotRange } from '../lib/settings.js';

function ProductCard({ product }) {
  const { addToCart, notify } = useApp();
  const [qty, setQty] = useState(1);
  const out = product.stock <= 0;

  const add = () => {
    const result = addToCart(product.id, qty);
    if (result.ok) {
      notify(`${qty > 1 ? `${qty} × ` : ''}${product.name} ajouté au panier.`, 'success');
      setQty(1);
    } else {
      notify(result.error, 'error');
    }
  };

  return (
    <article className={`product-card ${out ? 'product-card--out' : ''}`}>
      <div className={`product-card__visual product-thumb--${product.gradient}`}>
        <span className="product-card__emoji" aria-hidden="true">{product.emoji}</span>
        <span className="product-card__stock"><StockPill stock={product.stock} /></span>
      </div>
      <div className="product-card__body">
        <span className="product-card__category">{product.category}</span>
        <h2>{product.name}</h2>
        <p>{product.description}</p>
        <div className="product-card__bottom">
          <span className="product-card__price">{formatPrice(product.price)}</span>
          {out ? (
            <span className="product-card__unavailable">Bientôt de retour</span>
          ) : (
            <div className="product-card__buy">
              <div className="qty qty--sm">
                <button
                  type="button"
                  onClick={() => setQty((value) => Math.max(1, value - 1))}
                  aria-label="Diminuer la quantité"
                  disabled={qty <= 1}
                >
                  <Minus size={14} />
                </button>
                <span>{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((value) => Math.min(product.stock, value + 1))}
                  aria-label="Augmenter la quantité"
                  disabled={qty >= product.stock}
                >
                  <Plus size={14} />
                </button>
              </div>
              <button type="button" className="btn btn--primary btn--sm" onClick={add}>
                <ShoppingBag size={16} /> Ajouter
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default function Shop() {
  const { db, cartCount, cartTotal, setCartOpen, orderStatus } = useApp();
  const settings = db.settings;
  const slot = primarySlot(settings);
  const [category, setCategory] = useState('Tous');
  const [query, setQuery] = useState('');

  const categories = useMemo(() => {
    const list = db.products.filter((product) => product.active).map((product) => product.category);
    return ['Tous', ...Array.from(new Set(list))];
  }, [db.products]);

  const products = useMemo(() => {
    return db.products
      .filter((product) => product.active)
      .filter((product) => category === 'Tous' || product.category === category)
      .filter((product) => {
        const term = query.trim().toLowerCase();
        if (!term) return true;
        return `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(term);
      });
  }, [category, db.products, query]);

  return (
    <div className="shop-page">
      <PageHeader
        eyebrow="La boutique du foyer"
        title="Le comptoir du foyer"
        lead="Des produits préparés avec soin par les bénévoles, à commander en ligne et à récupérer au foyer."
        actions={
          <button type="button" className="btn btn--dark" onClick={() => setCartOpen(true)}>
            <ShoppingBag size={18} /> Mon panier{cartCount > 0 ? ` · ${formatPrice(cartTotal)}` : ''}
          </button>
        }
      >
        <div className="shop-perks">
          <span><Banknote size={16} /> Paiement en espèces au retrait</span>
          <span><Clock size={16} /> Retrait {slot ? `${slot.label}, ${slotRange(slot)}` : 'aux horaires du foyer'}</span>
          <span><MapPin size={16} /> {settings.location}</span>
        </div>
      </PageHeader>

      <section className="section section--tight">
        <div className="container">
          <div className={`order-window-notice ${orderStatus.open ? 'order-window-notice--open' : ''}`} role="status">
            <Clock size={18} />
            <div>
              <strong>{orderStatus.title}</strong>
              <span>{orderStatus.reason}</span>
            </div>
          </div>
          <div className="shop-toolbar">
            <div className="filter-chips" role="group" aria-label="Filtrer par catégorie">
              {categories.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`chip ${category === item ? 'chip--active' : ''}`}
                  onClick={() => setCategory(item)}
                  aria-pressed={category === item}
                >
                  {item}
                </button>
              ))}
            </div>
            <label className="search-field">
              <Search size={17} />
              <input
                type="search"
                placeholder="Rechercher un produit…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Rechercher un produit"
              />
            </label>
          </div>

          <div className="shop-result-line">
            <span>{products.length} produit{products.length > 1 ? 's' : ''} disponible{products.length > 1 ? 's' : ''}</span>
            <span className="shop-result-line__note"><Package size={15} /> Stocks mis à jour en direct</span>
          </div>

          {products.length ? (
            <div className="product-grid">
              {products.map((product) => (
                <ProductCard product={product} key={product.id} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Search}
              title="Aucun produit ne correspond"
              text="Essaie une autre catégorie ou un autre mot-clé. De nouveaux produits arrivent régulièrement."
              action={
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => {
                    setCategory('Tous');
                    setQuery('');
                  }}
                >
                  Voir tous les produits
                </button>
              }
            />
          )}
        </div>
      </section>

      <section className="section section--cream">
        <div className="container">
          <SectionHead
            eyebrow="Simple et clair"
            title="Commander au foyer, comment ça marche ?"
            text="Pas de paiement en ligne, pas de carte bancaire : tout se règle en espèces au comptoir."
          />
          <div className="steps-grid">
            <div className="step-card">
              <span className="step-card__num">1</span>
              <span className="step-card__icon"><ShoppingBag size={22} /></span>
              <h3>Je choisis</h3>
              <p>
                Ajoute tes produits au panier et vérifie les quantités. Tu peux commander jusqu’à{' '}
                {settings.orderLeadMinutes} min avant la fermeture du foyer.
              </p>
            </div>
            <div className="step-card">
              <span className="step-card__num">2</span>
              <span className="step-card__icon"><Clock size={22} /></span>
              <h3>Le foyer prépare</h3>
              <p>Le Bureau reçoit ta commande et la prépare. Son suivi passe de « en attente » à « prête ».</p>
            </div>
            <div className="step-card">
              <span className="step-card__num">3</span>
              <span className="step-card__icon"><Banknote size={22} /></span>
              <h3>Je récupère et je paie</h3>
              <p>
                Passe au foyer {slot ? `${slot.label} de ${slotRange(slot)}` : 'aux horaires affichés en haut de page'} et
                règle en espèces. Ta commande est marquée récupérée.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="shop-note">
            <div className="shop-note__icon"><Sparkles size={24} /></div>
            <div>
              <h3>Une envie particulière ?</h3>
              <p>
                Les produits du foyer changent au fil de l’année. Passe nous voir ou écris au Bureau
                pour suggérer un snack, une boisson ou un goodie.
              </p>
            </div>
            <Link to="/actualites" className="btn btn--outline btn--sm">
              Les nouvelles du foyer <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {cartCount > 0 ? (
        <div className="mobile-cart-bar">
          <button type="button" className="mobile-cart-bar__inner" onClick={() => setCartOpen(true)}>
            <span className="mobile-cart-bar__count">{cartCount}</span>
            <span>Voir mon panier</span>
            <strong>{formatPrice(cartTotal)}</strong>
            <ArrowRight size={18} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
