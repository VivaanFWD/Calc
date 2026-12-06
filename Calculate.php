<?php
declare(strict_types=1);

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'self'; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'");
header('Cache-Control: no-store, private');
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');

function escapeHtml(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function formatNumber(float $value): string
{
    if ($value == 0.0) {
        return '0';
    }

    $formatted = json_encode($value, JSON_PRESERVE_ZERO_FRACTION);
    if (!is_string($formatted)) {
        throw new RuntimeException('Could not format the finite calculation result.');
    }

    return $formatted;
}

function readOperand(string $key, bool $required, array &$errors): ?float
{
    if (!isset($_POST[$key]) || !is_string($_POST[$key])) {
        if ($required) {
            $errors[] = 'Enter a value for ' . ($key === 'num1' ? 'Value A' : 'Value B') . '.';
        }
        return null;
    }

    $raw = trim($_POST[$key]);
    if ($raw === '') {
        if ($required) {
            $errors[] = 'Enter a value for ' . ($key === 'num1' ? 'Value A' : 'Value B') . '.';
        }
        return null;
    }

    if (strlen($raw) > 128 || !is_numeric($raw)) {
        $errors[] = 'Enter a valid finite number for ' . ($key === 'num1' ? 'Value A' : 'Value B') . '.';
        return null;
    }

    $value = (float) $raw;
    if (!is_finite($value)) {
        $errors[] = 'Enter a valid finite number for ' . ($key === 'num1' ? 'Value A' : 'Value B') . '.';
        return null;
    }

    return $value;
}

function respondJson(array $payload, int $status): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
    exit;
}

function wantsJsonResponse(): bool
{
    return isset($_SERVER['HTTP_ACCEPT'])
        && strpos($_SERVER['HTTP_ACCEPT'], 'application/json') !== false;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Allow: POST');
    exit('Method not allowed.');
}

$operations = [
    'add' => ['label' => 'Addition', 'symbol' => '+', 'binary' => true],
    'sub' => ['label' => 'Subtraction', 'symbol' => '−', 'binary' => true],
    'mul' => ['label' => 'Multiplication', 'symbol' => '×', 'binary' => true],
    'div' => ['label' => 'Division', 'symbol' => '÷', 'binary' => true],
    'mod' => ['label' => 'Modulo', 'symbol' => 'mod', 'binary' => true],
    'pow' => ['label' => 'Power', 'symbol' => '^', 'binary' => true],
    'percent' => ['label' => 'Percent', 'symbol' => '%', 'binary' => false],
    'sqrt' => ['label' => 'Square root', 'symbol' => '√', 'binary' => false],
    'sin' => ['label' => 'Sine (degrees)', 'symbol' => 'sin', 'binary' => false],
    'cos' => ['label' => 'Cosine (degrees)', 'symbol' => 'cos', 'binary' => false],
    'tan' => ['label' => 'Tangent (degrees)', 'symbol' => 'tan', 'binary' => false],
    'log10' => ['label' => 'Common logarithm', 'symbol' => 'log₁₀', 'binary' => false],
    'ln' => ['label' => 'Natural logarithm', 'symbol' => 'ln', 'binary' => false],
];

$errors = [];
$operation = isset($_POST['operation']) && is_string($_POST['operation']) ? $_POST['operation'] : '';
if (!isset($operations[$operation])) {
    $errors[] = 'Choose a supported operation.';
}

$isBinary = isset($operations[$operation]) && $operations[$operation]['binary'];
$a = readOperand('num1', true, $errors);
$b = readOperand('num2', $isBinary, $errors);
$result = null;
$expression = '';

if (!$errors && $a !== null) {
    $radians = deg2rad(fmod($a, 360.0));
    switch ($operation) {
        case 'add':
            $result = $a + $b;
            break;
        case 'sub':
            $result = $a - $b;
            break;
        case 'mul':
            $result = $a * $b;
            break;
        case 'div':
            if ($b == 0.0) {
                $errors[] = 'Division by zero is undefined.';
            } else {
                $result = $a / $b;
            }
            break;
        case 'mod':
            if ($b == 0.0) {
                $errors[] = 'Modulo by zero is undefined.';
            } else {
                $result = fmod($a, $b);
            }
            break;
        case 'pow':
            $result = $a ** $b;
            break;
        case 'percent':
            $result = $a / 100;
            break;
        case 'sqrt':
            if ($a < 0.0) {
                $errors[] = 'Square root requires a value greater than or equal to zero.';
            } else {
                $result = sqrt($a);
            }
            break;
        case 'sin':
            $result = sin($radians);
            break;
        case 'cos':
            $result = cos($radians);
            break;
        case 'tan':
            if (abs(cos($radians)) < 1.0e-12) {
                $errors[] = 'Tangent is undefined at this angle.';
            } else {
                $result = tan($radians);
            }
            break;
        case 'log10':
            if ($a <= 0.0) {
                $errors[] = 'Common logarithm requires a value greater than zero.';
            } else {
                $result = log10($a);
            }
            break;
        case 'ln':
            if ($a <= 0.0) {
                $errors[] = 'Natural logarithm requires a value greater than zero.';
            } else {
                $result = log($a);
            }
            break;
    }
}

if (!$errors && $result !== null) {
    if (!is_finite($result)) {
        $errors[] = 'The result is outside the calculator’s supported numeric range.';
        $result = null;
    } else {
        $displayResult = formatNumber($result);
        $rawA = trim((string) $_POST['num1']);
        if ($isBinary) {
            $rawB = trim((string) $_POST['num2']);
            $expression = $rawA . ' ' . $operations[$operation]['symbol'] . ' ' . $rawB;
        } elseif ($operation === 'sqrt') {
            $expression = '√' . $rawA;
        } elseif ($operation === 'percent') {
            $expression = $rawA . '%';
        } else {
            $expression = $operations[$operation]['symbol'] . '(' . $rawA . '°)';
        }
    }
}

if (wantsJsonResponse()) {
    if ($errors) {
        respondJson(['ok' => false, 'error' => implode(' ', $errors)], 422);
    }

    respondJson([
        'ok' => true,
        'expression' => $expression,
        'result' => $displayResult,
        'operation' => $operations[$operation]['label'],
    ], 200);
}

$pageTitle = $errors ? 'Calculation needs attention' : 'Calculation result';
$statusLabel = $errors ? 'CHECK INPUT' : 'CALCULATION COMPLETE';
if ($errors) {
    http_response_code(422);
}
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#080b16">
    <title><?= escapeHtml($pageTitle) ?> · Prism</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <main class="result-page">
        <section class="panel result-card" aria-labelledby="result-title">
            <p class="eyebrow"><?= escapeHtml($statusLabel) ?></p>
            <h1 id="result-title"><?= escapeHtml($pageTitle) ?></h1>
            <?php if ($errors): ?>
                <p class="app-error" role="alert"><?= escapeHtml(implode(' ', $errors)) ?></p>
            <?php else: ?>
                <p class="result-expression"><?= escapeHtml($expression) ?></p>
                <output class="result-value"><?= escapeHtml($displayResult) ?></output>
            <?php endif; ?>
            <a class="calculate-button" href="index.html">Return to calculator</a>
        </section>
    </main>
</body>
</html>
