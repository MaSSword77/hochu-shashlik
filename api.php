<?php
/**
 * HORECA UNIVERSAL TEMPLATE — Zero-DB Server Backend (api.php)
 * Работает из коробки на Timeweb / Beget / любом PHP-хостинге.
 * Хранит заказы со всех устройств, меню, цены, стоп-лист и фото блюд.
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');

// PIN менеджера (должен совпадать с owner.pin в config.js)
$MANAGER_PIN = '1234';

$DATA_DIR = __DIR__ . '/data';
$UPLOAD_DIR = __DIR__ . '/uploads';
$ORDERS_FILE = $DATA_DIR . '/orders.json';
$MENU_FILE = $DATA_DIR . '/menu.json';

if (!is_dir($DATA_DIR)) {
    @mkdir($DATA_DIR, 0755, true);
    @file_put_contents($DATA_DIR . '/.htaccess', "Deny from all\n");
}
if (!is_dir($UPLOAD_DIR)) {
    @mkdir($UPLOAD_DIR, 0755, true);
}

function respond($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function read_json($file, $default) {
    if (!file_exists($file)) return $default;
    $raw = @file_get_contents($file);
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : $default;
}

function write_json($file, $data) {
    $fp = @fopen($file, 'c+');
    if (!$fp) return false;
    if (flock($fp, LOCK_EX)) {
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
        fflush($fp);
        flock($fp, LOCK_UN);
    }
    fclose($fp);
    return true;
}

function require_pin($expectedPin) {
    $pin = '';
    if (isset($_SERVER['HTTP_X_MANAGER_PIN'])) {
        $pin = trim($_SERVER['HTTP_X_MANAGER_PIN']);
    } elseif (isset($_GET['pin'])) {
        $pin = trim($_GET['pin']);
    }
    if ($pin !== $expectedPin) {
        respond(['ok' => false, 'error' => 'Неверный PIN-код'], 401);
    }
}

$action = isset($_GET['action']) ? $_GET['action'] : 'ping';
$method = $_SERVER['REQUEST_METHOD'];

// 1. Health check (auto-detection by frontend)
if ($action === 'ping') {
    respond(['ok' => true, 'server' => true]);
}

// 2. Public: Get current saved menu (or null if not customized yet)
if ($action === 'menu' && $method === 'GET') {
    if (!file_exists($MENU_FILE)) {
        respond(['ok' => true, 'menu' => null]);
    }
    $menu = read_json($MENU_FILE, null);
    respond(['ok' => true, 'menu' => $menu]);
}

// 3. Public: Create a new customer order (visible on ALL manager devices)
if ($action === 'create_order' && $method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!is_array($body) || empty($body['items'])) {
        respond(['ok' => false, 'error' => 'Пустой заказ'], 400);
    }

    $order = [
        'id' => isset($body['id']) ? preg_replace('/[^0-9A-Za-z-]/', '', (string)$body['id']) : (string)rand(1000, 9999),
        'createdAt' => isset($body['createdAt']) ? (string)$body['createdAt'] : gmdate('c'),
        'status' => 'new',
        'mode' => ($body['mode'] ?? 'delivery') === 'pickup' ? 'pickup' : 'delivery',
        'name' => mb_substr(trim((string)($body['name'] ?? '')), 0, 100),
        'phone' => mb_substr(trim((string)($body['phone'] ?? '')), 0, 40),
        'address' => mb_substr(trim((string)($body['address'] ?? '')), 0, 220),
        'comment' => mb_substr(trim((string)($body['comment'] ?? '')), 0, 300),
        'items' => array_slice($body['items'], 0, 50),
        'subtotal' => (float)($body['subtotal'] ?? 0),
        'discount' => (float)($body['discount'] ?? 0),
        'deliveryFee' => (float)($body['deliveryFee'] ?? 0),
        'total' => (float)($body['total'] ?? 0)
    ];

    $orders = read_json($ORDERS_FILE, []);
    array_unshift($orders, $order);
    $orders = array_slice($orders, 0, 500);
    write_json($ORDERS_FILE, $orders);

    respond(['ok' => true, 'order' => $order]);
}

// 4. Manager: List all orders
if ($action === 'orders' && $method === 'GET') {
    require_pin($MANAGER_PIN);
    $orders = read_json($ORDERS_FILE, []);
    respond(['ok' => true, 'orders' => $orders]);
}

// 5. Manager: Update order status or delete order
if ($action === 'update_order' && $method === 'POST') {
    require_pin($MANAGER_PIN);
    $body = json_decode(file_get_contents('php://input'), true);
    $id = (string)($body['id'] ?? '');
    if ($id === '') respond(['ok' => false, 'error' => 'Missing id'], 400);

    $orders = read_json($ORDERS_FILE, []);
    if (!empty($body['delete'])) {
        $orders = array_values(array_filter($orders, function ($o) use ($id) {
            return (string)($o['id'] ?? '') !== $id;
        }));
    } else {
        $newStatus = in_array($body['status'] ?? '', ['new', 'cooking', 'done'], true) ? $body['status'] : 'new';
        foreach ($orders as &$o) {
            if ((string)($o['id'] ?? '') === $id) {
                $o['status'] = $newStatus;
                break;
            }
        }
        unset($o);
    }
    write_json($ORDERS_FILE, $orders);
    respond(['ok' => true, 'orders' => $orders]);
}

// 6. Manager: Save updated menu (prices, weights, availability, images, new/deleted dishes)
if ($action === 'save_menu' && $method === 'POST') {
    require_pin($MANAGER_PIN);
    $body = json_decode(file_get_contents('php://input'), true);
    if (!isset($body['menu']) || !is_array($body['menu'])) {
        respond(['ok' => false, 'error' => 'Invalid menu payload'], 400);
    }
    write_json($MENU_FILE, $body['menu']);
    respond(['ok' => true, 'count' => count($body['menu'])]);
}

// 7. Manager: Upload dish photo
if ($action === 'upload_image' && $method === 'POST') {
    require_pin($MANAGER_PIN);
    if (empty($_FILES['image']) || $_FILES['image']['error'] !== UPLOAD_ERR_OK) {
        respond(['ok' => false, 'error' => 'Файл не загружен'], 400);
    }
    $file = $_FILES['image'];
    if ($file['size'] > 6 * 1024 * 1024) {
        respond(['ok' => false, 'error' => 'Файл больше 6 МБ'], 400);
    }
    $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
        respond(['ok' => false, 'error' => 'Допустимы только JPG, PNG или WebP'], 400);
    }
    $filename = 'dish_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
    $dest = $UPLOAD_DIR . '/' . $filename;
    if (!move_uploaded_file($file['tmp_name'], $dest)) {
        respond(['ok' => false, 'error' => 'Не удалось сохранить файл'], 500);
    }
    respond(['ok' => true, 'url' => './uploads/' . $filename]);
}

respond(['ok' => false, 'error' => 'Unknown action'], 404);
