<?php
/**
 * FoyerPulse — API PHP + MariaDB
 *
 * Une seule entrée : api.php?action=XXX
 * Toutes les écritures passent par ici : les données sont donc enregistrées dans MariaDB
 * et partagées entre tous les ordinateurs, et les mots de passe sont hachés côté serveur.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$config = require __DIR__ . '/config.php';

/* ---------- Autorisation d'accès depuis un autre domaine ---------- */
$allowedOrigins = $config['allowed_origins'] ?? ['*'];
$requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array('*', $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . ($requestOrigin !== '' ? $requestOrigin : '*'));
    header('Access-Control-Allow-Credentials: true');
} elseif ($requestOrigin !== '' && in_array($requestOrigin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $requestOrigin);
    header('Access-Control-Allow-Credentials: true');
    header('Vary: Origin');
}
header('Access-Control-Allow-Headers: Content-Type, X-FoyerPulse-Session');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

/* ---------- Petites fonctions utiles ---------- */
// Quelques hébergements n'activent pas mbstring : ces replis suffisent pour nos champs.
if (!function_exists('mb_substr')) {
    function mb_substr(string $s, int $start, ?int $length = null, ?string $encoding = null): string
    {
        return $length === null ? substr($s, $start) : substr($s, $start, $length);
    }
}
if (!function_exists('mb_strlen')) {
    function mb_strlen(string $s, ?string $encoding = null): int
    {
        return strlen($s);
    }
}
if (!function_exists('mb_strtolower')) {
    function mb_strtolower(string $s, ?string $encoding = null): string
    {
        return strtolower($s);
    }
}

function respond(array $data, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(string $message, int $code = 400): void
{
    respond(['ok' => false, 'error' => $message], $code);
}

function requestBody(): array
{
    static $cached = null;
    if ($cached !== null) return $cached;
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        $cached = [];
        return $cached;
    }
    $data = json_decode($raw, true);
    $cached = is_array($data) ? $data : [];
    return $cached;
}

function text($value, int $max = 255): string
{
    return mb_substr(trim((string)($value ?? '')), 0, $max);
}

function toDbDate($value, ?string $fallback = null): ?string
{
    if (!$value) return $fallback;
    $ts = strtotime((string)$value);
    return $ts === false ? $fallback : date('Y-m-d H:i:s', $ts);
}

function toIso($value): ?string
{
    if ($value === null || $value === '') return null;
    $ts = strtotime((string)$value);
    return $ts === false ? null : gmdate('Y-m-d\TH:i:s.000\Z', $ts);
}

function normValue($value)
{
    if (is_bool($value)) return $value ? 1 : 0;
    if (is_array($value) || is_object($value)) {
        return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
    return $value;
}

function validClass($value): string
{
    $classes = [
        'Seconde 1', 'Seconde 2', 'Seconde 3', 'Seconde 4', 'Seconde 5', 'Seconde 6',
        'Première 1', 'Première 2', 'Première 3', 'Première 4', 'Première 5', 'Première 6', 'Première ST2S',
        'Terminale 1', 'Terminale 2', 'Terminale 3', 'Terminale 4', 'Terminale 5', 'Terminale 6', 'Terminale ST2S',
    ];
    $class = text($value, 60);
    return in_array($class, $classes, true) ? $class : '';
}

/* ---------- Connexion à la base ---------- */
function database(array $config): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;
    $host = $config['db_host'] ?? 'localhost';
    $port = (int)($config['db_port'] ?? 3306);
    $name = $config['db_name'] ?? 'foyerpulse';
    $user = $config['db_user'] ?? '';
    $pass = $config['db_pass'] ?? '';
    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $name);
    try {
        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } catch (PDOException $e) {
        error_log('FoyerPulse — connexion MariaDB : ' . $e->getMessage());
        $hint = 'Connexion à la base de données impossible. Vérifie backend/config.php (adresse, nom de base, utilisateur, mot de passe).';
        // Message plus précis (sans révéler le mot de passe) pour aider à corriger.
        $msg = $e->getMessage();
        if (stripos($msg, 'Access denied') !== false) {
            $hint = "Connexion refusée par MariaDB : l'utilisateur ou le mot de passe est incorrect dans backend/config.php.";
        } elseif (stripos($msg, 'Unknown database') !== false) {
            $hint = "La base de données « {$name} » n'existe pas. Crée-la puis importe backend/schema.sql.";
        } elseif (stripos($msg, 'Connection refused') !== false || stripos($msg, 'No such file') !== false || stripos($msg, 'timed out') !== false) {
            $hint = "Impossible de joindre le serveur MariaDB ({$host}:{$port}). Vérifie l'adresse et le port dans backend/config.php.";
        }
        fail($hint, 500);
    }
    return $pdo;
}

function rows(PDO $pdo, string $sql, array $params = []): array
{
    $statement = $pdo->prepare($sql);
    $statement->execute($params);
    return $statement->fetchAll();
}

function one(PDO $pdo, string $sql, array $params = []): ?array
{
    $statement = $pdo->prepare($sql);
    $statement->execute($params);
    $row = $statement->fetch();
    return $row === false ? null : $row;
}

function execSql(PDO $pdo, string $sql, array $params = []): void
{
    $pdo->prepare($sql)->execute($params);
}

/* ---------- Session ---------- */
session_name('foyerpulse_sid');
$cookieSecure = $config['cookie_secure'] ?? null;
$cookieSameSite = $config['cookie_samesite'] ?? 'Lax';

// Si l'API est sur un autre domaine que le site, les navigateurs refusent
// souvent le cookie (SameSite). Le site envoie alors le jeton reçu à la
// connexion : on reprend exactement cette session, sur toutes les pages.
$requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($requestOrigin !== '') {
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $localOrigin = $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? '');
    if (strcasecmp(rtrim($requestOrigin, '/'), rtrim($localOrigin, '/')) !== 0) {
        $cookieSameSite = 'None';
        if ($cookieSecure === null) $cookieSecure = true;
    }
}
session_set_cookie_params([
    'lifetime' => 60 * 60 * 24 * 30,
    'path' => '/',
    'httponly' => true,
    'samesite' => $cookieSameSite,
    'secure' => $cookieSecure === null
        ? (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        : (bool)$cookieSecure,
]);

$sessionToken = (string)($_SERVER['HTTP_X_FOYERPULSE_SESSION'] ?? '');
if ($sessionToken === '') {
    $bodyForSession = requestBody();
    $sessionToken = (string)($bodyForSession['sessionToken'] ?? '');
}
if ($sessionToken !== '' && preg_match('/^[a-zA-Z0-9,\-]{1,80}$/', $sessionToken)) {
    session_id($sessionToken);
}
session_start();

function currentUser(PDO $pdo): ?array
{
    $id = $_SESSION['foyerpulse_user'] ?? null;
    if (!$id) return null;
    return one($pdo, 'SELECT * FROM users WHERE id = ?', [$id]);
}

function safeUser(array $user): array
{
    // Accepte une ligne SQL brute (first_name) ou déjà formatée (firstName).
    if (isset($user['first_name']) && !isset($user['firstName'])) {
        $user = formatRow('users', $user);
    }
    unset($user['passwordHash'], $user['password_hash']);
    return $user;
}

function isStaff(?array $user): bool
{
    return $user !== null && in_array($user['role'], ['bureau', 'admin', 'vendeur', 'proprietaire'], true);
}

function isManager(?array $user): bool
{
    return $user !== null && in_array($user['role'], ['bureau', 'admin', 'proprietaire'], true);
}

function isOwner(?array $user): bool
{
    return $user !== null && $user['role'] === 'proprietaire';
}

/* ---------- Correspondance entre les champs du site et les colonnes MariaDB ---------- */
const MAPS = [
    'users' => [
        'id' => 'id', 'firstName' => 'first_name', 'lastName' => 'last_name',
        'email' => 'email', 'passwordHash' => 'password_hash', 'role' => 'role',
        'classe' => 'classe', 'createdAt' => 'created_at',
    ],
    'products' => [
        'id' => 'id', 'name' => 'name', 'description' => 'description', 'price' => 'price',
        'stock' => 'stock', 'category' => 'category', 'emoji' => 'emoji',
        'gradient' => 'gradient', 'active' => 'active',
    ],
    'orders' => [
        // Le site lit `userId` partout : la colonne SQL reste user_id.
        'id' => 'id', 'ref' => 'ref', 'userId' => 'user_id', 'items' => 'items_json',
        'total' => 'total', 'status' => 'status', 'createdAt' => 'created_at',
        'updatedAt' => 'updated_at',
    ],
    'activities' => [
        'id' => 'id', 'title' => 'title', 'description' => 'description', 'date' => 'date',
        'endDate' => 'end_date', 'location' => 'location', 'capacity' => 'capacity',
        'price' => 'price', 'emoji' => 'emoji', 'gradient' => 'gradient', 'published' => 'published',
    ],
    'registrations' => [
        'id' => 'id', 'activityId' => 'activity_id', 'userId' => 'user_id', 'createdAt' => 'created_at',
    ],
    'memberships' => [
        'id' => 'id', 'userId' => 'user_id', 'name' => 'name', 'classe' => 'classe',
        'status' => 'status', 'number' => 'number', 'requestedAt' => 'requested_at',
        'decidedAt' => 'decided_at', 'decidedBy' => 'decided_by',
    ],
    'news' => [
        'id' => 'id', 'title' => 'title', 'excerpt' => 'excerpt', 'body' => 'body',
        'tag' => 'tag', 'emoji' => 'emoji', 'gradient' => 'gradient', 'date' => 'date',
        'author' => 'author', 'featured' => 'featured',
    ],
    'budget' => [
        'id' => 'id', 'type' => 'type', 'label' => 'label', 'amount' => 'amount',
        'date' => 'date', 'category' => 'category',
    ],
];

const TABLES = [
    'users' => 'users', 'products' => 'products', 'orders' => 'orders',
    'activities' => 'activities', 'registrations' => 'registrations',
    'memberships' => 'memberships', 'news' => 'news', 'budget' => 'budget',
];

const DATE_FIELDS = [
    'users' => ['createdAt'], 'orders' => ['createdAt', 'updatedAt'],
    'activities' => ['date', 'endDate'], 'registrations' => ['createdAt'],
    'memberships' => ['requestedAt', 'decidedAt'], 'news' => ['date'], 'budget' => ['date'],
];

function upsert(PDO $pdo, string $collection, array $data, array $allowed): void
{
    $map = MAPS[$collection];
    $table = TABLES[$collection];
    $columns = [];
    $placeholders = [];
    $params = [];
    $updates = [];

    foreach ($allowed as $field) {
        if (!array_key_exists($field, $data) || !isset($map[$field])) continue;
        $column = $map[$field];
        $columns[] = $column;
        $insertKey = ':i_' . $field;
        $placeholders[] = $insertKey;
        $value = $data[$field];
        if (in_array($field, DATE_FIELDS[$collection] ?? [], true)) {
            $value = toDbDate($value, null);
        }
        $value = normValue($value);
        $params[$insertKey] = $value;
        if ($column !== 'id') {
            $updateKey = ':u_' . $field;
            $updates[] = $column . ' = ' . $updateKey;
            $params[$updateKey] = $value;
        }
    }

    if (!$columns) return;
    $sql = 'INSERT INTO ' . $table . ' (' . implode(', ', $columns) . ') VALUES (' . implode(', ', $placeholders) . ')';
    if ($updates) $sql .= ' ON DUPLICATE KEY UPDATE ' . implode(', ', $updates);
    execSql($pdo, $sql, $params);
}

function deleteRow(PDO $pdo, string $collection, string $id): void
{
    execSql($pdo, 'DELETE FROM ' . TABLES[$collection] . ' WHERE id = ?', [$id]);
}

function rowExists(PDO $pdo, string $collection, string $id): bool
{
    return one($pdo, 'SELECT id FROM ' . TABLES[$collection] . ' WHERE id = ?', [$id]) !== null;
}

/* ---------- Lecture complète pour l'interface ---------- */
function readCollection(PDO $pdo, string $collection, ?string $where = null, array $params = []): array
{
    $sql = 'SELECT * FROM ' . TABLES[$collection];
    if ($where) $sql .= ' WHERE ' . $where;
    $out = [];
    foreach (rows($pdo, $sql, $params) as $row) {
        $out[] = formatRow($collection, $row);
    }
    return $out;
}

function formatRow(string $collection, array $row): array
{
    $map = MAPS[$collection];
    $out = [];
    foreach ($map as $field => $column) {
        if (!array_key_exists($column, $row)) continue;
        $value = $row[$column];
        if (in_array($field, DATE_FIELDS[$collection] ?? [], true)) {
            $value = toIso($value);
        } elseif (in_array($field, ['active', 'published', 'featured'], true)) {
            $value = (bool)$value;
        } elseif (in_array($field, ['price', 'total', 'amount'], true)) {
            $value = (float)$value;
        } elseif (in_array($field, ['stock', 'capacity'], true)) {
            $value = (int)$value;
        }
        // Les articles d'une commande sont stockés en JSON dans MariaDB,
        // mais l'interface les attend sous forme de liste.
        if ($collection === 'orders' && $field === 'items') {
            $decoded = json_decode((string)$value, true);
            $value = is_array($decoded) ? $decoded : [];
        }
        $out[$field] = $value;
    }
    return $out;
}

function getMeta(PDO $pdo, string $key): ?string
{
    try {
        $row = one($pdo, 'SELECT meta_value FROM site_meta WHERE meta_key = ?', [$key]);
        return $row ? (string)$row['meta_value'] : null;
    } catch (Throwable $e) {
        return null;
    }
}

function setMeta(PDO $pdo, string $key, string $value): void
{
    try {
        execSql($pdo,
            'INSERT INTO site_meta (meta_key, meta_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE meta_value = VALUES(meta_value)',
            [$key, $value]
        );
    } catch (Throwable $e) {
        // Table absente sur une ancienne installation : on n'empêche pas le site de fonctionner.
    }
}

/* ---------- Réglages modifiables par le Bureau ---------- */
// Les réglages sont plus longs que l'ancienne colonne VARCHAR(255) : on
// agrandit la colonne sur les sites installés avant cette version.
function ensureSettingsColumn(PDO $pdo): void
{
    static $checked = false;
    if ($checked) return;
    $checked = true;
    try {
        $column = one($pdo, "SHOW COLUMNS FROM site_meta LIKE 'meta_value'");
        if ($column && stripos((string)($column['Type'] ?? ''), 'text') === false) {
            execSql($pdo, 'ALTER TABLE site_meta MODIFY COLUMN meta_value TEXT NOT NULL');
        }
    } catch (Throwable $e) {
        // Migration impossible : readSettings renverra les valeurs par défaut.
    }
}

function defaultSettings(): array
{
    $year = (int)date('Y');
    $start = ((int)date('n') >= 8) ? $year : $year - 1;
    return [
        'schoolYear' => $start . '-' . ($start + 1),
        'location' => 'Salle du foyer, bâtiment B',
        'email' => 'foyer@lycee-saint-michel.fr',
        'ordersOpen' => true,
        'orderLeadMinutes' => 60,
        'orderNotice' => 'Les commandes en ligne sont fermées pour le moment. Passe nous voir au foyer.',
        'slots' => [
            ['id' => 'midi', 'label' => 'Lundi – vendredi', 'days' => [1, 2, 3, 4, 5], 'open' => '12:00', 'close' => '14:00', 'enabled' => true],
            ['id' => 'jeudi', 'label' => 'Jeudi après-midi', 'days' => [4], 'open' => '16:00', 'close' => '18:00', 'enabled' => true],
        ],
    ];
}

function normalizeSettingsValue($value): array
{
    $base = defaultSettings();
    if (!is_array($value)) return $base;
    $settings = $base;
    $year = text($value['schoolYear'] ?? '', 12);
    if (preg_match('/^(\d{4})-(\d{4})$/', $year, $match) && ((int)$match[2] === (int)$match[1] + 1)) {
        $settings['schoolYear'] = $year;
    }
    $settings['location'] = text($value['location'] ?? '', 120) ?: $base['location'];
    $email = text($value['email'] ?? '', 120);
    $settings['email'] = filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : $base['email'];
    $settings['ordersOpen'] = array_key_exists('ordersOpen', $value) ? (bool)$value['ordersOpen'] : true;
    $lead = $value['orderLeadMinutes'] ?? null;
    $settings['orderLeadMinutes'] = is_numeric($lead)
        ? max(0, min(240, (int)round((float)$lead)))
        : $base['orderLeadMinutes'];
    $settings['orderNotice'] = text($value['orderNotice'] ?? '', 220) ?: $base['orderNotice'];
    if (isset($value['slots']) && is_array($value['slots']) && count($value['slots'])) {
        $slots = [];
        foreach (array_slice($value['slots'], 0, 4) as $index => $slot) {
            if (!is_array($slot)) continue;
            $fallback = $base['slots'][$index] ?? $base['slots'][0];
            $id = text($slot['id'] ?? '', 24);
            $days = [];
            if (isset($slot['days']) && is_array($slot['days'])) {
                foreach ($slot['days'] as $day) {
                    $day = (int)$day;
                    if ($day >= 1 && $day <= 7) $days[$day] = $day;
                }
            }
            $days = array_values($days);
            sort($days, SORT_NUMERIC);
            $open = text($slot['open'] ?? '', 5);
            $close = text($slot['close'] ?? '', 5);
            $slots[] = [
                'id' => preg_match('/^[a-zA-Z0-9_-]{1,24}$/', $id) ? $id : ('plage_' . ($index + 1)),
                'label' => text($slot['label'] ?? '', 48) ?: $fallback['label'],
                'days' => $days ?: $fallback['days'],
                'open' => preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $open) ? $open : $fallback['open'],
                'close' => preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $close) ? $close : $fallback['close'],
                'enabled' => array_key_exists('enabled', $slot) ? (bool)$slot['enabled'] : (bool)$fallback['enabled'],
            ];
        }
        if ($slots) $settings['slots'] = $slots;
    }
    return $settings;
}

function readSettings(PDO $pdo): array
{
    ensureSettingsColumn($pdo);
    $raw = getMeta($pdo, 'settings');
    return normalizeSettingsValue($raw !== null ? json_decode($raw, true) : null);
}

function minutesOfTime(string $value): int
{
    $parts = explode(':', $value);
    return ((int)($parts[0] ?? 0)) * 60 + (int)($parts[1] ?? 0);
}

function formatMinutesValue(int $total): string
{
    $minutes = ((($total % 1440) + 1440) % 1440);
    $rest = $minutes % 60;
    return intdiv($minutes, 60) . 'h' . ($rest ? str_pad((string)$rest, 2, '0', STR_PAD_LEFT) : '');
}

function orderingWindow(array $settings, DateTime $now): array
{
    $closed = static function (string $title, string $reason): array {
        return ['open' => false, 'title' => $title, 'reason' => $reason];
    };
    if (empty($settings['ordersOpen'])) {
        return $closed('Commandes suspendues', (string)$settings['orderNotice']);
    }
    $day = (int)$now->format('N');
    $minutes = ((int)$now->format('H')) * 60 + (int)$now->format('i');
    $windows = [];
    foreach ($settings['slots'] as $slot) {
        if (empty($slot['enabled']) || !in_array($day, $slot['days'], true)) continue;
        $start = minutesOfTime((string)$slot['open']);
        $close = minutesOfTime((string)$slot['close']);
        $windows[] = ['start' => $start, 'close' => $close, 'last' => $close - (int)$settings['orderLeadMinutes']];
    }
    if (!$windows) {
        return $closed('Commandes fermées', 'Les commandes sont ouvertes pendant les horaires du foyer.');
    }
    foreach ($windows as $window) {
        if ($window['last'] > $window['start'] && $minutes >= $window['start'] && $minutes < $window['last']) {
            return [
                'open' => true,
                'title' => 'Commandes ouvertes',
                'reason' => 'Dernière commande à ' . formatMinutesValue($window['last']) . ', soit ' . (int)$settings['orderLeadMinutes'] . ' min avant la fermeture.',
            ];
        }
    }
    foreach ($windows as $window) {
        if ($minutes >= $window['start'] && $minutes < $window['close']) {
            return $closed(
                'Commandes fermées',
                'Les commandes sont acceptées jusqu’à ' . formatMinutesValue($window['last'])
                    . ' (' . (int)$settings['orderLeadMinutes'] . ' min avant la fermeture).'
            );
        }
    }
    $first = min(array_column($windows, 'start'));
    return $closed('Commandes fermées', 'Les commandes reprennent à ' . formatMinutesValue($first) . ' pendant les horaires du foyer.');
}

function ensureInstalledMeta(PDO $pdo): ?string
{
    $installedAt = getMeta($pdo, 'installed_at');
    if ($installedAt) return $installedAt;
    try {
        $first = one($pdo, 'SELECT created_at FROM users ORDER BY created_at ASC LIMIT 1');
        if ($first && !empty($first['created_at'])) {
            $installedAt = toIso($first['created_at']) ?: gmdate('Y-m-d\TH:i:s.000\Z');
            setMeta($pdo, 'installed_at', $installedAt);
            return $installedAt;
        }
    } catch (Throwable $e) {
        return null;
    }
    return null;
}

function bootstrap(PDO $pdo): array
{
    $user = currentUser($pdo);
    $staff = isStaff($user);
    $uid = $user['id'] ?? '';

    // Un élève connecté doit recevoir son propre compte dans la réponse,
    // sinon l'interface le considère comme déconnecté après login/inscription.
    $visibleUsers = [];
    if ($staff) {
        $visibleUsers = array_map('safeUser', readCollection($pdo, 'users'));
    } elseif ($user) {
        $visibleUsers = [safeUser($user)];
    }

    $db = [
        'version' => 2,
        'users' => $visibleUsers,
        'products' => readCollection($pdo, 'products', $staff ? null : 'active = 1'),
        'activities' => readCollection($pdo, 'activities', $staff ? null : 'published = 1'),
        // Un élève ne voit que ses propres inscriptions.
        'registrations' => $staff
            ? readCollection($pdo, 'registrations')
            : readCollection($pdo, 'registrations', 'user_id = ?', [$uid]),
        'memberships' => $staff
            ? readCollection($pdo, 'memberships')
            : readCollection($pdo, 'memberships', 'user_id = ?', [$uid]),
        'orders' => $staff
            ? readCollection($pdo, 'orders')
            : readCollection($pdo, 'orders', 'user_id = ?', [$uid]),
        'news' => readCollection($pdo, 'news'),
        'budget' => $staff ? readCollection($pdo, 'budget') : [],
        'settings' => readSettings($pdo),
        'createdAt' => gmdate('Y-m-d\TH:i:s.000\Z'),
    ];

    $installed = (int)one($pdo, 'SELECT COUNT(*) AS n FROM users')['n'] > 0;
    $installedAt = $installed ? ensureInstalledMeta($pdo) : null;

    return [
        'ok' => true,
        'installed' => $installed,
        'installedAt' => $installedAt,
        'sessionUserId' => $uid ?: null,
        'sessionToken' => session_id(),
        'user' => $user ? safeUser($user) : null,
        'db' => $db,
    ];
}

/* ---------- Actions ---------- */
$action = $_GET['action'] ?? (requestBody()['action'] ?? 'bootstrap');

try {
    $pdo = database($config);

    switch ($action) {
        case 'bootstrap':
            respond(bootstrap($pdo));

        case 'login': {
            $body = requestBody();
            $email = mb_strtolower(text($body['email'] ?? ''), 'UTF-8');
            $password = (string)($body['password'] ?? '');
            if ($email === '' || $password === '') fail('Renseigne ton adresse e-mail et ton mot de passe.');
            $user = one($pdo, 'SELECT * FROM users WHERE LOWER(email) = ?', [$email]);
            if (!$user || !password_verify($password, $user['password_hash'])) {
                fail('Adresse e-mail ou mot de passe incorrect.');
            }
            $_SESSION['foyerpulse_user'] = $user['id'];
            $user = one($pdo, 'SELECT * FROM users WHERE id = ?', [$user['id']]);
            respond(['ok' => true, 'user' => safeUser($user)] + bootstrap($pdo));
        }

        case 'register': {
            $body = requestBody();
            $email = mb_strtolower(text($body['email'] ?? ''), 'UTF-8');
            $first = text($body['firstName'] ?? '', 120);
            $last = text($body['lastName'] ?? '', 120);
            $classe = text($body['classe'] ?? '', 60);
            $password = (string)($body['password'] ?? '');
            if ($first === '' || $last === '') fail('Indique ton prénom et ton nom.');
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Cette adresse e-mail ne semble pas valide.');
            if (mb_strlen($password) < 6) fail('Choisis un mot de passe de 6 caractères minimum.');
            if (one($pdo, 'SELECT id FROM users WHERE LOWER(email) = ?', [$email])) {
                fail('Un compte existe déjà avec cette adresse e-mail.');
            }
            $id = text($body['id'] ?? '', 64) ?: 'u_' . bin2hex(random_bytes(8));
            $allowedClasses = [
                'Seconde 1', 'Seconde 2', 'Seconde 3', 'Seconde 4', 'Seconde 5', 'Seconde 6',
                'Première 1', 'Première 2', 'Première 3', 'Première 4', 'Première 5', 'Première 6', 'Première ST2S',
                'Terminale 1', 'Terminale 2', 'Terminale 3', 'Terminale 4', 'Terminale 5', 'Terminale 6', 'Terminale ST2S',
            ];
            if (!in_array($classe, $allowedClasses, true)) $classe = '';
            if ($classe === '') fail('Choisis une classe dans la liste proposée.');
            execSql($pdo,
                'INSERT INTO users (id, first_name, last_name, email, password_hash, role, classe, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [$id, $first, $last, $email, password_hash($password, PASSWORD_DEFAULT), 'eleve', $classe, date('Y-m-d H:i:s')]
            );
            $_SESSION['foyerpulse_user'] = $id;
            $user = one($pdo, 'SELECT * FROM users WHERE id = ?', [$id]);
            respond(['ok' => true, 'user' => safeUser($user)] + bootstrap($pdo));
        }

        case 'setup': {
            if ((int)one($pdo, 'SELECT COUNT(*) AS n FROM users')['n'] > 0) {
                fail('Le site est déjà installé.');
            }
            $body = requestBody();
            $email = mb_strtolower(text($body['email'] ?? ''), 'UTF-8');
            $first = text($body['firstName'] ?? '', 120);
            $last = text($body['lastName'] ?? '', 120);
            $password = (string)($body['password'] ?? '');
            if ($first === '' || $last === '') fail('Indique ton prénom et ton nom.');
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Cette adresse e-mail ne semble pas valide.');
            if (mb_strlen($password) < 6) fail('Choisis un mot de passe de 6 caractères minimum.');
            $id = text($body['id'] ?? '', 64) ?: 'u_' . bin2hex(random_bytes(8));
            $now = date('Y-m-d H:i:s');
            execSql($pdo,
                'INSERT INTO users (id, first_name, last_name, email, password_hash, role, classe, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [$id, $first, $last, $email, password_hash($password, PASSWORD_DEFAULT), 'proprietaire', 'Direction', $now]
            );
            setMeta($pdo, 'installed_at', toIso($now) ?: gmdate('Y-m-d\TH:i:s.000\Z'));
            $_SESSION['foyerpulse_user'] = $id;
            $user = one($pdo, 'SELECT * FROM users WHERE id = ?', [$id]);
            respond(['ok' => true, 'user' => safeUser($user)] + bootstrap($pdo));
        }

        case 'logout':
            unset($_SESSION['foyerpulse_user']);
            respond(['ok' => true]);

        case 'create_user': {
            $user = currentUser($pdo);
            if (!isManager($user)) fail('Cette action est réservée à l’équipe du foyer.', 403);
            $body = requestBody();
            $email = mb_strtolower(text($body['email'] ?? ''), 'UTF-8');
            $first = text($body['firstName'] ?? '', 120);
            $last = text($body['lastName'] ?? '', 120);
            $classe = text($body['classe'] ?? '', 60);
            $password = (string)($body['password'] ?? '');
            $role = text($body['role'] ?? 'eleve', 30);
            $allowedRoles = isOwner($user)
                ? ['eleve', 'bureau', 'admin', 'vendeur']
                : ['eleve', 'admin', 'vendeur'];
            $allowedClasses = [
                'Seconde 1', 'Seconde 2', 'Seconde 3', 'Seconde 4', 'Seconde 5', 'Seconde 6',
                'Première 1', 'Première 2', 'Première 3', 'Première 4', 'Première 5', 'Première 6', 'Première ST2S',
                'Terminale 1', 'Terminale 2', 'Terminale 3', 'Terminale 4', 'Terminale 5', 'Terminale 6', 'Terminale ST2S',
            ];
            if ($first === '' || $last === '') fail('Indique le prénom et le nom.');
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Cette adresse e-mail ne semble pas valide.');
            if (mb_strlen($password) < 6) fail('Choisis un mot de passe de 6 caractères minimum.');
            if (!in_array($classe, $allowedClasses, true)) fail('Choisis une classe dans la liste proposée.');
            if (!in_array($role, $allowedRoles, true)) fail('Ce rôle ne peut pas être attribué ici.', 403);
            if (one($pdo, 'SELECT id FROM users WHERE LOWER(email) = ?', [$email])) {
                fail('Un compte existe déjà avec cette adresse e-mail.');
            }
            $id = text($body['id'] ?? '', 64) ?: 'u_' . bin2hex(random_bytes(8));
            execSql($pdo,
                'INSERT INTO users (id, first_name, last_name, email, password_hash, role, classe, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [$id, $first, $last, $email, password_hash($password, PASSWORD_DEFAULT), $role, $classe, date('Y-m-d H:i:s')]
            );
            $created = one($pdo, 'SELECT * FROM users WHERE id = ?', [$id]);
            respond(['ok' => true, 'user' => safeUser($created)] + bootstrap($pdo));
        }

        case 'reset': {
            $user = currentUser($pdo);
            if (!isOwner($user)) fail('Seul le propriétaire peut réinitialiser le site.', 403);
            foreach (['orders', 'registrations', 'memberships', 'products', 'activities', 'news', 'budget', 'users', 'site_meta'] as $table) {
                try { execSql($pdo, 'DELETE FROM ' . $table); } catch (Throwable $e) { /* table optionnelle */ }
            }
            unset($_SESSION['foyerpulse_user']);
            respond(['ok' => true]);
        }

        case 'save_product': {
            $user = currentUser($pdo);
            if (!isStaff($user)) fail('Cette action est réservée à l’équipe du foyer.', 403);
            $body = requestBody();
            $id = text($body['id'] ?? '', 64) ?: 'p_' . bin2hex(random_bytes(6));
            $name = text($body['name'] ?? '', 180);
            $price = (float)($body['price'] ?? 0);
            $stock = (int)($body['stock'] ?? 0);
            if ($name === '') fail('Le nom du produit est obligatoire.');
            if ($price < 0) fail('Indique un prix valide.');
            if ($stock < 0) fail('Indique un stock valide.');
            $data = [
                'id' => $id,
                'name' => $name,
                'description' => text($body['description'] ?? '', 2000),
                'price' => round($price, 2),
                'stock' => $stock,
                'category' => text($body['category'] ?? 'Snacks', 80) ?: 'Snacks',
                'emoji' => text($body['emoji'] ?? '🍽️', 20) ?: '🍽️',
                'gradient' => text($body['gradient'] ?? 'sun', 30) ?: 'sun',
                'active' => !empty($body['active']),
            ];
            upsert($pdo, 'products', $data, array_keys(MAPS['products']));
            respond(['ok' => true, 'id' => $id] + bootstrap($pdo));
        }

        case 'delete_product': {
            $user = currentUser($pdo);
            if (!isStaff($user)) fail('Cette action est réservée à l’équipe du foyer.', 403);
            $id = text(requestBody()['id'] ?? '', 64);
            if ($id === '') fail('Produit introuvable.');
            deleteRow($pdo, 'products', $id);
            respond(['ok' => true] + bootstrap($pdo));
        }

        case 'save_activity': {
            $user = currentUser($pdo);
            if (!isManager($user)) fail('Cette action est réservée au Bureau.', 403);
            $body = requestBody();
            $id = text($body['id'] ?? '', 64) ?: 'a_' . bin2hex(random_bytes(6));
            $title = text($body['title'] ?? '', 180);
            $date = toDbDate($body['date'] ?? null, null);
            if ($title === '') fail('Le titre de l’activité est obligatoire.');
            if (!$date) fail('Indique une date valide.');
            $data = [
                'id' => $id,
                'title' => $title,
                'description' => text($body['description'] ?? '', 4000),
                'date' => toIso($date),
                'endDate' => toIso(toDbDate($body['endDate'] ?? null, null)),
                'location' => text($body['location'] ?? '', 180),
                'capacity' => max(0, (int)($body['capacity'] ?? 0)),
                'price' => max(0, round((float)($body['price'] ?? 0), 2)),
                'emoji' => text($body['emoji'] ?? '🎉', 20) ?: '🎉',
                'gradient' => text($body['gradient'] ?? 'sun', 30) ?: 'sun',
                'published' => !empty($body['published']),
            ];
            upsert($pdo, 'activities', $data, array_keys(MAPS['activities']));
            respond(['ok' => true, 'id' => $id] + bootstrap($pdo));
        }

        case 'delete_activity': {
            $user = currentUser($pdo);
            if (!isManager($user)) fail('Cette action est réservée au Bureau.', 403);
            $id = text(requestBody()['id'] ?? '', 64);
            if ($id === '') fail('Activité introuvable.');
            deleteRow($pdo, 'activities', $id);
            execSql($pdo, 'DELETE FROM registrations WHERE activity_id = ?', [$id]);
            respond(['ok' => true] + bootstrap($pdo));
        }

        case 'save_news': {
            $user = currentUser($pdo);
            if (!isManager($user)) fail('Cette action est réservée au Bureau.', 403);
            $body = requestBody();
            $id = text($body['id'] ?? '', 64) ?: 'n_' . bin2hex(random_bytes(6));
            $title = text($body['title'] ?? '', 180);
            if ($title === '') fail('Le titre est obligatoire.');
            $data = [
                'id' => $id,
                'title' => $title,
                'excerpt' => text($body['excerpt'] ?? '', 1000),
                'body' => text($body['body'] ?? '', 20000),
                'tag' => text($body['tag'] ?? 'Vie du foyer', 80) ?: 'Vie du foyer',
                'emoji' => text($body['emoji'] ?? '📰', 20) ?: '📰',
                'gradient' => text($body['gradient'] ?? 'wheat', 30) ?: 'wheat',
                'date' => toIso(toDbDate($body['date'] ?? null, date('Y-m-d H:i:s'))),
                'author' => text($body['author'] ?? ($user['first_name'] ?? 'Le Bureau'), 120) ?: 'Le Bureau',
                'featured' => !empty($body['featured']),
            ];
            upsert($pdo, 'news', $data, array_keys(MAPS['news']));
            respond(['ok' => true, 'id' => $id] + bootstrap($pdo));
        }

        case 'delete_news': {
            $user = currentUser($pdo);
            if (!isManager($user)) fail('Cette action est réservée au Bureau.', 403);
            $id = text(requestBody()['id'] ?? '', 64);
            if ($id === '') fail('Actualité introuvable.');
            deleteRow($pdo, 'news', $id);
            respond(['ok' => true] + bootstrap($pdo));
        }

        case 'save_budget': {
            $user = currentUser($pdo);
            if (!isManager($user)) fail('Cette action est réservée au Bureau.', 403);
            $body = requestBody();
            $id = text($body['id'] ?? '', 64) ?: 'b_' . bin2hex(random_bytes(6));
            $label = text($body['label'] ?? '', 180);
            $amount = (float)($body['amount'] ?? 0);
            $type = ($body['type'] ?? 'recette') === 'depense' ? 'depense' : 'recette';
            if ($label === '') fail('Donne un libellé à l’opération.');
            if ($amount <= 0) fail('Indique un montant supérieur à zéro.');
            $data = [
                'id' => $id,
                'type' => $type,
                'label' => $label,
                'amount' => round($amount, 2),
                'date' => toIso(toDbDate($body['date'] ?? null, date('Y-m-d H:i:s'))),
                'category' => text($body['category'] ?? 'Divers', 80) ?: 'Divers',
            ];
            upsert($pdo, 'budget', $data, array_keys(MAPS['budget']));
            respond(['ok' => true, 'id' => $id] + bootstrap($pdo));
        }

        case 'delete_budget': {
            $user = currentUser($pdo);
            if (!isManager($user)) fail('Cette action est réservée au Bureau.', 403);
            $id = text(requestBody()['id'] ?? '', 64);
            if ($id === '') fail('Opération introuvable.');
            deleteRow($pdo, 'budget', $id);
            respond(['ok' => true] + bootstrap($pdo));
        }

        case 'set_order_status': {
            $user = currentUser($pdo);
            if (!isStaff($user)) fail('Cette action est réservée à l’équipe du foyer.', 403);
            $body = requestBody();
            $id = text($body['id'] ?? '', 64);
            $status = text($body['status'] ?? '', 30);
            if (!in_array($status, ['en_attente', 'prete', 'recuperee'], true)) fail('Statut de commande inconnu.');
            if (!rowExists($pdo, 'orders', $id)) fail('Commande introuvable.');
            // Mise à jour directe : un upsert partiel échouerait car les colonnes
            // obligatoires de la commande (ref, user_id, items_json...) manqueraient.
            execSql($pdo, 'UPDATE orders SET status = ?, updated_at = ? WHERE id = ?', [$status, date('Y-m-d H:i:s'), $id]);
            respond(['ok' => true] + bootstrap($pdo));
        }

        case 'set_membership_status': {
            $user = currentUser($pdo);
            if (!isManager($user)) fail('Cette action est réservée au Bureau.', 403);
            $body = requestBody();
            $id = text($body['id'] ?? '', 64);
            $status = text($body['status'] ?? '', 30);
            if (!in_array($status, ['validee', 'revoquee'], true)) fail('Statut d’adhésion inconnu.');
            $existing = one($pdo, 'SELECT * FROM memberships WHERE id = ?', [$id]);
            if (!$existing) fail('Adhésion introuvable.');
            $number = $existing['number'] ?? null;
            if ($status === 'validee' && !$number) {
                $number = 'FP-' . date('Y') . '-' . str_pad((string)random_int(1, 899), 3, '0', STR_PAD_LEFT);
            }
            execSql($pdo, 'UPDATE memberships SET status = ?, number = ?, decided_at = ?, decided_by = ? WHERE id = ?',
                [$status, $number, date('Y-m-d H:i:s'), $user['id'], $id]);
            respond(['ok' => true] + bootstrap($pdo));
        }

        case 'set_user_role': {
            $user = currentUser($pdo);
            if (!isOwner($user)) fail('Seul le propriétaire peut gérer les rôles du foyer.', 403);
            $body = requestBody();
            $id = text($body['id'] ?? '', 64);
            $role = text($body['role'] ?? '', 30);
            if (!in_array($role, ['eleve', 'bureau', 'admin', 'vendeur'], true)) fail('Rôle non autorisé.');
            if ($id === $user['id']) fail('Tu ne peux pas modifier ton propre rôle de propriétaire.');
            if (!rowExists($pdo, 'users', $id)) fail('Compte introuvable.');
            execSql($pdo, 'UPDATE users SET role = ? WHERE id = ?', [$role, $id]);
            respond(['ok' => true] + bootstrap($pdo));
        }

        case 'save_settings': {
            if (!isManager(currentUser($pdo))) fail('Cette action est réservée au Bureau.', 403);
            $body = requestBody();
            $settings = normalizeSettingsValue($body['settings'] ?? $body);
            ensureSettingsColumn($pdo);
            setMeta($pdo, 'settings', json_encode($settings, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
            respond(['ok' => true, 'settings' => $settings] + bootstrap($pdo));
        }

        /* ---------- Actions de l'élève : écriture directe, confirmée par la base ---------- */

        case 'place_order': {
            $user = currentUser($pdo);
            if (!$user) fail('Connecte-toi pour passer commande.', 401);
            $window = orderingWindow(readSettings($pdo), new DateTime());
            if (!$window['open']) fail($window['title'] . ' : ' . $window['reason']);
            $body = requestBody();
            $items = $body['items'] ?? [];
            if (is_string($items)) $items = json_decode($items, true) ?: [];
            if (!is_array($items) || !$items) fail('Ton panier est vide.');

            // On vérifie d'abord hors transaction pour refuser les commandes invalides.
            $trusted = [];
            $total = 0.0;
            foreach ($items as $item) {
                if (!is_array($item)) continue;
                $productId = text($item['productId'] ?? '', 64);
                $qty = max(0, (int)($item['qty'] ?? 0));
                if ($productId === '' || $qty === 0) continue;
                $product = one($pdo, 'SELECT name, price, stock, emoji, active FROM products WHERE id = ?', [$productId]);
                if (!$product || !(int)$product['active'] || (int)$product['stock'] < $qty) {
                    fail('Un produit de ta commande n’est plus disponible.');
                }
                $price = (float)$product['price'];
                $trusted[] = [
                    'productId' => $productId,
                    'name' => (string)$product['name'],
                    'price' => $price,
                    'qty' => $qty,
                    'emoji' => (string)($product['emoji'] ?? '🍽️'),
                ];
                $total += $price * $qty;
            }
            if (!$trusted) fail('Ton panier est vide.');

            $id = 'o_' . bin2hex(random_bytes(8));
            $ref = text($body['ref'] ?? '', 30) ?: ('FP-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(2))));
            $now = date('Y-m-d H:i:s');
            $pdo->beginTransaction();
            try {
                // Verrouillage des stocks : deux élèves ne peuvent pas acheter le dernier article.
                foreach ($trusted as $item) {
                    $lock = one($pdo, 'SELECT stock, active FROM products WHERE id = ? FOR UPDATE', [$item['productId']]);
                    if (!$lock || !(int)$lock['active'] || (int)$lock['stock'] < $item['qty']) {
                        throw new RuntimeException('Un produit de ta commande n’est plus disponible.');
                    }
                }
                execSql($pdo,
                    'INSERT INTO orders (id, ref, user_id, items_json, total, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                    [$id, $ref, $user['id'], normValue($trusted), round($total, 2), 'en_attente', $now, $now]
                );
                foreach ($trusted as $item) {
                    execSql($pdo, 'UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ?', [$item['qty'], $item['productId']]);
                }
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                fail($e->getMessage() !== '' ? $e->getMessage() : 'Commande impossible.');
            }

            $created = [
                'id' => $id, 'ref' => $ref, 'userId' => $user['id'], 'items' => $trusted,
                'total' => round($total, 2), 'status' => 'en_attente',
                'createdAt' => toIso($now), 'updatedAt' => toIso($now),
            ];
            respond(['ok' => true, 'order' => $created] + bootstrap($pdo));
        }

        case 'request_membership': {
            $user = currentUser($pdo);
            if (!$user) fail('Connecte-toi pour demander ta carte.', 401);
            $body = requestBody();
            $name = text($body['name'] ?? '', 180);
            $classe = validClass($body['classe'] ?? '');
            if ($name === '') fail('Indique ton nom complet.');
            if ($classe === '') fail('Choisis une classe dans la liste proposée.');
            $existing = one($pdo, 'SELECT status FROM memberships WHERE user_id = ? ORDER BY requested_at DESC LIMIT 1', [$user['id']]);
            if ($existing && $existing['status'] === 'validee') fail('Ton adhésion est déjà validée.');
            if ($existing && $existing['status'] === 'en_attente') fail('Ta demande est déjà en attente de validation.');
            $id = 'm_' . bin2hex(random_bytes(8));
            $now = date('Y-m-d H:i:s');
            execSql($pdo,
                'INSERT INTO memberships (id, user_id, name, classe, status, number, requested_at, decided_at, decided_by) VALUES (?, ?, ?, ?, ?, NULL, ?, NULL, NULL)',
                [$id, $user['id'], $name, $classe, 'en_attente', $now]
            );
            respond(['ok' => true] + bootstrap($pdo));
        }

        case 'cancel_membership': {
            $user = currentUser($pdo);
            if (!$user) fail('Connecte-toi pour gérer ton adhésion.', 401);
            execSql($pdo,
                "UPDATE memberships SET status = 'annulee', decided_at = ? WHERE user_id = ? AND status = 'en_attente'",
                [date('Y-m-d H:i:s'), $user['id']]
            );
            respond(['ok' => true] + bootstrap($pdo));
        }

        case 'signup_activity': {
            $user = currentUser($pdo);
            if (!$user) fail('Connecte-toi pour t’inscrire à une activité.', 401);
            $activityId = text(requestBody()['id'] ?? '', 64);
            if ($activityId === '') fail('Activité introuvable.');
            $pdo->beginTransaction();
            try {
                $activity = one($pdo, 'SELECT capacity, published FROM activities WHERE id = ? FOR UPDATE', [$activityId]);
                if (!$activity || !(int)$activity['published']) throw new RuntimeException('Cette activité est introuvable.');
                if (one($pdo, 'SELECT id FROM registrations WHERE activity_id = ? AND user_id = ?', [$activityId, $user['id']])) {
                    throw new RuntimeException('Tu es déjà inscrit à cette activité.');
                }
                $capacity = (int)$activity['capacity'];
                if ($capacity > 0) {
                    $taken = (int)one($pdo, 'SELECT COUNT(*) AS n FROM registrations WHERE activity_id = ?', [$activityId])['n'];
                    if ($taken >= $capacity) throw new RuntimeException('Cette activité est complète.');
                }
                execSql($pdo,
                    'INSERT INTO registrations (id, activity_id, user_id, created_at) VALUES (?, ?, ?, ?)',
                    ['r_' . bin2hex(random_bytes(8)), $activityId, $user['id'], date('Y-m-d H:i:s')]
                );
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                fail($e->getMessage() !== '' ? $e->getMessage() : 'Inscription impossible.');
            }
            respond(['ok' => true] + bootstrap($pdo));
        }

        case 'cancel_activity': {
            $user = currentUser($pdo);
            if (!$user) fail('Connecte-toi pour gérer tes inscriptions.', 401);
            $activityId = text(requestBody()['id'] ?? '', 64);
            if ($activityId === '') fail('Activité introuvable.');
            execSql($pdo, 'DELETE FROM registrations WHERE activity_id = ? AND user_id = ?', [$activityId, $user['id']]);
            respond(['ok' => true] + bootstrap($pdo));
        }

        case 'update_profile': {
            $user = currentUser($pdo);
            if (!$user) fail('Connecte-toi pour modifier ton profil.', 401);
            $body = requestBody();
            $first = text($body['firstName'] ?? '', 120);
            $last = text($body['lastName'] ?? '', 120);
            $email = mb_strtolower(text($body['email'] ?? '', 255), 'UTF-8');
            $classe = validClass($body['classe'] ?? '');
            if ($first === '' || $last === '') fail('Le prénom et le nom sont obligatoires.');
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Cette adresse e-mail ne semble pas valide.');
            if ($classe === '' && !isStaff($user)) fail('Choisis une classe dans la liste proposée.');
            if ($classe === '') $classe = text($user['classe'], 60);
            if (one($pdo, 'SELECT id FROM users WHERE LOWER(email) = ? AND id <> ?', [$email, $user['id']])) {
                fail('Cette adresse e-mail est déjà utilisée par un autre compte.');
            }
            execSql($pdo,
                'UPDATE users SET first_name = ?, last_name = ?, email = ?, classe = ? WHERE id = ?',
                [$first, $last, $email, $classe, $user['id']]
            );
            respond(['ok' => true] + bootstrap($pdo));
        }

        case 'sync': {
            $user = currentUser($pdo);
            if (!$user) fail('Connecte-toi avant d’enregistrer des données.', 401);
            $body = requestBody();
            $ops = $body['ops'] ?? [];
            if (!is_array($ops)) fail('Format de synchronisation invalide.');

            $role = $user['role'];
            $staff = isStaff($user);
            $manager = isManager($user);
            $owner = isOwner($user);
            $applied = 0;

            foreach ($ops as $op) {
                if (!is_array($op)) continue;
                $collection = (string)($op['c'] ?? '');
                $id = text($op['id'] ?? '', 64);
                if ($id === '' || !isset(MAPS[$collection])) continue;
                $data = is_array($op['data'] ?? null) ? $op['data'] : [];
                $remove = !empty($op['delete']);
                $exists = rowExists($pdo, $collection, $id);

                /* Les élèves ne peuvent écrire que leurs propres données. */
                if ($collection === 'users') {
                    if ($remove) fail('Les comptes ne peuvent pas être supprimés ici.', 403);
                    if ($id === $user['id']) {
                        // Profil personnel : jamais le mot de passe ni le rôle.
                        $allowed = ['id', 'firstName', 'lastName', 'email', 'classe'];
                        $data['email'] = mb_strtolower(text($data['email'] ?? '', 255), 'UTF-8');
                        if (one($pdo, 'SELECT id FROM users WHERE LOWER(email) = ? AND id <> ?', [$data['email'], $id])) {
                            fail('Cette adresse e-mail est déjà utilisée par un autre compte.');
                        }
                        upsert($pdo, 'users', $data, $allowed);
                        $applied++;
                    } elseif ($owner && $exists) {
                        // Seul le propriétaire change le rôle d'un autre membre.
                        upsert($pdo, 'users', ['id' => $id, 'role' => $data['role'] ?? $user['role']], ['id', 'role']);
                        $applied++;
                    }
                    continue;
                }

                if ($collection === 'products') {
                    if (!$staff) continue; // Le stock est décrémenté par la commande ci-dessous.
                    if ($remove) deleteRow($pdo, $collection, $id);
                    else upsert($pdo, $collection, $data, array_keys(MAPS[$collection]));
                    $applied++;
                    continue;
                }

                if ($collection === 'orders') {
                    if ($role === 'eleve') {
                        if ($remove || $exists) fail('Tu ne peux ni modifier ni supprimer une commande.', 403);
                        // Prix, noms et stock sont revérifiés côté serveur : le navigateur
                        // ne décide ni du montant ni de la disponibilité.
                        $items = $data['items'] ?? [];
                        if (is_string($items)) $items = json_decode($items, true) ?: [];
                        if (!is_array($items)) fail('Format de commande invalide.');
                        $trustedItems = [];
                        $total = 0.0;
                        foreach ($items as $item) {
                            if (!is_array($item)) continue;
                            $productId = text($item['productId'] ?? '', 64);
                            $qty = max(0, (int)($item['qty'] ?? 0));
                            if ($productId === '' || $qty === 0) continue;
                            $product = one($pdo, 'SELECT name, price, stock, emoji, active FROM products WHERE id = ?', [$productId]);
                            if (!$product || !(int)$product['active'] || (int)$product['stock'] < $qty) {
                                fail('Un produit de ta commande n’est plus disponible.');
                            }
                            $price = (float)$product['price'];
                            $trustedItems[] = [
                                'productId' => $productId,
                                'name' => $product['name'],
                                'price' => $price,
                                'qty' => $qty,
                                'emoji' => $product['emoji'],
                            ];
                            $total += $price * $qty;
                        }
                        if (!$trustedItems) fail('Ton panier est vide.');
                        $data['items'] = $trustedItems;
                        $data['total'] = round($total, 2);
                        $data['ref'] = text($data['ref'] ?? '', 30) ?: ('FP-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(2))));
                        $data['user_id'] = $user['id'];
                        $data['userId'] = $user['id'];
                        $data['status'] = 'en_attente';
                        $data['createdAt'] = $data['createdAt'] ?? date('c');
                        $data['updatedAt'] = $data['updatedAt'] ?? $data['createdAt'];
                        upsert($pdo, 'orders', $data, array_keys(MAPS['orders']));
                        // Décrémente le stock en toute sécurité, côté serveur.
                        foreach ($trustedItems as $item) {
                            execSql($pdo, 'UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ?', [$item['qty'], $item['productId']]);
                        }
                        $applied++;
                    } else {
                        if ($remove) fail('Les commandes ne sont pas supprimées.', 403);
                        $status = text($data['status'] ?? 'en_attente', 30);
                        if (!in_array($status, ['en_attente', 'prete', 'recuperee'], true)) fail('Statut de commande inconnu.');
                        execSql($pdo, 'UPDATE orders SET status = ?, updated_at = ? WHERE id = ?', [$status, toDbDate($data['updatedAt'] ?? date('c'), date('Y-m-d H:i:s')), $id]);
                        $applied++;
                    }
                    continue;
                }

                if ($collection === 'registrations') {
                    $ownerId = $data['userId'] ?? ($exists ? one($pdo, 'SELECT user_id FROM registrations WHERE id = ?', [$id])['user_id'] ?? '' : '');
                    if (!$manager && $ownerId !== $user['id']) fail('Tu ne peux gérer que tes propres inscriptions.', 403);
                    if (!$manager && !empty($data['status'])) fail('Statut d’inscription non autorisé.', 403);
                    if (!$remove && !$exists) {
                        $activityId = text($data['activityId'] ?? '', 64);
                        $activity = one($pdo, 'SELECT capacity, published FROM activities WHERE id = ?', [$activityId]);
                        if (!$activity || !(int)$activity['published']) fail('Cette activité est introuvable.');
                        $capacity = (int)$activity['capacity'];
                        if ($capacity > 0) {
                            $taken = (int)one($pdo, 'SELECT COUNT(*) AS n FROM registrations WHERE activity_id = ?', [$activityId])['n'];
                            if ($taken >= $capacity) fail('Cette activité est complète.');
                        }
                    }
                    if ($remove) deleteRow($pdo, $collection, $id);
                    else upsert($pdo, $collection, $data, array_keys(MAPS[$collection]));
                    $applied++;
                    continue;
                }

                if ($collection === 'memberships') {
                    $ownerId = $data['userId'] ?? ($exists ? one($pdo, 'SELECT user_id FROM memberships WHERE id = ?', [$id])['user_id'] ?? '' : '');
                    if (!$manager && $ownerId !== $user['id']) fail('Tu ne peux gérer que ta propre adhésion.', 403);
                    if (!$manager) {
                        $status = $data['status'] ?? 'en_attente';
                        if (!in_array($status, ['en_attente', 'annulee'], true)) fail('Statut d’adhésion non autorisé.', 403);
                        // Un élève ne peut ni se donner un numéro de carte, ni décider à la place du Bureau.
                        $data['userId'] = $user['id'];
                        unset($data['number'], $data['decidedBy']);
                    }
                    if ($remove) deleteRow($pdo, $collection, $id);
                    else upsert($pdo, $collection, $data, array_keys(MAPS[$collection]));
                    $applied++;
                    continue;
                }

                if (in_array($collection, ['activities', 'news', 'budget'], true)) {
                    if (!$manager) fail('Cette rubrique est réservée au Bureau.', 403);
                    if ($remove) deleteRow($pdo, $collection, $id);
                    else upsert($pdo, $collection, $data, array_keys(MAPS[$collection]));
                    $applied++;
                    continue;
                }
            }

            respond(['ok' => true, 'applied' => $applied]);
        }

        default:
            fail('Action inconnue : ' . text($action, 60), 404);
    }
} catch (PDOException $e) {
    error_log('FoyerPulse — base de données : ' . $e->getMessage());
    fail('Erreur de base de données. Vérifie les journaux du serveur.', 500);
} catch (Throwable $e) {
    error_log('FoyerPulse — serveur : ' . $e->getMessage());
    fail('Erreur du serveur. Réessaie dans un instant.', 500);
}
