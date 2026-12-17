<?php
/**
 * FoyerPulse — page de diagnostic de la base de données.
 * Ouvre cette page dans le navigateur après l'installation pour vérifier
 * que PHP, MariaDB et le schéma sont bien en place.
 */
declare(strict_types=1);

header('Content-Type: text/html; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$config = require __DIR__ . '/config.php';

$checks = [];
$allOk = true;

function addCheck(string $label, bool $ok, string $detail, ?bool &$allOk): void
{
    if (!$ok) $allOk = false;
    $checks[] = ['label' => $label, 'ok' => $ok, 'detail' => $detail];
}

function h(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

addCheck('PHP', true, 'PHP ' . PHP_VERSION . ' est actif.', $allOk);
addCheck('Extension PDO MySQL', extension_loaded('pdo_mysql'), extension_loaded('pdo_mysql')
    ? 'Le pilote MariaDB/MySQL est disponible.'
    : "L'extension pdo_mysql n'est pas activée. Demande à ton hébergeur de l'activer.", $allOk);

$pdo = null;
if (extension_loaded('pdo_mysql')) {
    try {
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $config['db_host'] ?? 'localhost',
            (int)($config['db_port'] ?? 3306),
            $config['db_name'] ?? 'foyerpulse'
        );
        $pdo = new PDO($dsn, $config['db_user'] ?? '', $config['db_pass'] ?? '', [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        addCheck('Connexion MariaDB', true, 'Connecté à la base « ' . ($config['db_name'] ?? 'foyerpulse') . ' » sur ' . ($config['db_host'] ?? 'localhost') . ':' . (int)($config['db_port'] ?? 3306) . '.', $allOk);
    } catch (PDOException $e) {
        $message = $e->getMessage();
        $detail = 'Connexion impossible. Vérifie backend/config.php (adresse, port, nom de base, utilisateur, mot de passe).';
        if (stripos($message, 'Access denied') !== false) {
            $detail = "Accès refusé : l'utilisateur ou le mot de passe est incorrect dans backend/config.php.";
        } elseif (stripos($message, 'Unknown database') !== false) {
            $detail = "La base n'existe pas. Crée-la puis importe backend/schema.sql.";
        } elseif (stripos($message, 'Connection refused') !== false || stripos($message, 'No such file') !== false || stripos($message, 'timed out') !== false) {
            $detail = "Serveur MariaDB injoignable. Vérifie l'adresse et le port dans backend/config.php.";
        }
        addCheck('Connexion MariaDB', false, $detail, $allOk);
    }
}

if ($pdo instanceof PDO) {
    $expected = ['users', 'products', 'orders', 'activities', 'registrations', 'memberships', 'news', 'budget'];
    $missing = [];
    foreach ($expected as $table) {
        try {
            $pdo->query('SELECT 1 FROM ' . $table . ' LIMIT 1');
        } catch (PDOException $e) {
            $missing[] = $table;
        }
    }
    addCheck('Tables du site', count($missing) === 0, count($missing) === 0
        ? 'Les tables principales sont présentes.'
        : 'Tables manquantes : ' . implode(', ', $missing) . '. Importe backend/schema.sql dans ta base.', $allOk);

    try {
        $pdo->query('SELECT 1 FROM site_meta LIMIT 1');
        $installed = $pdo->query("SELECT meta_value FROM site_meta WHERE meta_key = 'installed_at' LIMIT 1")->fetch();
        $detail = $installed && !empty($installed['meta_value'])
            ? 'Date de première installation enregistrée : ' . $installed['meta_value'] . '.'
            : "La table est prête. La date sera enregistrée lors de la première installation du site.";
        addCheck("Date d'installation", true, $detail, $allOk);
    } catch (PDOException $e) {
        addCheck("Date d'installation", false, "La table site_meta est absente. Le site fonctionne, mais la date de première installation ne sera pas enregistrée. Réimporte backend/schema.sql (ou exécute la commande indiquée dans le README).", $allOk);
    }

    if (count($missing) === 0) {
        try {
            $count = (int)$pdo->query('SELECT COUNT(*) AS n FROM users')->fetch()['n'];
            addCheck('Comptes enregistrés', true, $count . ' compte(s) dans la base. Le premier compte propriétaire se crée depuis la page d’installation du site.', $allOk);
        } catch (PDOException $e) {
            addCheck('Comptes enregistrés', false, 'Lecture impossible : ' . $e->getMessage(), $allOk);
        }
    }
}
?>
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>FoyerPulse — diagnostic de la base</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fbf5e9;color:#3b2b23;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px}
    .card{max-width:640px;width:100%;background:#fff;border-radius:20px;padding:32px;box-shadow:0 20px 60px rgba(90,40,25,.12);border:1px solid #eadfd0}
    h1{margin:0 0 8px;font-size:26px;color:#a6402f}
    p.lead{margin:0 0 24px;color:#7b6659;line-height:1.5}
    ul{list-style:none;margin:0;padding:0;display:grid;gap:12px}
    li{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border-radius:12px;background:#faf4ea}
    li.bad{background:#fff0ec}
    .mark{flex:0 0 24px;height:24px;border-radius:50%;display:grid;place-items:center;background:#dff3e4;color:#277a45;font-weight:700}
    li.bad .mark{background:#ffd9d0;color:#a6402f}
    strong{display:block;margin-bottom:3px}
    span{font-size:14px;color:#6f5b50;line-height:1.45}
    .result{margin-top:24px;padding:16px;border-radius:12px;font-weight:700;text-align:center}
    .ok{background:#e5f6e9;color:#1d6b39}
    .ko{background:#ffe3dc;color:#8e3324}
    code{background:#f1e7d9;padding:2px 5px;border-radius:5px}
  </style>
</head>
<body>
  <div class="card">
    <h1>FoyerPulse — état de la base</h1>
    <p class="lead">Cette page vérifie que le serveur peut utiliser la base de données. Elle ne modifie aucune donnée.</p>
    <ul>
      <?php foreach ($checks as $check): ?>
        <li class="<?= $check['ok'] ? 'good' : 'bad' ?>">
          <span class="mark"><?= $check['ok'] ? '✓' : '!' ?></span>
          <div><strong><?= h($check['label']) ?></strong><span><?= h($check['detail']) ?></span></div>
        </li>
      <?php endforeach; ?>
    </ul>
    <div class="result <?= $allOk ? 'ok' : 'ko' ?>">
      <?= $allOk ? 'Tout est prêt : le site peut utiliser la base de données.' : 'Il reste un problème à corriger : lis les messages ci-dessus.' ?>
    </div>
    <p class="lead" style="margin:20px 0 0;font-size:13px">Après correction, recharge cette page. Pour installer le site, ouvre ensuite la page d’accueil du site.</p>
  </div>
</body>
</html>
