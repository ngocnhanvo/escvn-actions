<?php
// Isolated deterministic fixture checks; no WordPress DB, credentials, or external calls.
define('ABSPATH', __DIR__);
function add_action($hook, $callback, $priority = 10) {}
function remove_accents($text) { return iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text); }
function get_option($name, $default = '') { return $default; }
function check($actual, $expected, $name) {
    if ($actual !== $expected) { fwrite(STDERR, "FAIL $name\n"); exit(1); }
}
require $argv[1];
function row($province, $ward, $type, $lat = 10.8, $lng = 106.7) {
    return array('compound' => array('province' => $province, 'commune' => $ward),
        'types' => array($type), 'geometry' => array('location' => array('lat' => $lat, 'lng' => $lng)));
}
check(esc_hkd_goong_rest_key(), '', 'no REST key fallback');
$good = row('Ho Chi Minh', 'Hiep Binh', 'house_number');
$wrong = row('Ha Noi', 'Hiep Binh', 'house_number');
$street = row('Ho Chi Minh', 'Hiep Binh', 'street');
$wrong_ward = row('Ho Chi Minh', 'Hiep Phu', 'house_number');
$invalid = row('Ho Chi Minh', 'Hiep Binh', 'house_number', 0);
check(esc_hkd_goong_pick(array($wrong, $wrong_ward, $invalid), 'Thanh pho Ho Chi Minh', 'Phuong Hiep Binh'), null, 'reject wrong area and coordinates');
check(esc_hkd_goong_pick(array($street, $good), 'TP.HCM', 'Phuong Hiep Binh')['precision'], 'address', 'prefer address');
check(esc_hkd_goong_pick(array($street), 'TP.HCM', 'Phuong Hiep Binh')['precision'], 'street', 'street precision');
check(esc_hkd_goong_pick(array($good), 'TP.HCM', 'Phuong Hiep Binh', true)['precision'], 'ward', 'ward-only result never exact');
check(esc_hkd_goong_pick(array(row('Ho Chi Minh', 'Hiep Binh', 'unknown')), 'TP.HCM', 'Phuong Hiep Binh')['precision'], 'ward', 'unknown precision never exact');
echo "HKD geocode selector fixture PASS (no external requests)\n";
