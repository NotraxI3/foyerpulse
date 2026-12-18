import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CART_KEY, DB_KEY, SESSION_KEY, loadDatabase, saveDatabase, resetDatabase } from '../store/db.js';
import { api, diffDatabases, hasApi, loadApiConfig, setSessionToken } from '../store/api.js';
import { getMembership, getProduct } from '../lib/selectors.js';
import { normalizeSettings, orderingStatus } from '../lib/settings.js';
import {
  hashPassword,
  makeMemberNumber,
  makeOrderRef,
  MANAGER_ROLES,
  normalizeClass,
  STAFF_ROLES,
  uid,
} from '../lib/utils.js';

const AppContext = createContext(null);
const SYNC_CHANNEL = 'foyerpulse.sync.v1';

function readCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readSession() {
  try {
    return localStorage.getItem(SESSION_KEY) || null;
  } catch {
    return null;
  }
}

// En mode local (aperçu sans PHP), les onglets d'un même navigateur partagent
// la même base : on prévient les autres onglets dès qu'une donnée change.
function broadcastLocal(dbNext, sessionNext) {
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL);
    channel.postMessage({ type: 'db', db: dbNext, sessionId: sessionNext });
    channel.close();
  } catch {
    /* navigateur sans BroadcastChannel : l'événement storage suffit */
  }
}

export function AppProvider({ children }) {
  const [db, setDb] = useState(loadDatabase);
  const dbRef = useRef(db);
  const [sessionId, setSessionIdState] = useState(readSession);
  const [cart, setCart] = useState(readCart);
  const cartRef = useRef(cart);
  const [toasts, setToasts] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  // 'loading' tant qu'on vérifie config.json, puis 'local' ou 'api'.
  const [mode, setMode] = useState('loading');
  const modeRef = useRef('loading');
  const serverErrorRef = useRef('');
  // Dès que la base a répondu une fois, on reste en mode serveur : une panne
  // passagère ne doit pas déconnecter la personne ni effacer ses données.
  const connectedOnceRef = useRef(false);
  const pendingOpsRef = useRef([]);
  const flushTimerRef = useRef(null);
  const [installedAt, setInstalledAt] = useState(() => {
    try { return localStorage.getItem('foyerpulse.installedAt') || null; } catch { return null; }
  });
  // null = on ne sait pas encore (chargement / serveur pas encore joint).
  // Important : en mode serveur, un visiteur non connecté reçoit une base sans
  // liste d'utilisateurs, donc "db.users vide" ne veut PAS dire "site non installé".
  const [installed, setInstalled] = useState(null);
  // Horloge lente : la fenêtre de commande s'ouvre/se ferme toute seule à l'écran.
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const currentUser = useMemo(
    () => db.users.find((user) => user.id === sessionId) || null,
    [db.users, sessionId],
  );
  const isStaff = Boolean(currentUser && STAFF_ROLES.includes(currentUser.role));
  const isOwner = currentUser?.role === 'proprietaire';

  useEffect(() => {
    dbRef.current = db;
    saveDatabase(db);
  }, [db]);

  // Mise à jour en douceur : si un site existant n'a pas encore de date
  // d'installation enregistrée, on la déduit du premier compte créé.
  useEffect(() => {
    if (installedAt) return;
    if (!db.users.length) return;
    const first = [...db.users].sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))[0];
    const value = first?.createdAt || db.createdAt || null;
    if (!value) return;
    setInstalledAt(value);
    try { localStorage.setItem('foyerpulse.installedAt', value); } catch {}
  }, [db, installedAt]);

  // En mode local, l'installation peut venir d'un autre onglet : on la suit.
  useEffect(() => {
    if (modeRef.current === 'local') setInstalled(db.users.length > 0);
  }, [db.users.length]);

  useEffect(() => {
    try {
      if (sessionId) localStorage.setItem(SESSION_KEY, sessionId);
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      /* storage may be unavailable */
    }
  }, [sessionId]);

  useEffect(() => {
    cartRef.current = cart;
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      /* storage may be unavailable */
    }
  }, [cart]);

  useEffect(() => {
    if (sessionId && db.users.length && !db.users.some((user) => user.id === sessionId)) {
      setSessionIdState(null);
    }
  }, [db.users, sessionId]);

  const notify = useCallback((message, tone = 'success', title = '') => {
    const id = uid('toast');
    setToasts((previous) => [...previous, { id, message, tone, title }]);
    window.setTimeout(() => {
      setToasts((previous) => previous.filter((toast) => toast.id !== id));
    }, 4600);
    return id;
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  const setModeSafe = useCallback((value) => {
    modeRef.current = value;
    setMode(value);
  }, []);

  // Envoie les changements à MariaDB par petits lots, sans bloquer l'interface.
  const queueOps = useCallback((ops) => {
    if (!ops.length || modeRef.current !== 'api') return;
    pendingOpsRef.current.push(...ops);
    if (flushTimerRef.current) return;
    flushTimerRef.current = window.setTimeout(async () => {
      flushTimerRef.current = null;
      const batch = pendingOpsRef.current;
      pendingOpsRef.current = [];
      try {
        await api.sync(batch);
      } catch (error) {
        pendingOpsRef.current = [...batch, ...pendingOpsRef.current];
        notify(error.message || 'Enregistrement sur le serveur impossible.', 'error', 'Synchronisation');
      }
    }, 300);
  }, [notify]);

  const commit = useCallback((updater, { sync = true } = {}) => {
    const apiMode = modeRef.current === 'api';
    // En mode local, la base du navigateur est la source de vérité : on relit
    // avant d'écrire pour ne pas écraser une commande faite dans un autre onglet.
    const previous = apiMode ? dbRef.current : loadDatabase();
    const next = typeof updater === 'function' ? updater(previous) : updater;
    dbRef.current = next;
    setDb(next);
    saveDatabase(next);
    if (!apiMode) broadcastLocal(next, sessionId);
    if (sync && apiMode) {
      queueOps(diffDatabases(previous, next));
    }
    return next;
  }, [queueOps, sessionId]);

  const applyRemote = useCallback((data) => {
    if (data?.db) {
      const remote = { ...data.db, settings: normalizeSettings(data.db.settings) };
      dbRef.current = remote;
      setDb(remote);
    }
    if (data && 'sessionUserId' in data) setSessionIdState(data.sessionUserId || null);
    if (data?.sessionToken) setSessionToken(data.sessionToken);
    if (data && typeof data.installed === 'boolean') setInstalled(data.installed);
    if (data?.installedAt) {
      setInstalledAt(data.installedAt);
      try { localStorage.setItem('foyerpulse.installedAt', data.installedAt); } catch {}
    }
  }, []);

  const refreshRemote = useCallback(async () => {
    if (modeRef.current !== 'api') return null;
    try {
      const data = await api.bootstrap();
      applyRemote(data);
      return data;
    } catch (error) {
      notify(error.message || 'Relecture du serveur impossible.', 'error', 'Serveur');
      return null;
    }
  }, [applyRemote, notify]);

  // Au démarrage : si config.json contient une adresse API, on utilise MariaDB ;
  // sinon on garde le mode local (aperçu statique, sans serveur).
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    let alive = true;
    let reconnectTimer = null;
    const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

    // Si le serveur revient plus tard, on repasse tout seul en mode base de données.
    const scheduleReconnect = () => {
      if (reconnectTimer || !alive) return;
      reconnectTimer = window.setInterval(async () => {
        if (!alive || modeRef.current === 'api') return;
        try {
          const data = await api.bootstrap();
          if (!alive) return;
          applyRemote(data);
          serverErrorRef.current = '';
          setServerError('');
          connectedOnceRef.current = true;
          setModeSafe('api');
          window.clearInterval(reconnectTimer);
          reconnectTimer = null;
          notify('La base de données est de nouveau disponible.', 'success', 'Connexion rétablie');
        } catch {
          /* on réessaie à la prochaine passe */
        }
      }, 15000);
    };

    (async () => {
      const config = await loadApiConfig();
      if (!alive) return;
      if (!config.apiUrl || !hasApi()) {
        // Mode local (aperçu) : le navigateur est la seule source de vérité.
        if (alive && !connectedOnceRef.current) {
          setInstalled(dbRef.current.users.length > 0);
          setModeSafe('local');
        }
        return;
      }

      // La session doit rester valable sur toutes les pages et après un rechargement.
      // On réessaie donc brièvement en cas de coupure réseau, et on ne repasse
      // jamais en mode local après avoir contacté la base une fois.
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const data = await api.bootstrap();
          if (!alive) return;
          applyRemote(data);
          serverErrorRef.current = '';
          setServerError('');
          connectedOnceRef.current = true;
          setModeSafe('api');
          return;
        } catch (error) {
          console.warn('API indisponible ou erreur serveur.', error);

          if (error?.kind === 'server' && !connectedOnceRef.current) {
            const message = error.message || 'Le serveur a signalé une erreur.';
            serverErrorRef.current = message;
            setServerError(message);
            setModeSafe('api_error');
            notify(message, 'error', 'Connexion à la base de données');
            scheduleReconnect();
            return;
          }

          if (error?.kind === 'no_php') {
            if (connectedOnceRef.current) {
              setModeSafe('api');
              return;
            }
            serverErrorRef.current = '';
            setServerError('');
            // Pas de PHP (aperçu statique) : on retombe sur le mode local.
            setInstalled(dbRef.current.users.length > 0);
            setModeSafe('local');
            return;
          }

          if (attempt < 2 && alive) {
            await wait(500 * (attempt + 1));
            continue;
          }
          if (!alive) return;
          if (connectedOnceRef.current) {
            setModeSafe('api');
            notify(
              'Le serveur ne répond pas pour le moment. Tes actions seront envoyées dès son retour.',
              'error',
              'Base de données'
            );
            return;
          }
          serverErrorRef.current = '';
          setServerError('');
          notify(
            'Le serveur n’a pas répondu. Le site fonctionne quand même sur cet appareil (données enregistrées dans le navigateur). Pour partager les données entre plusieurs appareils, configure la base MariaDB (voir le README).',
            'info',
            'Mode local'
          );
          setInstalled(dbRef.current.users.length > 0);
          setModeSafe('local');
          scheduleReconnect();
          return;
        }
      }
    })();
    return () => {
      alive = false;
      if (reconnectTimer) window.clearInterval(reconnectTimer);
    };
  }, [applyRemote, notify, setModeSafe]);

  // Revenir sur l'onglet re lit la base : la session est ainsi toujours à jour,
  // même si le cookie a été perdu entre-temps.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (modeRef.current !== 'api' || pendingOpsRef.current.length) return;
      refreshRemote();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshRemote]);

  // Le Bureau voit les nouvelles commandes et adhésions sans avoir à recharger.
  useEffect(() => {
    if (mode !== 'api') return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (pendingOpsRef.current.length) return;
      refreshRemote();
    }, 20000);
    return () => window.clearInterval(timer);
  }, [mode, refreshRemote]);

  // Un autre onglet a modifié la base locale : on relit immédiatement.
  useEffect(() => {
    const applyIncoming = (incomingDb, incomingSession) => {
      if (incomingDb && incomingDb.version === 2 && Array.isArray(incomingDb.users)) {
        // Évite la boucle : deux onglets se renverraient sinon la même base.
        if (JSON.stringify(dbRef.current) !== JSON.stringify(incomingDb)) {
          dbRef.current = incomingDb;
          setDb(incomingDb);
        }
      }
      if (incomingSession !== undefined) setSessionIdState(incomingSession || null);
    };
    const onStorage = (event) => {
      if (event.key === DB_KEY && event.newValue) {
        try { applyIncoming(JSON.parse(event.newValue)); } catch { /* base illisible */ }
      }
      if (event.key === SESSION_KEY) applyIncoming(null, event.newValue || null);
    };
    window.addEventListener('storage', onStorage);
    let channel = null;
    try {
      channel = new BroadcastChannel(SYNC_CHANNEL);
      channel.onmessage = (event) => {
        const message = event.data || {};
        applyIncoming(message.db, message.sessionId);
      };
    } catch {
      /* BroadcastChannel indisponible */
    }
    return () => {
      window.removeEventListener('storage', onStorage);
      if (channel) channel.close();
    };
  }, []);

  const setCartSafe = useCallback((next) => {
    cartRef.current = next;
    setCart(next);
  }, []);

  const login = useCallback(async (email, password) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'Renseigne ton adresse e-mail et ton mot de passe.' };
    }
    if (modeRef.current === 'api_error') {
      return { ok: false, error: serverErrorRef.current || 'Connexion à la base impossible.' };
    }
    if (modeRef.current === 'api') {
      try {
        const data = await api.login(cleanEmail, password);
        applyRemote(data);
        return { ok: true, user: data.user };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }
    const user = dbRef.current.users.find((candidate) => candidate.email.toLowerCase() === cleanEmail);
    if (!user) {
      return { ok: false, error: 'Aucun compte ne correspond à cette adresse e-mail.' };
    }
    if (user.passwordHash !== hashPassword(password)) {
      return { ok: false, error: 'Le mot de passe est incorrect. Réessaie.' };
    }
    setSessionIdState(user.id);
    return { ok: true, user };
  }, [applyRemote]);

  const register = useCallback(async ({ firstName, lastName, email, password, classe }) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanFirst = String(firstName || '').trim();
    const cleanLast = String(lastName || '').trim();
    const cleanClass = normalizeClass(classe);
    if (!cleanFirst || !cleanLast) return { ok: false, error: 'Indique ton prénom et ton nom.' };
    if (!cleanClass) return { ok: false, error: 'Choisis une classe dans la liste proposée.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Cette adresse e-mail ne semble pas valide.' };
    }
    if (String(password || '').length < 6) {
      return { ok: false, error: 'Choisis un mot de passe de 6 caractères minimum.' };
    }
    if (dbRef.current.users.some((user) => user.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'Un compte existe déjà avec cette adresse e-mail.' };
    }
    if (modeRef.current === 'api_error') {
      return { ok: false, error: serverErrorRef.current || 'Connexion à la base impossible.' };
    }
    if (modeRef.current === 'api') {
      try {
        const data = await api.register({
          id: uid('u'),
          firstName: cleanFirst,
          lastName: cleanLast,
          email: cleanEmail,
          password: String(password),
          classe: cleanClass,
        });
        applyRemote(data);
        // Sécurité : si jamais la réponse ne contenait pas le profil complet,
        // on s'appuie sur les valeurs saisies pour éviter un affichage "undefined".
        return { ok: true, user: data.user || { firstName: cleanFirst, lastName: cleanLast, email: cleanEmail, classe: cleanClass } };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }
    const user = {
      id: uid('u'),
      firstName: cleanFirst,
      lastName: cleanLast,
      email: cleanEmail,
      passwordHash: hashPassword(password),
      role: 'eleve',
      classe: cleanClass,
      createdAt: new Date().toISOString(),
    };
    commit((current) => ({ ...current, users: [...current.users, user] }));
    setSessionIdState(user.id);
    return { ok: true, user };
  }, [applyRemote, commit]);

  // Première ouverture d'un site neuf : crée le compte propriétaire.
  const setupOwner = useCallback(async ({ firstName, lastName, email, password }) => {
    if (installed === true || dbRef.current.users.length) {
      return { ok: false, error: 'Le site est déjà installé.' };
    }
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanFirst = String(firstName || '').trim();
    const cleanLast = String(lastName || '').trim();
    if (!cleanFirst || !cleanLast) return { ok: false, error: 'Indique ton prénom et ton nom.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Cette adresse e-mail ne semble pas valide.' };
    }
    if (String(password || '').length < 6) {
      return { ok: false, error: 'Choisis un mot de passe de 6 caractères minimum.' };
    }
    if (modeRef.current === 'api_error') {
      return { ok: false, error: serverErrorRef.current || 'Connexion à la base impossible.' };
    }
    if (modeRef.current === 'api') {
      try {
        const data = await api.setup({
          id: uid('u'),
          firstName: cleanFirst,
          lastName: cleanLast,
          email: cleanEmail,
          password: String(password),
        });
        applyRemote(data);
        return { ok: true, user: data.user };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }
    const now = new Date().toISOString();
    const user = {
      id: uid('u'),
      firstName: cleanFirst,
      lastName: cleanLast,
      email: cleanEmail,
      passwordHash: hashPassword(password),
      role: 'proprietaire',
      classe: 'Direction',
      createdAt: now,
    };
    commit((current) => ({ ...current, users: [user, ...current.users] }));
    setInstalledAt(now);
    setInstalled(true);
    try { localStorage.setItem('foyerpulse.installedAt', now); } catch {}
    setSessionIdState(user.id);
    return { ok: true, user };
  }, [applyRemote, commit]);

  const logout = useCallback(() => {
    if (modeRef.current === 'api') api.logout();
    setSessionToken('');
    setSessionIdState(null);
    setCartOpen(false);
  }, []);

  const updateProfile = useCallback(async ({ firstName, lastName, classe, email }) => {
    if (!currentUser) return { ok: false, error: 'Connecte-toi pour modifier ton profil.' };
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Cette adresse e-mail ne semble pas valide.' };
    }
    if (
      dbRef.current.users.some(
        (user) => user.id !== currentUser.id && user.email.toLowerCase() === cleanEmail,
      )
    ) {
      return { ok: false, error: 'Cette adresse e-mail est déjà utilisée par un autre compte.' };
    }
    if (!String(firstName || '').trim() || !String(lastName || '').trim()) {
      return { ok: false, error: 'Le prénom et le nom sont obligatoires.' };
    }
    // Le propriétaire garde sa mention « Direction », qui ne fait pas partie des classes d'élève.
    const keepStaffClass =
      STAFF_ROLES.includes(currentUser.role) && String(classe || '').trim() === currentUser.classe;
    const cleanClass = normalizeClass(classe) || (keepStaffClass ? currentUser.classe : '');
    if (!cleanClass) return { ok: false, error: 'Choisis une classe dans la liste proposée.' };
    const payload = {
      firstName: String(firstName).trim(),
      lastName: String(lastName).trim(),
      classe: cleanClass,
      email: cleanEmail,
    };
    if (modeRef.current === 'api') {
      try {
        const data = await api.updateProfile(payload);
        applyRemote(data);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error.message || 'Enregistrement impossible.' };
      }
    }
    commit((current) => ({
      ...current,
      users: current.users.map((user) => (user.id === currentUser.id ? { ...user, ...payload } : user)),
    }));
    return { ok: true };
  }, [applyRemote, commit, currentUser]);

  const addToCart = useCallback((productId, quantity = 1) => {
    const product = getProduct(dbRef.current, productId);
    if (!product || !product.active) return { ok: false, error: 'Ce produit n’est plus disponible.' };
    if (product.stock <= 0) return { ok: false, error: 'Ce produit est en rupture de stock.' };
    const previous = cartRef.current;
    const existing = previous.find((item) => item.productId === productId);
    const wanted = (existing?.qty || 0) + quantity;
    const nextQty = Math.min(wanted, product.stock);
    if (existing && nextQty === existing.qty) {
      return { ok: false, error: `Il ne reste que ${product.stock} en stock.` };
    }
    const next = existing
      ? previous.map((item) => (item.productId === productId ? { ...item, qty: nextQty } : item))
      : [...previous, { productId, qty: nextQty }];
    setCartSafe(next);
    return { ok: true, qty: nextQty };
  }, [setCartSafe]);

  const updateCartQty = useCallback((productId, quantity) => {
    const product = getProduct(dbRef.current, productId);
    if (!product) return;
    if (quantity <= 0) {
      setCartSafe(cartRef.current.filter((item) => item.productId !== productId));
      return;
    }
    const nextQty = Math.min(quantity, product.stock);
    setCartSafe(
      cartRef.current.map((item) =>
        item.productId === productId ? { ...item, qty: nextQty } : item,
      ),
    );
  }, [setCartSafe]);

  const removeCartItem = useCallback((productId) => {
    setCartSafe(cartRef.current.filter((item) => item.productId !== productId));
  }, [setCartSafe]);

  const clearCart = useCallback(() => setCartSafe([]), [setCartSafe]);

  const placeOrder = useCallback(async () => {
    if (!currentUser) {
      return { ok: false, error: 'Connecte-toi pour passer commande.' };
    }
    const windowStatus = orderingStatus(dbRef.current.settings, new Date());
    if (!windowStatus.open) {
      return { ok: false, error: `${windowStatus.title} : ${windowStatus.reason}` };
    }
    const current = dbRef.current;
    const lines = cartRef.current
      .map((item) => {
        const product = current.products.find((candidate) => candidate.id === item.productId);
        return product ? { product, qty: item.qty } : null;
      })
      .filter(Boolean);
    if (!lines.length) return { ok: false, error: 'Ton panier est vide.' };
    for (const line of lines) {
      if (!line.product.active) {
        return { ok: false, error: `${line.product.name} n’est plus disponible.` };
      }
      if (line.qty > line.product.stock) {
        return {
          ok: false,
          error: `Stock insuffisant pour ${line.product.name} (${line.product.stock} restant).`,
        };
      }
    }
    const items = lines.map(({ product, qty }) => ({
      productId: product.id,
      name: product.name,
      price: product.price,
      qty,
      emoji: product.emoji,
    }));
    const order = {
      id: uid('o'),
      ref: makeOrderRef(),
      userId: currentUser.id,
      items,
      total: Number(lines.reduce((sum, line) => sum + line.product.price * line.qty, 0).toFixed(2)),
      status: 'en_attente',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (modeRef.current === 'api') {
      // Rien n'est affiché comme réussi tant que MariaDB n'a pas confirmé
      // l'écriture et la décrémentation des stocks.
      try {
        const data = await api.placeOrder({ ref: order.ref, items });
        applyRemote(data);
        setCartSafe([]);
        setCartOpen(false);
        return { ok: true, order: data.order || order };
      } catch (error) {
        return { ok: false, error: error.message || 'Commande impossible.' };
      }
    }

    commit((dbNow) => ({
      ...dbNow,
      orders: [order, ...dbNow.orders],
      products: dbNow.products.map((product) => {
        const line = lines.find((candidate) => candidate.product.id === product.id);
        return line ? { ...product, stock: Math.max(0, product.stock - line.qty) } : product;
      }),
    }));
    setCartSafe([]);
    setCartOpen(false);
    return { ok: true, order };
  }, [applyRemote, commit, currentUser, setCartSafe]);

  const requestMembership = useCallback(async ({ name, classe }) => {
    if (!currentUser) return { ok: false, error: 'Connecte-toi pour demander ta carte.' };
    const existing = getMembership(dbRef.current, currentUser.id);
    if (existing?.status === 'validee') return { ok: false, error: 'Ton adhésion est déjà validée.' };
    if (existing?.status === 'en_attente') {
      return { ok: false, error: 'Ta demande est déjà en attente de validation.' };
    }
    const cleanName = String(name || '').trim();
    const cleanClass = normalizeClass(classe);
    if (!cleanName) return { ok: false, error: 'Indique ton nom complet.' };
    if (!cleanClass) return { ok: false, error: 'Choisis une classe dans la liste proposée.' };
    const membership = {
      id: uid('m'),
      userId: currentUser.id,
      name: cleanName,
      classe: cleanClass,
      status: 'en_attente',
      number: null,
      requestedAt: new Date().toISOString(),
      decidedAt: null,
    };
    if (modeRef.current === 'api') {
      try {
        const data = await api.requestMembership({ name: cleanName, classe: cleanClass });
        applyRemote(data);
        return { ok: true, membership };
      } catch (error) {
        return { ok: false, error: error.message || 'Demande impossible.' };
      }
    }
    commit((current) => ({ ...current, memberships: [membership, ...current.memberships] }));
    return { ok: true, membership };
  }, [applyRemote, commit, currentUser]);

  // L'élève peut retirer une demande en attente ; l'historique est conservé.
  const cancelMembershipRequest = useCallback(async () => {
    if (!currentUser) return { ok: false, error: 'Connecte-toi pour gérer ton adhésion.' };
    const current = getMembership(dbRef.current, currentUser.id);
    if (!current || current.status !== 'en_attente') {
      return { ok: false, error: 'Tu n’as aucune demande en attente à annuler.' };
    }
    if (modeRef.current === 'api') {
      try {
        const data = await api.cancelMembership();
        applyRemote(data);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error.message || 'Annulation impossible.' };
      }
    }
    commit((dbNow) => ({
      ...dbNow,
      memberships: dbNow.memberships.map((membership) =>
        membership.id === current.id
          ? { ...membership, status: 'annulee', decidedAt: new Date().toISOString() }
          : membership,
      ),
    }));
    return { ok: true };
  }, [applyRemote, commit, currentUser]);

  const signupActivity = useCallback(async (activityId) => {
    if (!currentUser) return { ok: false, error: 'Connecte-toi pour t’inscrire à une activité.' };
    const current = dbRef.current;
    const activity = current.activities.find((candidate) => candidate.id === activityId);
    if (!activity || !activity.published) return { ok: false, error: 'Cette activité est introuvable.' };
    if (current.registrations.some((r) => r.activityId === activityId && r.userId === currentUser.id)) {
      return { ok: false, error: 'Tu es déjà inscrit à cette activité.' };
    }
    const count = current.registrations.filter((r) => r.activityId === activityId).length;
    if (activity.capacity > 0 && count >= activity.capacity) {
      return { ok: false, error: 'Cette activité est complète.' };
    }
    const registration = {
      id: uid('r'),
      activityId,
      userId: currentUser.id,
      createdAt: new Date().toISOString(),
    };
    if (modeRef.current === 'api') {
      try {
        const data = await api.signupActivity(activityId);
        applyRemote(data);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error.message || 'Inscription impossible.' };
      }
    }
    commit((dbNow) => ({ ...dbNow, registrations: [...dbNow.registrations, registration] }));
    return { ok: true };
  }, [applyRemote, commit, currentUser]);

  const cancelActivity = useCallback(async (activityId) => {
    if (!currentUser) return { ok: false, error: 'Connecte-toi pour gérer tes inscriptions.' };
    if (modeRef.current === 'api') {
      try {
        const data = await api.cancelActivity(activityId);
        applyRemote(data);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error.message || 'Annulation impossible.' };
      }
    }
    commit((current) => ({
      ...current,
      registrations: current.registrations.filter(
        (registration) =>
          !(registration.activityId === activityId && registration.userId === currentUser.id),
      ),
    }));
    return { ok: true };
  }, [applyRemote, commit, currentUser]);

  const guardStaff = useCallback(() => {
    const user = dbRef.current.users.find((candidate) => candidate.id === sessionId);
    if (!user || !STAFF_ROLES.includes(user.role)) {
      return { ok: false, error: 'Cette action est réservée à l’équipe du foyer.' };
    }
    return { ok: true, user };
  }, [sessionId]);

  // Le vendeur gère seulement les commandes et les produits.
  const guardManager = useCallback(() => {
    const guard = guardStaff();
    if (!guard.ok) return guard;
    if (!MANAGER_ROLES.includes(guard.user.role)) {
      return { ok: false, error: 'Cette action est réservée au Bureau.' };
    }
    return guard;
  }, [guardStaff]);

  const guardOwner = useCallback(() => {
    const user = dbRef.current.users.find((candidate) => candidate.id === sessionId);
    if (!user || user.role !== 'proprietaire') {
      return { ok: false, error: 'Seul le propriétaire peut gérer les rôles du foyer.' };
    }
    return { ok: true, user };
  }, [sessionId]);

  const saveProduct = useCallback(async (input) => {
    const guard = guardStaff();
    if (!guard.ok) return guard;
    const name = String(input.name || '').trim();
    const price = Number(input.price);
    const stock = Number(input.stock);
    if (!name) return { ok: false, error: 'Le nom du produit est obligatoire.' };
    if (!Number.isFinite(price) || price < 0) return { ok: false, error: 'Indique un prix valide.' };
    if (!Number.isFinite(stock) || stock < 0) return { ok: false, error: 'Indique un stock valide.' };
    const payload = {
      id: input.id || uid('p'),
      name,
      description: String(input.description || '').trim(),
      price: Number(price.toFixed(2)),
      stock: Math.floor(stock),
      category: input.category || 'Snacks',
      emoji: input.emoji || '🍽️',
      gradient: input.gradient || 'sun',
      active: input.active !== false,
    };
    if (modeRef.current === 'api') {
      try {
        const data = await api.saveProduct(payload);
        applyRemote(data);
        return { ok: true, id: payload.id };
      } catch (error) {
        return { ok: false, error: error.message || 'Enregistrement impossible.' };
      }
    }
    commit((current) => ({
      ...current,
      products: input.id
        ? current.products.map((product) => (product.id === input.id ? { ...product, ...payload } : product))
        : [payload, ...current.products],
    }));
    return { ok: true, id: payload.id };
  }, [applyRemote, commit, guardStaff]);

  const deleteProduct = useCallback(async (productId) => {
    const guard = guardStaff();
    if (!guard.ok) return guard;
    if (modeRef.current === 'api') {
      try { const data = await api.deleteProduct(productId); applyRemote(data); return { ok: true }; }
      catch (error) { return { ok: false, error: error.message || 'Suppression impossible.' }; }
    }
    commit((current) => ({ ...current, products: current.products.filter((product) => product.id !== productId) }));
    return { ok: true };
  }, [applyRemote, commit, guardStaff]);

  const updateOrderStatus = useCallback(async (orderId, status) => {
    const guard = guardStaff();
    if (!guard.ok) return guard;
    if (!['en_attente', 'prete', 'recuperee'].includes(status)) {
      return { ok: false, error: 'Statut de commande inconnu.' };
    }
    if (modeRef.current === 'api') {
      try { const data = await api.setOrderStatus(orderId, status); applyRemote(data); return { ok: true }; }
      catch (error) { return { ok: false, error: error.message || 'Mise à jour impossible.' }; }
    }
    commit((current) => ({
      ...current,
      orders: current.orders.map((order) =>
        order.id === orderId ? { ...order, status, updatedAt: new Date().toISOString() } : order,
      ),
    }));
    return { ok: true };
  }, [applyRemote, commit, guardStaff]);

  const saveActivity = useCallback(async (input) => {
    const guard = guardManager();
    if (!guard.ok) return guard;
    const title = String(input.title || '').trim();
    const date = input.date ? new Date(input.date) : null;
    if (!title) return { ok: false, error: 'Le titre de l’activité est obligatoire.' };
    if (!date || Number.isNaN(date.getTime())) return { ok: false, error: 'Indique une date valide.' };
    const payload = {
      id: input.id || uid('a'),
      title,
      description: String(input.description || '').trim(),
      date: date.toISOString(),
      endDate: input.endDate ? new Date(input.endDate).toISOString() : null,
      location: String(input.location || '').trim(),
      capacity: Math.max(0, Number(input.capacity) || 0),
      price: Math.max(0, Number(input.price) || 0),
      emoji: input.emoji || '🎉',
      gradient: input.gradient || 'sun',
      published: input.published !== false,
    };
    if (modeRef.current === 'api') {
      try { const data = await api.saveActivity(payload); applyRemote(data); return { ok: true, id: payload.id }; }
      catch (error) { return { ok: false, error: error.message || 'Enregistrement impossible.' }; }
    }
    commit((current) => ({
      ...current,
      activities: input.id
        ? current.activities.map((activity) => (activity.id === input.id ? { ...activity, ...payload } : activity))
        : [payload, ...current.activities],
    }));
    return { ok: true, id: payload.id };
  }, [applyRemote, commit, guardManager]);

  const deleteActivity = useCallback(async (activityId) => {
    const guard = guardManager();
    if (!guard.ok) return guard;
    if (modeRef.current === 'api') {
      try { const data = await api.deleteActivity(activityId); applyRemote(data); return { ok: true }; }
      catch (error) { return { ok: false, error: error.message || 'Suppression impossible.' }; }
    }
    commit((current) => ({
      ...current,
      activities: current.activities.filter((activity) => activity.id !== activityId),
      registrations: current.registrations.filter((registration) => registration.activityId !== activityId),
    }));
    return { ok: true };
  }, [applyRemote, commit, guardManager]);

  const validateMembership = useCallback(async (membershipId) => {
    const guard = guardManager();
    if (!guard.ok) return guard;
    if (modeRef.current === 'api') {
      try { const data = await api.setMembershipStatus(membershipId, 'validee'); applyRemote(data); return { ok: true }; }
      catch (error) { return { ok: false, error: error.message || 'Validation impossible.' }; }
    }
    commit((current) => ({
      ...current,
      memberships: current.memberships.map((membership) =>
        membership.id === membershipId && membership.status !== 'validee'
          ? { ...membership, status: 'validee', number: membership.number || makeMemberNumber(), decidedAt: new Date().toISOString(), decidedBy: guard.user.id }
          : membership,
      ),
    }));
    return { ok: true };
  }, [applyRemote, commit, guardManager]);

  const revokeMembership = useCallback(async (membershipId) => {
    const guard = guardManager();
    if (!guard.ok) return guard;
    if (modeRef.current === 'api') {
      try { const data = await api.setMembershipStatus(membershipId, 'revoquee'); applyRemote(data); return { ok: true }; }
      catch (error) { return { ok: false, error: error.message || 'Révocation impossible.' }; }
    }
    commit((current) => ({
      ...current,
      memberships: current.memberships.map((membership) =>
        membership.id === membershipId
          ? { ...membership, status: 'revoquee', decidedAt: new Date().toISOString(), decidedBy: guard.user.id }
          : membership,
      ),
    }));
    return { ok: true };
  }, [applyRemote, commit, guardManager]);

  const saveNews = useCallback(async (input) => {
    const guard = guardManager();
    if (!guard.ok) return guard;
    const title = String(input.title || '').trim();
    if (!title) return { ok: false, error: 'Le titre est obligatoire.' };
    const payload = {
      id: input.id || uid('n'),
      title,
      excerpt: String(input.excerpt || '').trim(),
      body: String(input.body || '').trim(),
      tag: String(input.tag || 'Vie du foyer').trim(),
      emoji: input.emoji || '📰',
      gradient: input.gradient || 'wheat',
      date: input.date ? new Date(input.date).toISOString() : new Date().toISOString(),
      author: String(input.author || guard.user.firstName).trim(),
      featured: Boolean(input.featured),
    };
    if (modeRef.current === 'api') {
      try { const data = await api.saveNews(payload); applyRemote(data); return { ok: true, id: payload.id }; }
      catch (error) { return { ok: false, error: error.message || 'Enregistrement impossible.' }; }
    }
    commit((current) => ({
      ...current,
      news: input.id
        ? current.news.map((article) => (article.id === input.id ? { ...article, ...payload } : article))
        : [payload, ...current.news],
    }));
    return { ok: true, id: payload.id };
  }, [applyRemote, commit, guardManager]);

  const deleteNews = useCallback(async (newsId) => {
    const guard = guardManager();
    if (!guard.ok) return guard;
    if (modeRef.current === 'api') {
      try { const data = await api.deleteNews(newsId); applyRemote(data); return { ok: true }; }
      catch (error) { return { ok: false, error: error.message || 'Suppression impossible.' }; }
    }
    commit((current) => ({ ...current, news: current.news.filter((article) => article.id !== newsId) }));
    return { ok: true };
  }, [applyRemote, commit, guardManager]);

  const addBudgetEntry = useCallback(async (input) => {
    const guard = guardManager();
    if (!guard.ok) return guard;
    const label = String(input.label || '').trim();
    const amount = Number(input.amount);
    if (!label) return { ok: false, error: 'Donne un libellé à l’opération.' };
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: 'Indique un montant supérieur à zéro.' };
    }
    const entry = {
      id: uid('b'),
      type: input.type === 'depense' ? 'depense' : 'recette',
      label,
      amount: Number(amount.toFixed(2)),
      date: input.date ? new Date(input.date).toISOString() : new Date().toISOString(),
      category: String(input.category || 'Divers').trim(),
    };
    if (modeRef.current === 'api') {
      try { const data = await api.saveBudget(entry); applyRemote(data); return { ok: true, entry }; }
      catch (error) { return { ok: false, error: error.message || 'Enregistrement impossible.' }; }
    }
    commit((current) => ({ ...current, budget: [entry, ...current.budget] }));
    return { ok: true, entry };
  }, [applyRemote, commit, guardManager]);

  const deleteBudgetEntry = useCallback(async (entryId) => {
    const guard = guardManager();
    if (!guard.ok) return guard;
    if (modeRef.current === 'api') {
      try { const data = await api.deleteBudget(entryId); applyRemote(data); return { ok: true }; }
      catch (error) { return { ok: false, error: error.message || 'Suppression impossible.' }; }
    }
    commit((current) => ({ ...current, budget: current.budget.filter((entry) => entry.id !== entryId) }));
    return { ok: true };
  }, [applyRemote, commit, guardManager]);

  const setUserRole = useCallback(async (userId, role) => {
    const guard = guardOwner();
    if (!guard.ok) return guard;
    if (!['eleve', 'bureau', 'admin', 'vendeur'].includes(role)) {
      return { ok: false, error: 'Rôle non autorisé.' };
    }
    if (userId === guard.user.id) {
      return { ok: false, error: 'Tu ne peux pas modifier ton propre rôle de propriétaire.' };
    }
    if (modeRef.current === 'api') {
      try { const data = await api.setUserRole(userId, role); applyRemote(data); return { ok: true }; }
      catch (error) { return { ok: false, error: error.message || 'Mise à jour impossible.' }; }
    }
    commit((current) => ({
      ...current,
      users: current.users.map((user) => (user.id === userId ? { ...user, role } : user)),
    }));
    return { ok: true };
  }, [applyRemote, commit, guardOwner]);

  // Le Bureau (ou le propriétaire) crée directement des comptes utilisateurs.
  const createUser = useCallback(async (input) => {
    const guard = guardManager();
    if (!guard.ok) return guard;
    const cleanFirst = String(input.firstName || '').trim();
    const cleanLast = String(input.lastName || '').trim();
    const cleanEmail = String(input.email || '').trim().toLowerCase();
    const cleanClass = normalizeClass(input.classe);
    const role = String(input.role || 'eleve');
    const allowedRoles = guard.user.role === 'proprietaire'
      ? ['eleve', 'bureau', 'admin', 'vendeur']
      : ['eleve', 'admin', 'vendeur'];
    if (!cleanFirst || !cleanLast) return { ok: false, error: 'Indique le prénom et le nom.' };
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Cette adresse e-mail ne semble pas valide.' };
    }
    if (String(input.password || '').length < 6) {
      return { ok: false, error: 'Choisis un mot de passe de 6 caractères minimum.' };
    }
    if (!cleanClass) return { ok: false, error: 'Choisis une classe dans la liste proposée.' };
    if (!allowedRoles.includes(role)) {
      return { ok: false, error: 'Ce rôle ne peut pas être attribué ici.' };
    }
    if (dbRef.current.users.some((user) => user.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'Un compte existe déjà avec cette adresse e-mail.' };
    }
    if (modeRef.current === 'api') {
      try {
        const data = await api.createUser({
          id: uid('u'),
          firstName: cleanFirst,
          lastName: cleanLast,
          email: cleanEmail,
          password: String(input.password),
          role,
          classe: cleanClass,
        });
        applyRemote(data);
        return { ok: true, user: data.user };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }
    const user = {
      id: uid('u'),
      firstName: cleanFirst,
      lastName: cleanLast,
      email: cleanEmail,
      passwordHash: hashPassword(input.password),
      role,
      classe: cleanClass,
      createdAt: new Date().toISOString(),
    };
    commit((current) => ({ ...current, users: [...current.users, user] }));
    return { ok: true, user };
  }, [applyRemote, commit, guardManager]);

  // Réglages du foyer : année scolaire, horaires, lieu, fenêtre de commande.
  const saveSettings = useCallback(async (input) => {
    const guard = guardManager();
    if (!guard.ok) return guard;
    const settings = normalizeSettings(input);
    if (modeRef.current === 'api') {
      try {
        const data = await api.saveSettings(settings);
        applyRemote(data);
        return { ok: true, settings: normalizeSettings(data?.db?.settings || settings) };
      } catch (error) {
        return { ok: false, error: error.message || 'Enregistrement des réglages impossible.' };
      }
    }
    commit((current) => ({ ...current, settings }));
    return { ok: true, settings };
  }, [applyRemote, commit, guardManager]);

  const resetSite = useCallback(async () => {
    if (modeRef.current === 'api') {
      try {
        await api.reset();
      } catch (error) {
        return { ok: false, error: error.message || 'Impossible de réinitialiser le serveur.' };
      }
    }
    const next = resetDatabase();
    dbRef.current = next;
    setDb(next);
    setSessionToken('');
    setSessionIdState(null);
    setCartSafe([]);
    setCartOpen(false);
    setInstalledAt(null);
    setInstalled(false);
    try { localStorage.removeItem('foyerpulse.installedAt'); } catch {}
    return { ok: true };
  }, [setCartSafe]);

  const cartItems = useMemo(
    () =>
      cart
        .map((item) => {
          const product = db.products.find((candidate) => candidate.id === item.productId);
          return product ? { ...item, product } : null;
        })
        .filter(Boolean),
    [cart, db.products],
  );

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.qty, 0),
    [cartItems],
  );
  const cartTotal = useMemo(
    () =>
      Number(
        cartItems.reduce((sum, item) => sum + item.product.price * item.qty, 0).toFixed(2),
      ),
    [cartItems],
  );

  const orderStatus = useMemo(
    () => orderingStatus(db.settings, new Date(now)),
    [db.settings, now],
  );

  const value = {
    db,
    currentUser,
    isStaff,
    isOwner,
    mode,
    serverError,
    installed,
    installedAt,
    cart,
    cartItems,
    cartCount,
    cartTotal,
    cartOpen,
    setCartOpen,
    orderStatus,
    toasts,
    notify,
    dismissToast,
    login,
    register,
    setupOwner,
    logout,
    updateProfile,
    addToCart,
    updateCartQty,
    removeCartItem,
    clearCart,
    placeOrder,
    requestMembership,
    cancelMembershipRequest,
    signupActivity,
    cancelActivity,
    saveProduct,
    deleteProduct,
    updateOrderStatus,
    saveActivity,
    deleteActivity,
    validateMembership,
    revokeMembership,
    saveNews,
    deleteNews,
    addBudgetEntry,
    deleteBudgetEntry,
    setUserRole,
    createUser,
    saveSettings,
    resetSite,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp doit être utilisé dans AppProvider');
  return context;
}
