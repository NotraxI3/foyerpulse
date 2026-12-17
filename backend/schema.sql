-- FoyerPulse — schéma MariaDB
-- À importer dans la base de données créée pour le site.
-- phpMyAdmin : sélectionner la base > onglet SQL > coller ce script > Exécuter.
-- Ligne de commande : mariadb -u UTILISATEUR -p NOM_BASE < schema.sql

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS users (
  id            VARCHAR(64)  NOT NULL,
  first_name    VARCHAR(120) NOT NULL,
  last_name     VARCHAR(120) NOT NULL,
  email         VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('eleve','bureau','admin','vendeur','proprietaire') NOT NULL DEFAULT 'eleve',
  classe        VARCHAR(60)  NOT NULL DEFAULT '',
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id          VARCHAR(64)  NOT NULL,
  name        VARCHAR(180) NOT NULL,
  description TEXT         NULL,
  price       DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  stock       INT          NOT NULL DEFAULT 0,
  category    VARCHAR(80)  NOT NULL DEFAULT 'Snacks',
  emoji       VARCHAR(20)  NOT NULL DEFAULT '🍽️',
  gradient    VARCHAR(30)  NOT NULL DEFAULT 'sun',
  active      TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id         VARCHAR(64)  NOT NULL,
  ref        VARCHAR(30)  NOT NULL,
  user_id    VARCHAR(64)  NOT NULL,
  items_json LONGTEXT     NOT NULL,
  total      DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  status     ENUM('en_attente','prete','recuperee') NOT NULL DEFAULT 'en_attente',
  created_at DATETIME     NOT NULL,
  updated_at DATETIME     NOT NULL,
  PRIMARY KEY (id),
  KEY idx_orders_user (user_id),
  KEY idx_orders_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activities (
  id          VARCHAR(64)  NOT NULL,
  title       VARCHAR(180) NOT NULL,
  description TEXT         NULL,
  date        DATETIME     NOT NULL,
  end_date    DATETIME     NULL DEFAULT NULL,
  location    VARCHAR(180) NOT NULL DEFAULT '',
  capacity    INT          NOT NULL DEFAULT 0,
  price       DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  emoji       VARCHAR(20)  NOT NULL DEFAULT '🎉',
  gradient    VARCHAR(30)  NOT NULL DEFAULT 'sun',
  published   TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS registrations (
  id         VARCHAR(64) NOT NULL,
  activity_id VARCHAR(64) NOT NULL,
  user_id    VARCHAR(64) NOT NULL,
  created_at DATETIME    NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_registration (activity_id, user_id),
  KEY idx_reg_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS memberships (
  id          VARCHAR(64)  NOT NULL,
  user_id     VARCHAR(64)  NOT NULL,
  name        VARCHAR(180) NOT NULL,
  classe      VARCHAR(60)  NOT NULL DEFAULT '',
  status      ENUM('en_attente','validee','revoquee','annulee') NOT NULL DEFAULT 'en_attente',
  number      VARCHAR(40)  NULL DEFAULT NULL,
  requested_at DATETIME    NOT NULL,
  decided_at  DATETIME     NULL DEFAULT NULL,
  decided_by  VARCHAR(64)  NULL DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_membership_user (user_id),
  KEY idx_membership_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS news (
  id       VARCHAR(64)  NOT NULL,
  title    VARCHAR(180) NOT NULL,
  excerpt  TEXT         NULL,
  body     LONGTEXT     NULL,
  tag      VARCHAR(80)  NOT NULL DEFAULT 'Vie du foyer',
  emoji    VARCHAR(20)  NOT NULL DEFAULT '📰',
  gradient VARCHAR(30)  NOT NULL DEFAULT 'wheat',
  date     DATETIME     NOT NULL,
  author   VARCHAR(120) NOT NULL DEFAULT '',
  featured TINYINT(1)   NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS budget (
  id       VARCHAR(64)  NOT NULL,
  type     ENUM('recette','depense') NOT NULL DEFAULT 'recette',
  label    VARCHAR(180) NOT NULL,
  amount   DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  date     DATETIME     NOT NULL,
  category VARCHAR(80)  NOT NULL DEFAULT 'Divers',
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_meta (
  meta_key   VARCHAR(64)  NOT NULL,
  meta_value VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (meta_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
