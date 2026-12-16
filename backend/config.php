<?php
/**
 * FoyerPulse — configuration du serveur.
 * À modifier après l'upload : remplace les valeurs ci-dessous par celles de ton hébergement.
 */
return [
    // Adresse de la base. Sur la plupart des hébergements : 'localhost' ou '127.0.0.1'.
    'db_host' => 'localhost',
    'db_port' => 3306,
    'db_name' => 'foyerpulse',
    'db_user' => 'foyerpulse',
    'db_pass' => 'CHANGE_MOI',

    // Origines autorisées à appeler l'API (utile si le site est sur un autre domaine).
    // Laisse ['*'] si le site et l'API sont sur le même domaine.
    'allowed_origins' => ['*'],
];
