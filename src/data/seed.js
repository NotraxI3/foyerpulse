import { DEFAULT_SETTINGS } from '../lib/settings.js';

// Un site neuf : aucune donnée de démonstration.
// Le compte propriétaire est créé à la première ouverture (page d'installation),
// puis le Bureau ajoute les produits, activités, actualités et utilisateurs.
export function createEmptyDatabase() {
  return {
    version: 2,
    users: [],
    products: [],
    activities: [],
    registrations: [],
    memberships: [],
    orders: [],
    news: [],
    budget: [],
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    createdAt: new Date().toISOString(),
  };
}
