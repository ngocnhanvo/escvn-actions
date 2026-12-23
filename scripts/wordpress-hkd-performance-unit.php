<?php
// Isolated public-read and invalidation fixtures. No real WordPress/DB writes.
define('ABSPATH', __DIR__);
define('ARRAY_A', 'ARRAY_A');
function expect($ok,$label) { if (!$ok) { fwrite(STDERR,"FAIL $label\n"); exit(1); } }
class WP_Error { public $code; function __construct($code,$message,$data) {$this->code=$code;} }
class WP_REST_Response {
    private $data; public $headers=array();
    function __construct($data) {$this->data=$data;}
    function get_data(){return $this->data;}
    function get_status(){return 200;}
    function header($k,$v){$this->headers[$k]=$v;}
}
class Request {
    private $params; private $method;
    function __construct($p=array(),$m='GET'){$this->params=$p;$this->method=$m;}
    function get_params(){return $this->params;}
    function get_param($k){return $this->params[$k]??null;}
    function get_method(){return $this->method;}
}
$transients=array();$options=array();$generation=0;
function wp_json_encode($x){return json_encode($x);}
function is_wp_error($x){return $x instanceof WP_Error;}
function rest_ensure_response($x){return $x instanceof WP_REST_Response?$x:new WP_REST_Response($x);}
function get_option($k,$default=false){global $options;return $options[$k]??$default;}
function update_option($k,$v,$autoload=false){global $options;$options[$k]=$v;return true;}
function wp_generate_uuid4(){global $generation;return 'revision-'.(++$generation);}
function get_transient($k){global $transients;return $transients[$k]['value']??false;}
function set_transient($k,$v,$ttl){global $transients;$transients[$k]=array('value'=>$v,'ttl'=>$ttl);return true;}
function delete_transient($k){global $transients;unset($transients[$k]);return true;}
function remove_accents($s){return $s;}
class FixtureDB {
    public $prefix='wp_'; public $last_error=''; public $reads=0;public $fail=false; public $published=2;
    public $sql=array();
    function prepare($sql,$args){return $sql;}
    function esc_like($s){return $s;}
    function get_results($sql,$format){
        $this->reads++;$this->sql[]=$sql;
        if($this->fail){$this->last_error='fixture error';return null;}
        if(strpos($sql,'COUNT(DISTINCT province_code)')!==false)return array(array('n'=>$this->published,'p'=>1));
        if(strpos($sql,'COUNT(b.id)')!==false)return array(array('code'=>'retail','name'=>'Retail','icon'=>'shop','color'=>'#123','count'=>$this->published));
        if(strpos($sql,'SELECT code,name FROM')!==false)return array(array('code'=>'79','name'=>'HCM'));
        if(strpos($sql,'short_name AS shortName')!==false)return array(array('code'=>'79','name'=>'HCM','shortName'=>'HCM','unitType'=>'city'));
        if(strpos($sql,'SELECT COUNT(*) AS total,SUM')!==false)return array(array('total'=>$this->published,'withGeo'=>$this->published,'s'=>10.82,'n'=>10.82,'w'=>106.71,'e'=>106.71));
        if(strpos($sql,'SELECT COUNT(*) AS total')!==false)return array(array('total'=>$this->published));
        $rows=array();
        for($n=1;$n<=$this->published;$n++){
            $r=array('id'=>'hkd-'.$n,'name'=>'Fixture '.$n,'ind'=>'retail','lat'=>'10.82','lng'=>'106.71');
            if(strpos($sql,'w.name AS ward')!==false)$r+=array('ward'=>'Ward','wardCode'=>'12345');
            if(strpos($sql,'b.tax_code AS taxCode')!==false)$r+=array('taxCode'=>'0000000000','phone'=>'fixture','email'=>'fixture','addr'=>'test','web'=>'','desc'=>'test');
            $rows[]=$r;
        }
        return $rows;
    }
}
$wpdb=new FixtureDB();
// Load precisely the implementation class, without executing WordPress bootstrap/includes.
$file=file_get_contents($argv[1]);
$start=strpos($file,'final class ESC_HKD_API {');
$end=strpos($file,'ESC_HKD_API::init();');
expect($start!==false&&$end>$start,'source class boundary');
eval(substr($file,$start,$end-$start));
function call($method,$params=array(),$verb='GET'){return ESC_HKD_API::cached_public(new Request($params,$verb),$method);}
function status($r,$expected){expect($r->headers['X-ESC-HKD-Cache']===$expected,'cache '.$expected);}
$a=call('meta');status($a,'MISS');expect($wpdb->reads===3,'meta cold queries');
$b=call('meta');status($b,'HIT');expect($wpdb->reads===3,'meta warm zero queries');expect($a->get_data()===$b->get_data(),'meta parity');
$points=call('points');status($points,'MISS');expect(count($points->get_data()['points'])===2,'both exact-coordinate businesses retained');
expect($points->get_data()['points'][0]['lat']===10.82,'numeric exact lat');
status(call('points'),'HIT');
$compact=call('businesses',array('view'=>'map','limit'=>30,'sort'=>'name'));
status($compact,'MISS');expect(!isset($compact->get_data()['items'][0]['taxCode']),'compact map fields only');
$full=call('businesses',array('limit'=>30,'sort'=>'name'));
status($full,'MISS');expect(isset($full->get_data()['items'][0]['taxCode']),'legacy full directory unchanged');
status(call('businesses',array('sort'=>'name','view'=>'map','limit'=>30)),'HIT');
expect(is_wp_error(call('points',array('bbox'=>'invalid'))),'bad request still rejected');
$wpdb->fail=true;
expect(is_wp_error(call('extent',array('q'=>'new query'))),'SQL failure not returned as success');
$wpdb->fail=false;
status(call('extent',array('q'=>'new query')),'MISS');
status(call('extent',array('q'=>'new query')),'HIT');
$before=$wpdb->reads;call('meta',array(),'HEAD');expect($wpdb->reads===$before+3,'HEAD bypass');
$wpdb->published=1;ESC_HKD_API::invalidate_public_cache();
$m=call('meta');status($m,'MISS');expect($m->get_data()['stats']['businesses']===1,'revision clears old count');
$p=call('points');status($p,'MISS');expect(count($p->get_data()['points'])===1,'revision clears old published point');
$status=call('provinces');status($status,'MISS');
expect($transients['esc_hkd_public_v1_provinces_0']['ttl']===86400,'taxonomy TTL');
for($i=0;$i<150;$i++)call('points',array('q'=>'fixture-'.$i));
$keys=array_filter(array_keys($transients),function($k){return strpos($k,'esc_hkd_public_v1_points_')===0;});
expect(count($keys)<=24,'arbitrary searches bounded to 24 slots');
echo "HKD map cache fixtures PASS: cold/warm parity, 0 SQL on warm meta, exact coordinate records, compact list, revision invalidation, bounded storage, error bypass\n";
