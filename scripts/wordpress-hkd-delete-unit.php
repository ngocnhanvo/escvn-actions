<?php
// Isolated in-memory fixtures; no WordPress connection or real data deletion.
define('ABSPATH', __DIR__);
define('ARRAY_A', 'ARRAY_A');
function esc_html($value) { return (string) $value; }
function wp_die($message, $title = '', $args = array()) { throw new RuntimeException($message); }
function expect($cond,$label) { if (!$cond) { fwrite(STDERR,"FAIL $label\n"); exit(1); } }
class ESC_HKD_API {
    public static $invalidations=0;
    public static function invalidate_public_cache() {
        global $wpdb;
        expect(end($wpdb->log)==='COMMIT','invalidate only after commit');
        self::$invalidations++;
    }
}
class Hkd_Fixture_DB {
    public $prefix='wp_';
    public $last_error='';
    public $businesses=array(
        'hkd-first'=>array('id'=>'hkd-first','is_demo'=>0),
        'hkd-other'=>array('id'=>'hkd-other','is_demo'=>0),
        'hkd-demo'=>array('id'=>'hkd-demo','is_demo'=>1),
        'hkd-pending'=>array('id'=>'hkd-pending','is_demo'=>0),
    );
    public $registrations=array(
        array('id'=>'reg-historical','update_id'=>'hkd-first','status'=>'approved'),
        array('id'=>'reg-pending','update_id'=>'hkd-pending','status'=>'pending'),
    );
    public $log=array();
    public $snapshot=null;
    public $simulate_error=false;
    public $simulate_commit_error=false;
    private $args=array();
    public function query($sql) {
        $this->log[]=$sql;
        if ($sql==='START TRANSACTION') { $this->snapshot=$this->businesses; return 1; }
        if ($sql==='COMMIT') {
            if ($this->simulate_commit_error) { $this->last_error='fixture commit failed'; return false; }
            $this->snapshot=null; return 1;
        }
        if ($sql==='ROLLBACK') { $this->businesses=$this->snapshot; $this->snapshot=null; return 1; }
        throw new RuntimeException('Unexpected query');
    }
    public function prepare($sql,$params) { $this->args=$params; return $sql; }
    public function get_row($sql,$format) {
        if (strpos($sql,'hkd_registrations')!==false) {
            foreach ($this->registrations as $reg) {
                if ($reg['update_id']===$this->args[0] && $reg['status']===$this->args[1]) { return $reg; }
            }
            return null;
        }
        if (strpos($sql,'hkd_businesses')!==false) { return $this->businesses[$this->args[0]]??null; }
        throw new RuntimeException('Unexpected select');
    }
    public function delete($table,$where,$format) {
        expect($table==='wp_hkd_businesses','delete only business table');
        expect(count($where)===2 && $where['is_demo']===0 && isset($where['id']),'exact business ID and non-demo predicate');
        $id=$where['id']; $this->log[]='DELETE '.$id;
        if ($this->simulate_error) { $this->last_error='fixture delete failed'; return false; }
        if (!isset($this->businesses[$id])||$this->businesses[$id]['is_demo']!==0) { return 0; }
        unset($this->businesses[$id]); return 1;
    }
}
require $argv[1];
$wpdb=new Hkd_Fixture_DB();
$history=$wpdb->registrations;
expect(ESC_HKD_Admin_Transactions::delete_business('hkd-first')===true,'delete returns success');
expect(!isset($wpdb->businesses['hkd-first']),'target removed');
expect(isset($wpdb->businesses['hkd-other']) && isset($wpdb->businesses['hkd-demo']),'unrelated businesses preserved');
expect($wpdb->registrations===$history,'registration history unchanged');
expect(in_array('COMMIT',$wpdb->log,true),'transaction committed');
foreach(array('hkd-pending','hkd-demo','hkd-nonexistent') as $id){
    $before=$wpdb->businesses;
    try { ESC_HKD_Admin_Transactions::delete_business($id); expect(false,'expected block '.$id); }
    catch (RuntimeException $e) {}
    expect($wpdb->businesses===$before,'no change for '.$id);
    expect(end($wpdb->log)==='ROLLBACK','rollback '.$id);
}
$before=$wpdb->businesses;
$wpdb->simulate_error=true;
try{ESC_HKD_Admin_Transactions::delete_business('hkd-other');expect(false,'must reject SQL error');}catch(RuntimeException $e){}
expect($wpdb->businesses===$before,'delete error rollback');
$wpdb->simulate_error=false; $wpdb->simulate_commit_error=true;
try{ESC_HKD_Admin_Transactions::delete_business('hkd-other');expect(false,'must reject commit error');}catch(RuntimeException $e){}
expect($wpdb->businesses===$before,'commit error rollback');
expect($wpdb->registrations===$history,'registrations unchanged after all fixtures');
expect(ESC_HKD_API::$invalidations===1,'exactly one invalidation for successful delete; none after rollback');
echo "HKD delete transaction fixtures PASS: target only, pending/demo/missing denied, errors rolled back, historical registrations preserved\n";

// Keep the existing Step 5 pre-deploy QA entrypoint; run new fixtures in a separate PHP process.
passthru(escapeshellarg(PHP_BINARY).' '.escapeshellarg(__DIR__.'/wordpress-hkd-import-unit.php').' '.escapeshellarg($argv[1]),$status);
if ($status!==0) exit($status);
