# FoyerPulse

Site du foyer du lycée Saint-Michel, en français et responsive : accueil, boutique, activités, carte de membre, actualités, comptes élèves et espace Bureau.

Le projet utilise **React (JavaScript)** + Vite pour l’interface, et **PHP + MariaDB** pour la base de données et l’API. Il n’y a pas de TypeScript.

## Ce que le site permet

- **Visiteurs** : consulter l’accueil, les produits, les activités et les actualités.
- **Élèves connectés** : commander à la boutique (paiement en espèces au retrait), s’inscrire/se désinscrire d’une activité, demander une carte de membre et suivre leurs informations dans « Mon compte ».
- **Bureau** : gérer les produits, les stocks, les commandes (en attente → prête → récupérée), les activités et les inscrits, les demandes d’adhésion, les actualités et le budget (recettes/dépenses).
- **Propriétaire** : mêmes accès que le Bureau, et peut aussi attribuer ou retirer le rôle Bureau.

## Réglages du foyer (espace Bureau)

Dans **Bureau → Réglages**, le Bureau, l’Admin ou le propriétaire peut choisir :

- **l’année scolaire** (affichée sur la carte de membre, l’accueil et les pages de compte) ;
- **les horaires d’ouverture** : plusieurs plages, avec les jours et les heures de début/fin ;
- **le lieu du foyer** et **l’adresse e-mail de contact** ;
- **les commandes en ligne** : les autoriser ou les suspendre, choisir le délai maximum avant la fermeture (60 minutes par défaut, donc une heure) et rédiger le message affiché quand les commandes sont fermées.

Les réglages sont enregistrés dans MariaDB (table `site_meta`, clé `settings`) et renvoyés à tous les appareils. Dans l’aperçu sans PHP, ils sont gardés dans le navigateur. Les horaires et l’année choisis apparaissent sur l’accueil, la boutique, le panier, l’en-tête, le pied de page et les cartes de membre. Les commandes sont refusées en dehors de la fenêtre définie, aussi bien dans le site que dans l’API PHP.

## Installation (avec base de données MariaDB)

1. Crée une base MariaDB (par exemple `foyerpulse`) puis importe `backend/schema.sql` (phpMyAdmin > onglet SQL, ou `mariadb -u UTILISATEUR -p foyerpulse < backend/schema.sql`).
2. Ouvre `backend/config.php` et renseigne les identifiants de ta base MariaDB (`db_host`, `db_port`, `db_name`, `db_user`, `db_pass`). Le fichier contient un exemple à remplacer par tes vraies valeurs.
3. Installe et construis le site :
   ```bash
   npm install
   npm run build
   ```
4. Dépose sur ton serveur le contenu de `dist/` (le site, avec le dossier `backend/` déjà copié dedans) **ou** le contenu de `dist/` et le dossier `backend/` à côté.
5. Dans `public/config.json` (avant la compilation) ou `dist/config.json` (après), indique l'adresse de l'API :
   - site et API sur le même domaine : `{ "apiUrl": "/backend/api.php" }`
   - site installé dans un sous-dossier : `{ "apiUrl": "backend/api.php" }` (chemin relatif)
   - API sur un autre domaine : `{ "apiUrl": "https://exemple.fr/backend/api.php" }` (le site envoie un jeton de session, donc la connexion tient même entre domaines).
6. **Vérifie la connexion** en ouvrant `https://ton-domaine/backend/status.php` dans le navigateur. Cette page indique précisément ce qui manque (mot de passe, base absente, tables non importées, extension PHP manquante) et confirme la date de première installation. Quand tout est vert, ouvre la page d'accueil du site.

Le site appelle alors l'API PHP, qui enregistre les comptes, commandes, inscriptions, adhésions, actualités et budget dans MariaDB. Les mots de passe sont hachés côté serveur, les prix et les stocks sont revérifiés côté serveur, et les droits sont vérifiés selon le rôle. **Une commande, une demande de carte ou une inscription ne sont affichées comme réussies qu'après confirmation écrite de MariaDB** : le message « enregistré » ne s'affiche plus si l'écriture a échoué. La commande décrémente le stock dans la même transaction, et le Bureau reçoit la commande et la nouvelle adhésion sans avoir à rouvrir sa page (relecture automatique toutes les 20 secondes et au retour sur l'onglet). Si l'API est absente ou injoignable, le site repasse automatiquement en mode local pour rester utilisable ; dans ce mode, les onglets d'un même navigateur se synchronisent entre eux. Si le serveur PHP répond avec une erreur de base, le site affiche le message exact au lieu de masquer le problème : corrige `backend/config.php` puis recharge la page.

**Rester connecté :** après l'installation, l'inscription ou la connexion, le serveur renvoie un jeton de session que le site renvoie à chaque appel. La connexion reste donc valable quand on change de page, qu'on recharge, ou quand le cookie n'est pas transmis (site et API sur deux domaines). Le site essaie aussi plusieurs fois si le réseau coupe brièvement et ne retombe pas en mode local après avoir rejoint la base. Revenir sur l'onglet après une absence relit la base et rafraîchit la session.

**Date de première installation :** le serveur enregistre la date de la toute première installation dans la table `site_meta` (créée par `backend/schema.sql`). Elle est visible dans l’espace Bureau et sur `backend/status.php`. Si tu mets à jour un site déjà installé sans cette table, réimporte simplement le nouveau `schema.sql` (ou crée la table) : aucune donnée existante n’est supprimée, et la date sera déduite automatiquement du premier compte.

## Première utilisation

1. Ouvre le site : la page d’installation s’affiche (base vide).
2. Crée le compte **propriétaire**.
3. Depuis l’espace Bureau, ajoute les produits, activités et actualités, puis crée les comptes du Bureau si besoin. La date de première installation est enregistrée automatiquement et affichée dans le Bureau.
4. Les élèves créent leur compte depuis la page « Inscription ».

## Lancer sans serveur PHP (aperçu local)

Si `public/config.json` laisse `"apiUrl": ""`, le site fonctionne en mode local dans le navigateur (sauvegarde `localStorage`). C’est pratique pour tester l’interface, mais ce n’est pas un mode partagé entre plusieurs ordinateurs. Pour un usage réel partagé, configure MariaDB + PHP comme ci-dessus.

Pour prévisualiser le build statique :

```bash
npm run build
npx serve dist
```

## Notes

- Classes proposées : Seconde 1 à 6, Première 1 à 6 + Première ST2S, Terminale 1 à 6 + Terminale ST2S.
- Paiement boutique : **en espèces au retrait au foyer** (aucun paiement en ligne).
- Le build produit aussi les dossiers de routes (`boutique/`, `activites/`, etc.) et un `404.html` pour les hébergements statiques.
