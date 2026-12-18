<?php
/**
 * FoyerPulse — configuration du serveur.
 * À modifier après l'upload : remplace les valeurs ci-dessous par celles de ton hébergement.
 */
return [
    // Adresse de la base MariaDB du foyer.
    'db_host' => 'localhost',
    'db_port' => 3306,
    'db_name' => 'foyerpulse',
    'db_user' => 'foyerpulse',
    'db_pass' => 'FoyerPulse2026DB',

    // Origines autorisées à appeler l'API (utile si le site est sur un autre domaine).
    // Laisse ['*'] si le site et l'API sont sur le même domaine.
    'allowed_origins' => ['*'],

    // La connexion est conservée par un jeton renvoyé à chaque appel, même si le
    // navigateur ne transmet pas le cookie. Ces réglages sont donc automatiques ;
    // décommente-les seulement si ton hébergeur impose une valeur fixe.
    // 'cookie_samesite' => 'Lax',
    // 'cookie_secure' => null,
];
