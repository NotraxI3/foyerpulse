import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Banknote,
  Check,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { formatPrice } from '../lib/utils.js';
import { primarySlot, slotRange } from '../lib/settings.js';

export default function CartDrawer() {
  const {
    db,
    cartOpen,
    setCartOpen,
    cartItems,
    cartTotal,
    updateCartQty,
    removeCartItem,
    currentUser,
    placeOrder,
    notify,
    orderStatus,
  } = useApp();
  const slot = primarySlot(db.settings);
  const [successOrder, setSuccessOrder] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!cartOpen) {
      const timer = window.setTimeout(() => setSuccessOrder(null), 250);
      return () => window.clearTimeout(timer);
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [cartOpen]);

  useEffect(() => {
    if (!cartOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setCartOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [cartOpen, setCartOpen]);

  const handleOrder = async () => {
    if (!orderStatus.open) {
      notify(`${orderStatus.title} : ${orderStatus.reason}`, 'error', 'Commande impossible');
      return;
    }
    if (!currentUser) {
      setCartOpen(false);
      navigate('/connexion?redirect=/boutique');
      notify('Connecte-toi pour finaliser ta commande.', 'info', 'Un compte est nécessaire');
      return;
    }
    const result = await placeOrder();
    if (!result.ok) {
      notify(result.error, 'error', 'Commande impossible');
      return;
    }
    setSuccessOrder(result.order);
    notify(`Commande ${result.order.ref} enregistrée. Paiement en espèces au retrait.`, 'success', 'Commande envoyée');
  };

  const close = () => setCartOpen(false);

  return (
    <div className={`cart-drawer ${cartOpen ? 'cart-drawer--open' : ''}`} aria-hidden={!cartOpen}>
      <button type="button" className="cart-drawer__scrim" onClick={close} aria-label="Fermer le panier" tabIndex={-1} />
      <aside className="cart-panel" aria-label="Panier">
        <div className="cart-panel__head">
          <div>
            <span className="eyebrow">Ta sélection</span>
            <h2>Mon panier</h2>
          </div>
          <button type="button" className="icon-btn" onClick={close} aria-label="Fermer le panier">
            <X size={22} />
          </button>
        </div>

        {successOrder ? (
          <div className="cart-success">
            <span className="cart-success__icon">
              <Check size={30} />
            </span>
            <h3>Commande envoyée !</h3>
            <p className="cart-success__ref">{successOrder.ref}</p>
            <p>
              Le Bureau prépare ta commande. Retrouve son suivi dans ton compte et règle{' '}
              <strong>en espèces au foyer</strong> au moment du retrait.
            </p>
            <button
              type="button"
              className="btn btn--primary btn--block"
              onClick={() => {
                close();
                navigate('/compte?onglet=commandes');
              }}
            >
              Suivre ma commande <ArrowRight size={17} />
            </button>
            <button type="button" className="btn btn--ghost btn--block" onClick={close}>
              Continuer mes achats
            </button>
          </div>
        ) : cartItems.length === 0 ? (
          <div className="cart-empty">
            <span className="cart-empty__icon">
              <ShoppingBag size={30} />
            </span>
            <h3>Ton panier est vide</h3>
            <p>Un petit creux ? Les produits du foyer n’attendent que toi.</p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                close();
                navigate('/boutique');
              }}
            >
              Découvrir la boutique
            </button>
          </div>
        ) : (
          <>
            <div className="cart-panel__body">
              {cartItems.map((item) => (
                <div className="cart-line" key={item.productId}>
                  <span className={`product-thumb product-thumb--${item.product.gradient} cart-line__thumb`}>
                    {item.product.emoji}
                  </span>
                  <div className="cart-line__info">
                    <div className="cart-line__top">
                      <strong>{item.product.name}</strong>
                      <button
                        type="button"
                        className="cart-line__remove"
                        onClick={() => removeCartItem(item.productId)}
                        aria-label={`Retirer ${item.product.name} du panier`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <span className="cart-line__price">{formatPrice(item.product.price)} l’unité</span>
                    <div className="cart-line__bottom">
                      <div className="qty qty--sm">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.productId, item.qty - 1)}
                          aria-label="Diminuer la quantité"
                        >
                          <Minus size={14} />
                        </button>
                        <span aria-live="polite">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.productId, item.qty + 1)}
                          disabled={item.qty >= item.product.stock}
                          aria-label="Augmenter la quantité"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <strong>{formatPrice(item.product.price * item.qty)}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="cart-panel__foot">
              <div className="cart-total">
                <span>Total</span>
                <strong>{formatPrice(cartTotal)}</strong>
              </div>
              <p className="cash-note">
                <Banknote size={17} />
                <span>
                  <strong>Paiement en espèces</strong> au retrait au foyer. Aucun paiement en ligne.
                </span>
              </p>
              <button
                type="button"
                className="btn btn--primary btn--block btn--lg"
                onClick={handleOrder}
                disabled={!orderStatus.open}
              >
                {!orderStatus.open
                  ? 'Commandes fermées'
                  : currentUser
                    ? 'Passer commande'
                    : 'Se connecter pour commander'}
                <ArrowRight size={18} />
              </button>
              {!currentUser ? (
                <p className="cart-login-hint">
                  Pas encore de compte ?{' '}
                  <Link to="/inscription" onClick={close}>
                    Crée-le en une minute
                  </Link>
                </p>
              ) : null}
              {!orderStatus.open ? (
                <p className="cart-hours cart-hours--closed">{orderStatus.reason}</p>
              ) : null}
              <p className="cart-hours">
                Retrait au foyer {slot ? `${slot.label}, ${slotRange(slot)}` : 'aux horaires affichés sur le site'}.
              </p>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
