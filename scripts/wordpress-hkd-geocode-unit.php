<?php
// Isolated deterministic fixture checks; no WordPress DB, credentials, or external calls.
define('ABSPATH', __DIR__);
function add_action($hook, $callback, $priority = 10) {}
function remove_accents($text) { return iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text); }
$GLOBALS['test_options'] = array();
function get_option($name, $default = '') { return $GLOBALS['test_options'][$name] ?? $default; }
function sanitize_text_field($value) { return trim(strip_tags($value)); }
class WP_Error {
    public $code;
    public function __construct($code, $message, $data) { $this->code = $code; }
}
class Hkd_Test_Request {
    public function get_json_params() { return array('address' => '91 Trung Kinh', 'province' => '01', 'ward' => '00000'); }
}
class Hkd_Test_DB {
    public $options = 'wp_options';
    public $last_error = '';
    public $value = null;
    public $query_count = 0;
    public $last_args = array();
    public $changed = 2;
    public function prepare($sql, ...$args) { $this->last_args = $args; return $sql; }
    public function get_var($sql) { return $this->value; }
    public function query($sql) { $this->query_count++; return $this->changed; }
}
$wpdb = new Hkd_Test_DB();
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

$defaults = array('enabled' => 1, 'daily_limit' => 300, 'ip_limit' => 20, 'cache_minutes' => 10);
check(esc_hkd_goong_cost_settings(), $defaults, 'default cost settings');
check(esc_hkd_goong_parse_cost_settings(array('enabled' => '0', 'daily_limit' => '150', 'ip_limit' => '5', 'cache_minutes' => '0')),
    array('enabled' => 0, 'daily_limit' => 150, 'ip_limit' => 5, 'cache_minutes' => 0), 'valid settings');
foreach (array('daily_limit' => '-1', 'ip_limit' => '0', 'cache_minutes' => '1441', 'enabled' => '2') as $name => $bad) {
    $values = $defaults; $values[$name] = $bad;
    check(esc_hkd_goong_parse_cost_settings($values), null, 'reject invalid ' . $name);
}
$values = $defaults; $values['daily_limit'] = array('300');
check(esc_hkd_goong_parse_cost_settings($values), null, 'reject array');
$GLOBALS['test_options']['esc_hkd_goong_rest_api_key'] = 'sample-fixture-rest-key';
check(esc_hkd_goong_geocode_available(), true, 'configured and enabled');
foreach (array(array('enabled' => 0), array('daily_limit' => 0)) as $disabled) {
    $GLOBALS['test_options']['esc_hkd_goong_cost_settings'] = array_merge($defaults, $disabled);
    check(esc_hkd_goong_geocode_available(), false, 'disabled capability');
    check(esc_hkd_goong_reserve_daily_call(), false, 'disabled reservation');
    check($wpdb->query_count, 0, 'disabled does not touch counter');
    $_SERVER['HTTP_ORIGIN'] = 'https://esc.vn';
    check(esc_hkd_goong_geocode(new Hkd_Test_Request())->code, 'hkd_geocode_disabled', 'disabled route before DB/upstream');
}
$GLOBALS['test_options']['esc_hkd_goong_cost_settings'] = array('enabled'=>1, 'daily_limit'=>12, 'ip_limit'=>3, 'cache_minutes'=>2);
check(esc_hkd_goong_cost_settings()['ip_limit'], 3, 'effective IP limit');
check(esc_hkd_goong_reserve_daily_call(), true, 'active atomic reservation');
check($wpdb->last_args[4], 12, 'runtime SQL limit from settings');
$wpdb->changed = 0;
check(esc_hkd_goong_reserve_daily_call(), false, 'quota reached');
$wpdb->value = gmdate('Y-m-d') . ':7';
check(esc_hkd_goong_daily_usage(), 7, 'counter value today');
$wpdb->value = '2001-01-01:123';
check(esc_hkd_goong_daily_usage(), 0, 'previous UTC day ignored');
$wpdb->value = null; check(esc_hkd_goong_daily_usage(), 0, 'uninitialized counter');
$wpdb->value = 'invalid'; check(esc_hkd_goong_daily_usage(), null, 'invalid counter not fake zero');
$wpdb->last_error = 'fixture error'; check(esc_hkd_goong_daily_usage(), null, 'error not fake zero');
$cached = array('suggestion'=>null,'cached_at'=>1000);
check(esc_hkd_goong_cache_hit($cached, 2, 1119), true, 'cache within configured TTL');
check(esc_hkd_goong_cache_hit($cached, 2, 1120), false, 'cache expired by new shorter TTL');
check(esc_hkd_goong_cache_hit($cached, 0, 1001), false, 'cache disabled');
check(esc_hkd_goong_cache_hit(array('suggestion'=>null), 10, 1001), false, 'legacy cache missing timestamp');
define('ESC_HKD_GOONG_DAILY_LIMIT', 50);
check(esc_hkd_goong_cost_settings()['daily_limit'], 50, 'existing constant override respected');
echo "HKD cost settings, validation, disabled guard, reservation, stats and cache fixture PASS (no paid requests)\n";
