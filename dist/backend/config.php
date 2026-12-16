<?php
/**
 * FoyerPulse — configuration du serveur.
 * À modifier après l'upload : remplace les valeurs ci-dessous par celles de ton hébergement.
 */
return [
    // Adresse de la base. Sur la plupart des hébergements : 'localhost' ou '127.0.0.1'.
    'db_host' => '192.168.1.42',
    'db_port' => 3306,
    'db_name' => 'foyerpulse',
    'db_user' => 'root',
    'db_pass' => '21122009',

    // Origines autorisées à appeler l'API (utile si le site est sur un autre domaine).
    // Laisse ['*'] si le site et l'API sont sur le même domaine.
    'allowed_origins' => ['*'],

    // Connexion : laisse 'Lax' si le site et l'API sont sur le même domaine.
    // Mets 'None' (avec HTTPS) si le site et l'API sont sur deux domaines différents.
    'cookie_samesite' => 'Lax',
    'cookie_secure' => null, // null = automatique selon HTTPS
];
