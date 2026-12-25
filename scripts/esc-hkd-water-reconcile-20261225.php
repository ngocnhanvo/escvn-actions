<?php
/**
 * Plugin Name: ESC HKD Water-Only Coordinate Reconciliation (One Time)
 * Description: Temporary exact-scope admin transaction for verified Goong water points.
 */
if (!defined('ABSPATH')) { exit; }
final class ESC_HKD_Water_Reconcile_20261225 {
    const BACKUP='esc_hkd_water_backup_20261225_v1';
    const SLUG='esc-hkd-water-reconcile-20261225';
    const EXCLUDE='26824';
    const TOTAL=486;
    private static function fail($m){ throw new RuntimeException($m); }
    private static function table(){
        global $wpdb;
        foreach(array($wpdb->prefix,$wpdb->options) as $v) if(!preg_match('/^[A-Za-z0-9_]{1,64}$/D',$v))self::fail('Invalid table name.');
        if(wp_parse_url(site_url(),PHP_URL_HOST)!=='admin.esc.vn')self::fail('Wrong site.');
        if(!class_exists('ESC_HKD_API')||!is_callable(array('ESC_HKD_API','invalidate_public_cache')))self::fail('HKD cache API unavailable.');
        return $wpdb->prefix.'hkd_businesses';
    }
    private static function rows($t,$lock=false){
        global $wpdb;
        $r=$wpdb->get_results("SELECT * FROM `$t` ORDER BY id".($lock?' FOR UPDATE':''),ARRAY_A);
        if($wpdb->last_error!==''||!is_array($r))self::fail('Cannot read business table.');
        return $r;
    }
    private static function pub($r){return $r['status']==='published'&&(string)$r['is_demo']==='0';}
    private static function dist($a,$b,$c,$d){return hypot(((float)$a-(float)$c)*111132,((float)$b-(float)$d)*111320*cos(deg2rad((float)$a)));}
    private static function backup_exists(){
        global $wpdb;
        $v=$wpdb->get_var($wpdb->prepare("SELECT option_id FROM `{$wpdb->options}` WHERE option_name=%s",self::BACKUP));
        if($wpdb->last_error!=='')self::fail('Cannot check backup.');
        return $v!==null;
    }
    private static function decode($raw){
        if(!is_string($raw)||strlen($raw)>300000)self::fail('Invalid plan input.');
        $p=json_decode($raw,true);
        if(!is_array($p)||count($p)<1||count($p)>self::TOTAL)self::fail('Invalid plan count.');
        $keys=array('id','ward','province','old_lat','old_lng','new_lat','new_lng','spacing');
        $result=array();$seen=array();
        foreach($p as $c){
            if(!is_array($c)||array_keys($c)!==$keys)self::fail('Invalid plan structure.');
            if(!is_string($c['id'])||strlen($c['id'])<1||strlen($c['id'])>40||!is_string($c['ward'])||!preg_match('/^\d{5}$/D',$c['ward'])||$c['ward']===self::EXCLUDE||!is_string($c['province'])||!preg_match('/^\d{2}$/D',$c['province']))self::fail('Invalid record scope.');
            if(isset($seen['id:'.$c['id']]))self::fail('Duplicate plan ID.');
            $seen['id:'.$c['id']]=true;
            foreach(array('old_lat','new_lat','old_lng','new_lng') as $k)if(!is_string($c[$k])||!preg_match('/^\d{2,3}\.\d{6}$/D',$c[$k]))self::fail('Invalid coordinate format.');
            if(!in_array($c['spacing'],array(14.8,7.8),true))self::fail('Invalid spacing policy.');
            foreach(array('old','new') as $phase){
                if((float)$c[$phase.'_lat']<8||(float)$c[$phase.'_lat']>24||(float)$c[$phase.'_lng']<102||(float)$c[$phase.'_lng']>111)self::fail('Coordinate outside Vietnam envelope.');
            }
            $dist=self::dist($c['old_lat'],$c['old_lng'],$c['new_lat'],$c['new_lng']);
            if($dist<0.5||$dist>150.3)self::fail('Coordinate shift exceeds approved scope.');
            $result[]=$c;
        }
        return $result;
    }
    private static function preflight($rows,$plan){
        $indices=array();$public=0;
        foreach($rows as $i=>$r){$indices['id:'.$r['id']]=$i;if(self::pub($r))$public++;}
        if($public!==self::TOTAL)self::fail('Public count changed; no writes.');
        $expected=$rows;
        foreach($plan as $c){
            $k='id:'.$c['id'];
            if(!isset($indices[$k]))self::fail('Business ID missing.');
            $i=$indices[$k];$r=$rows[$i];
            if(!self::pub($r)||$r['ward_code']===self::EXCLUDE||$r['ward_code']!==$c['ward']||$r['province_code']!==$c['province']||$r['lat']!==$c['old_lat']||$r['lng']!==$c['old_lng'])self::fail('Record state changed or outside approved scope.');
            $expected[$i]['lat']=$c['new_lat'];$expected[$i]['lng']=$c['new_lng'];
        }
        // Exact target uniqueness against the entire DB; enforce >=7.6m spacing
        // for every newly placed point, including hidden rows.
        foreach($plan as $c){
            foreach($expected as $r){
                if($r['id']===$c['id']||$r['lat']===null||$r['lng']===null)continue;
                if(abs((float)$r['lat']-(float)$c['new_lat'])>.00015||abs((float)$r['lng']-(float)$c['new_lng'])>.00015)continue;
                if(self::dist($r['lat'],$r['lng'],$c['new_lat'],$c['new_lng'])<7.6)self::fail('New coordinate too close to an existing record; no writes.');
            }
        }
        return array('expected'=>$expected,'fingerprint'=>hash('sha256',serialize(array($rows,$plan))));
    }
    private static function engine($t){
        global $wpdb;$r=$wpdb->get_row($wpdb->prepare('SHOW TABLE STATUS WHERE Name=%s',$t),ARRAY_A);
        if($wpdb->last_error!==''||!$r||strtoupper((string)$r['Engine'])!=='INNODB')self::fail('Transactional storage unavailable.');
    }
    private static function apply($t,$plan,$fingerprint){
        global $wpdb;
        self::engine($t);self::engine($wpdb->options);
        $lock='esc_hkd_water_'.substr(hash('sha256',$t),0,24);
        if((string)$wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s,5)',$lock))!=='1')self::fail('Maintenance lock unavailable.');
        $txn=false;$count=0;
        try{
            if($wpdb->query('START TRANSACTION')===false)self::fail('Cannot start transaction.');
            $txn=true;
            if(self::backup_exists())self::fail('Backup already exists; repeat execution disabled.');
            $pre=self::preflight(self::rows($t,true),$plan);
            if(!is_string($fingerprint)||!hash_equals($pre['fingerprint'],$fingerprint))self::fail('Preview no longer matches the locked row set; no writes.');
            $backup=array('version'=>1,'created_utc'=>gmdate('c'),'source'=>'Goong water polygon verification and 2025 reference ward boundaries; approximate location','fingerprint'=>$pre['fingerprint'],'changes'=>$plan);
            $val=maybe_serialize($backup);
            if($wpdb->insert($wpdb->options,array('option_name'=>self::BACKUP,'option_value'=>$val,'autoload'=>'no'),array('%s','%s','%s'))!==1)self::fail('Backup write failed.');
            $saved=$wpdb->get_var($wpdb->prepare("SELECT option_value FROM `{$wpdb->options}` WHERE option_name=%s",self::BACKUP));
            if($wpdb->last_error!==''||!is_string($saved)||!hash_equals(hash('sha256',$val),hash('sha256',$saved)))self::fail('Backup readback failed.');
            foreach($plan as $c){
                $sql=$wpdb->prepare("UPDATE `$t` SET lat=%s,lng=%s WHERE id=%s AND province_code=%s AND ward_code=%s AND ward_code<>'26824' AND status='published' AND is_demo=0 AND lat=%s AND lng=%s",
                    $c['new_lat'],$c['new_lng'],$c['id'],$c['province'],$c['ward'],$c['old_lat'],$c['old_lng']);
                if($wpdb->query($sql)!==1)self::fail('Conditional coordinate update failed; transaction rolled back.');
                $count++;
            }
            if($count!==count($plan)||self::rows($t,true)!==$pre['expected'])self::fail('Full row-set verification failed; transaction rolled back.');
            if($wpdb->query('COMMIT')===false)self::fail('Commit failed.');
            $txn=false;
        }finally{
            if($txn)$wpdb->query('ROLLBACK');
            $wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)',$lock));
        }
        ESC_HKD_API::invalidate_public_cache();
        if(!self::backup_exists())self::fail('Committed but backup readback failed.');
        return $count;
    }
    public static function menu(){add_management_page('HKD water-only reconciliation','HKD water-only reconciliation','manage_options',self::SLUG,array(__CLASS__,'render'));}
    public static function render(){
        if(!current_user_can('manage_options'))wp_die('Forbidden','',array('response'=>403));
        echo '<div class="wrap"><h1>HKD water-only coordinate reconciliation</h1>';
        global $wpdb;
        $old=$wpdb->suppress_errors(true);
        try{
            $t=self::table();
            if(self::backup_exists())self::fail('Operation backup exists; repeat application disabled.');
            if($_SERVER['REQUEST_METHOD']!=='POST'){
                echo '<form method="post">';wp_nonce_field(self::SLUG);
                echo '<label for="hkd-water-plan">Validated plan</label><textarea id="hkd-water-plan" name="plan" rows="8" style="width:100%"></textarea><button class="button button-primary" name="verify_plan" value="1">Verify water-only plan</button></form>';
            }else{
                check_admin_referer(self::SLUG);
                if(!isset($_POST['plan'])||!is_string($_POST['plan']))self::fail('Missing plan.');
                $plan=self::decode(wp_unslash($_POST['plan']));
                if(isset($_POST['verify_plan'])){
                    $pre=self::preflight(self::rows($t),$plan);
                    echo '<p id="hkd-water-ready" data-changes="'.count($plan).'">Verified exact coordinate-only plan; Thu Duc excluded.</p><form method="post">';
                    wp_nonce_field(self::SLUG);
                    echo '<textarea name="plan" hidden>'.esc_textarea(wp_json_encode($plan)).'</textarea><input type="hidden" name="fingerprint" value="'.esc_attr($pre['fingerprint']).'"><button class="button button-primary" name="apply_plan" value="1">Apply verified water-only plan</button></form>';
                }elseif(isset($_POST['apply_plan'],$_POST['fingerprint'])&&is_string($_POST['fingerprint'])){
                    $changed=self::apply($t,$plan,sanitize_text_field(wp_unslash($_POST['fingerprint'])));
                    echo '<p id="hkd-water-success" data-changed="'.(int)$changed.'">Committed; backup verified; non-target records preserved.</p>';
                }else self::fail('Invalid operation.');
            }
        }catch(Throwable $e){echo '<p id="hkd-water-error" class="notice notice-error">'.esc_html($e instanceof RuntimeException?$e->getMessage():'Unexpected maintenance error. Check operation status before any retry.').'</p>';}
        finally{$wpdb->suppress_errors($old);}
        echo '</div>';
    }
}
add_action('admin_menu',array('ESC_HKD_Water_Reconcile_20261225','menu'));
