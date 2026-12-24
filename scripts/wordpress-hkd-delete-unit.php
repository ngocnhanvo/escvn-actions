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


// Registration deletion fixtures: no live records, no public cache invalidations.
function delete_option($key) { global $options; if (!array_key_exists($key,$options)) return false; unset($options[$key]); return true; }
function get_option($key,$default=false) { global $options; return $options[$key]??$default; }
class ESC_HKD_Security {
    public static function undo_record($id) {
        delete_option('esc_hkd_security_reg_'.$id);
        delete_option('esc_hkd_security_flag_'.$id);
    }
}
class Hkd_Reg_Fixture_DB {
    public $prefix='wp_',$last_error='',$log=array(),$args=array(),$snapshot=null,$fail_delete=false,$fail_commit=false;
    public $registrations=array(
        'reg-pending'=>array('id'=>'reg-pending','status'=>'pending'),
        'reg-approved'=>array('id'=>'reg-approved','status'=>'approved'),
        'reg-rejected'=>array('id'=>'reg-rejected','status'=>'rejected'),
        'reg-other'=>array('id'=>'reg-other','status'=>'pending')
    );
    public $businesses=array('hkd-published'=>array('status'=>'published'));
    public function query($sql) {
        $this->log[]=$sql;
        if ($sql==='START TRANSACTION') {$this->snapshot=$this->registrations;return 1;}
        if ($sql==='COMMIT') {if($this->fail_commit){$this->last_error='commit failure';return false;} $this->snapshot=null;return 1;}
        if ($sql==='ROLLBACK') {$this->registrations=$this->snapshot;$this->snapshot=null;return 1;}
        throw new RuntimeException('unexpected query');
    }
    public function prepare($sql,$args){$this->args=$args;return $sql;}
    public function get_row($sql,$format){
        expect(strpos($sql,'hkd_registrations')!==false&&strpos($sql,'FOR UPDATE')!==false,'exact row lock');
        return $this->registrations[$this->args[0]]??null;
    }
    public function delete($table,$where,$format){
        expect($table==='wp_hkd_registrations'&&count($where)===2&&isset($where['id'],$where['status']),'only exact registration and status');
        $id=$where['id'];
        if($this->fail_delete===true||$this->fail_delete===$id){$this->last_error='delete failure';return false;}
        if(($this->registrations[$id]['status']??'')!==$where['status'])return 0;
        unset($this->registrations[$id]);return 1;
    }
}
$wpdb=new Hkd_Reg_Fixture_DB();
$options=array();
foreach($wpdb->registrations as $id=>$row)foreach(array('reg','flag','review') as $key)$options['esc_hkd_security_'.$key.'_'.$id]=1;
$businesses=$wpdb->businesses;
$invalidations=ESC_HKD_API::$invalidations;
foreach(array('pending','approved','rejected') as $state){
    $id='reg-'.$state;
    expect(ESC_HKD_Admin_Transactions::delete_registration($id,$state)===true,'delete registration '.$state);
    expect(!isset($wpdb->registrations[$id]),'registration removed');
    foreach(array('reg','flag','review') as $key)expect(!isset($options['esc_hkd_security_'.$key.'_'.$id]),'metadata cleaned');
    expect($wpdb->businesses===$businesses,'businesses unchanged');
}
$before=$wpdb->registrations;$meta=$options;
foreach(array(array('reg-other','approved'),array('reg-missing','pending')) as $case){
    try{ESC_HKD_Admin_Transactions::delete_registration($case[0],$case[1]);expect(false,'expected stale/missing denial');}catch(RuntimeException $e){}
    expect($wpdb->registrations===$before&&$options===$meta&&end($wpdb->log)==='ROLLBACK','stale/missing no changes');
}
foreach(array('fail_delete','fail_commit') as $flag){
    $wpdb->$flag=true;
    try{ESC_HKD_Admin_Transactions::delete_registration('reg-other','pending');expect(false,'expected DB failure');}catch(RuntimeException $e){}
    $wpdb->$flag=false;
    expect($wpdb->registrations===$before&&$options===$meta&&end($wpdb->log)==='ROLLBACK','delete or commit failure rollback');
}
expect($wpdb->businesses===$businesses&&ESC_HKD_API::$invalidations===$invalidations,'no public effect');
echo "HKD registration delete fixtures PASS: all statuses, stale/missing guards, rollback, exact metadata and no business writes\n";

// Isolated batch fixtures: failure after one delete rolls the whole batch back, and no unrelated options change.
$wpdb=new Hkd_Reg_Fixture_DB();
$options=array();
foreach($wpdb->registrations as $id=>$row)foreach(array('reg','flag','review') as $key)$options['esc_hkd_security_'.$key.'_'.$id]=1;
$before=$wpdb->registrations;$meta=$options;$businesses=$wpdb->businesses;
$batch=array(array('id'=>'reg-pending','status'=>'pending'),array('id'=>'reg-approved','status'=>'approved'));
foreach(array(
    array(array('id'=>'reg-approved','status'=>'approved'),array('id'=>'reg-pending','status'=>'rejected')),
    array(array('id'=>'reg-approved','status'=>'approved'),array('id'=>'reg-missing','status'=>'pending')),
    array(array('id'=>'reg-approved','status'=>'approved'),array('id'=>'reg-approved','status'=>'approved'))
) as $bad){
    $denied=false; try { ESC_HKD_Admin_Transactions::bulk_delete_registrations($bad); } catch(RuntimeException $e) { $denied=true; }
    expect($denied&&$wpdb->registrations===$before&&$options===$meta,'batch stale/missing/duplicate ID rejected with no mutation');
}
$wpdb->fail_delete='reg-pending'; // alphabetically second target, after reg-approved was removed
$denied=false;try{ESC_HKD_Admin_Transactions::bulk_delete_registrations($batch);}catch(RuntimeException $e){$denied=true;}
expect($denied&&end($wpdb->log)==='ROLLBACK'&&$wpdb->registrations===$before&&$options===$meta,'second delete failure atomically rolls back first');
$wpdb->fail_delete=false;
$wpdb->fail_commit=true;
$denied=false;try{ESC_HKD_Admin_Transactions::bulk_delete_registrations($batch);}catch(RuntimeException $e){$denied=true;}
expect($denied&&$wpdb->registrations===$before&&$options===$meta,'batch commit failure rolls back every target');
$wpdb->fail_commit=false;
expect(ESC_HKD_Admin_Transactions::bulk_delete_registrations($batch)===2,'batch returns exact deletion count');
foreach($batch as $target){$id=$target['id'];unset($before[$id]);foreach(array('reg','flag','review') as $key)unset($meta['esc_hkd_security_'.$key.'_'.$id]);}
expect($wpdb->registrations===$before&&$options===$meta&&$wpdb->businesses===$businesses&&ESC_HKD_API::$invalidations===$invalidations,'only selected mixed statuses and metadata removed; no public effect');
echo "HKD_BULK_REGISTRATION_DELETE_PASS fixture-only atomic batch, exact mixed statuses, stale/missing/duplicate denial, rollback and no public changes\n";

// Keep the existing Step 5 pre-deploy QA entrypoint; run new fixtures in a separate PHP process.
passthru(escapeshellarg(PHP_BINARY).' '.escapeshellarg(__DIR__.'/wordpress-hkd-import-unit.php').' '.escapeshellarg($argv[1]),$status);
if ($status!==0) exit($status);
