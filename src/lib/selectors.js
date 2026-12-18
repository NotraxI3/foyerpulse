export function getUser(db, id) {
  return db.users.find((user) => user.id === id) || null;
}

export function getProduct(db, id) {
  return db.products.find((product) => product.id === id) || null;
}

export function getMembership(db, userId) {
  const list = db.memberships.filter((membership) => membership.userId === userId);
  if (!list.length) return null;
  const order = { validee: 0, en_attente: 1, revoquee: 2, annulee: 3 };
  return [...list].sort((a, b) => order[a.status] - order[b.status])[0];
}

export function getActivity(db, id) {
  return db.activities.find((activity) => activity.id === id) || null;
}

export function registrationsFor(db, activityId) {
  return db.registrations
    .filter((registration) => registration.activityId === activityId)
    .map((registration) => ({
      ...registration,
      user: getUser(db, registration.userId),
    }))
    .filter((registration) => registration.user);
}

export function registrationsForUser(db, userId) {
  return db.registrations
    .filter((registration) => registration.userId === userId)
    .map((registration) => ({
      ...registration,
      activity: getActivity(db, registration.activityId),
    }))
    .filter((registration) => registration.activity);
}

export function isRegistered(db, activityId, userId) {
  return db.registrations.some(
    (registration) => registration.activityId === activityId && registration.userId === userId,
  );
}

export function upcomingActivities(db) {
  const now = Date.now();
  return db.activities
    .filter((activity) => new Date(activity.date).getTime() >= now)
    .sort((a, b) => new Date(a.date) - new Date(b.date));
}

export function pastActivities(db) {
  const now = Date.now();
  return db.activities
    .filter((activity) => new Date(activity.date).getTime() < now)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

// Certaines bases installées avant la correction du champ peuvent encore
// renvoyer `user_id` : on accepte les deux formes.
export function orderUserId(order) {
  return order?.userId || order?.user_id || '';
}

export function ordersForUser(db, userId) {
  return db.orders
    .filter((order) => orderUserId(order) === userId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function budgetTotals(db) {
  const manualIncome = db.budget
    .filter((entry) => entry.type === 'recette')
    .reduce((sum, entry) => sum + Number(entry.amount), 0);
  const expenses = db.budget
    .filter((entry) => entry.type === 'depense')
    .reduce((sum, entry) => sum + Number(entry.amount), 0);
  const shopIncome = db.orders
    .filter((order) => order.status === 'recuperee')
    .reduce((sum, order) => sum + Number(order.total), 0);
  const income = manualIncome + shopIncome;
  return {
    manualIncome,
    shopIncome,
    income,
    expenses,
    balance: income - expenses,
  };
}

export function adminStats(db) {
  const pendingOrders = db.orders.filter((order) => order.status === 'en_attente').length;
  const readyOrders = db.orders.filter((order) => order.status === 'prete').length;
  const pendingMemberships = db.memberships.filter((membership) => membership.status === 'en_attente')
    .length;
  const lowStock = db.products.filter((product) => product.active && product.stock <= 10).length;
  const totals = budgetTotals(db);
  return { pendingOrders, readyOrders, pendingMemberships, lowStock, ...totals };
}

export function pendingMemberships(db) {
  return db.memberships
    .filter((membership) => membership.status === 'en_attente')
    .map((membership) => ({ ...membership, user: getUser(db, membership.userId) }))
    .sort((a, b) => new Date(b.requestedAt) - new Date(a.requestedAt));
}

export function allMemberships(db) {
  return [...db.memberships]
    .map((membership) => ({ ...membership, user: getUser(db, membership.userId) }))
    .sort((a, b) => new Date(b.requestedAt) - new Date(a.requestedAt));
}

export function sortedNews(db) {
  return [...db.news].sort((a, b) => new Date(b.date) - new Date(a.date));
}
