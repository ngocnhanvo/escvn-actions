<?php
define('ABSPATH',__DIR__);define('HOUR_IN_SECONDS',3600);define('DAY_IN_SECONDS',86400);define('MINUTE_IN_SECONDS',60);define('ARRAY_A','ARRAY_A');
$GLOBALS['opts']=array();$GLOBALS['tr']=array();$GLOBALS['mails']=array();$GLOBALS['remote']=array();$GLOBALS['remote_calls']=0;
function add_action(...$x){}
function get_option($k,$d=false){return $GLOBALS['opts'][$k]??$d;}
function add_option($k,$v,...$x){if(isset($GLOBALS['opts'][$k]))return false;$GLOBALS['opts'][$k]=$v;return true;}
function delete_option($k){unset($GLOBALS['opts'][$k]);return true;}
function get_transient($k){return isset($GLOBALS['tr'][$k])?$GLOBALS['tr'][$k][0]:false;}
function set_transient($k,$v,$ttl){$GLOBALS['tr'][$k]=array($v,$ttl);return true;}
function delete_transient($k){if(!isset($GLOBALS['tr'][$k]))return false;unset($GLOBALS['tr'][$k]);return true;}
function wp_salt($x){return 'fixture-secret-only';}
function is_email($e){return filter_var($e,FILTER_VALIDATE_EMAIL)?$e:false;}
function wp_mail($to,$subject,$text){$GLOBALS['mails'][]=array($to,$text);return true;}
function wp_remote_post($url,$args){$GLOBALS['remote_calls']++;return $GLOBALS['remote'];}
function is_wp_error($x){return false;}
function wp_remote_retrieve_response_code($x){return $x['code']??0;}
function wp_remote_retrieve_body($x){return json_encode($x['json']??array());}
class WP_REST_Response {public $status,$data,$headers=array();function __construct($d,$s){$this->data=$d;$this->status=$s;}function header($k,$v){$this->headers[$k]=$v;}}
class FakeRequest {private $b;function __construct($b){$this->b=$b;}function get_json_params(){return $this->b;}function get_body(){return json_encode($this->b);}}
class FakeDB {public $prefix='wp_',$options='wp_options',$last_error='',$match=array(),$lock=true;function prepare($sql,...$args){return $sql;}function get_var($q){return $this->lock?1:0;}function get_row($q,$type){return $this->match;}}
$wpdb=new FakeDB();
require $argv[1];
function check($expr,$message){if(!$expr)throw new RuntimeException($message);}
function send($email,$token=''){return ESC_HKD_Security::send_otp(new FakeRequest(array('email'=>$email,'turnstileToken'=>$token)));}
function code(){preg_match('/Mã xác thực của bạn: ([0-9]{6})/',$GLOBALS['mails'][count($GLOBALS['mails'])-1][1],$m);return $m[1]??'';}
function remote($hostname,$action,$success=true){$GLOBALS['remote']=array('code'=>200,'json'=>array('success'=>$success,'hostname'=>$hostname,'action'=>$action));}
$_SERVER['REMOTE_ADDR']='198.51.100.23';$_SERVER['HTTP_ORIGIN']='https://esc.vn';
$config=ESC_HKD_Security::public_config();
check($config->data['turnstile']===false&&$config->data['emailOtp']===false&&!isset($config->data['secret']),'unsafe default configuration');
check(send('qa@example.test')->status===400&&count($GLOBALS['mails'])===0,'disabled OTP sends mail');
$GLOBALS['opts'][ESC_HKD_Security::OPTION]=array('turnstile'=>true,'sitekey'=>'fixture_site_public','secret'=>'fixture_secret_private','otp'=>true,'otp_ip'=>30,'otp_email'=>3);
$config=ESC_HKD_Security::public_config();
check($config->data['siteKey']==='fixture_site_public'&&strpos(json_encode($config->data),'fixture_secret_private')===false,'secret exposure');
check(ESC_HKD_Security::verify_turnstile('')->status===400,'missing CAPTCHA accepted');
remote('wrong.example','hkd_registration');check(ESC_HKD_Security::verify_turnstile('token-wrong-host')->status===400,'wrong hostname accepted');
remote('esc.vn','other_action');check(ESC_HKD_Security::verify_turnstile('token-wrong-action')->status===400,'wrong action accepted');
remote('esc.vn','hkd_registration',false);check(ESC_HKD_Security::verify_turnstile('token-failed')->status===400,'failed CAPTCHA accepted');
remote('esc.vn','hkd_registration');check(ESC_HKD_Security::verify_turnstile('token-ok')===null,'valid CAPTCHA rejected');
$before=$GLOBALS['remote_calls'];check(ESC_HKD_Security::verify_turnstile('token-ok')->status===400&&$GLOBALS['remote_calls']===$before,'CAPTCHA replay not blocked locally');
$_SERVER['HTTP_ORIGIN']='https://bad.invalid';check(send('qa@example.test','token-other-origin')->status===403,'untrusted origin allowed');$_SERVER['HTTP_ORIGIN']='https://esc.vn';
$r=send('qa@example.test','token-otp-1');check($r->status===200&&preg_match('/^[0-9a-f]{48}$/',$r->data['challengeId'])&&strlen(code())===6,'OTP send fixture failed');
$id=$r->data['challengeId'];$code=code();check(strpos(json_encode($r->data),'"'.$code.'"')===false,'OTP leaked in API');
check(send('qa@example.test','token-otp-cooldown')->status===429&&count($GLOBALS['mails'])===1,'resend cooldown failed');
check(ESC_HKD_Security::verify_otp('other@example.test',$id,$code)->status===400,'OTP not bound to email');
check(ESC_HKD_Security::verify_otp('qa@example.test',$id,$code)===null,'valid OTP rejected');
check(ESC_HKD_Security::verify_otp('qa@example.test',$id,$code)->status===400,'OTP replay accepted');
$r=send('brute@example.test','token-brute');$id=$r->data['challengeId'];$code=code();$wrong=$code==='111111'?'222222':'111111';
for($j=0;$j<5;$j++)check(ESC_HKD_Security::verify_otp('brute@example.test',$id,$wrong)->status===400,'bad code accepted');
check(ESC_HKD_Security::verify_otp('brute@example.test',$id,$code)->status===400,'attempt exhaustion bypass');
$r=send('expire@example.test','token-expire');$id=$r->data['challengeId'];$code=code();
foreach($GLOBALS['tr'] as $k=>&$pair)if(strpos($k,'hkd_sec_otp_')===0&&is_array($pair[0]))$pair[0]['expires']=time()-1;unset($pair);
check(ESC_HKD_Security::verify_otp('expire@example.test',$id,$code)->status===400,'expired OTP accepted');
$wpdb->lock=false;check(ESC_HKD_Security::verify_turnstile('token-db-unavailable')->status===503,'lock error fails open');$wpdb->lock=true;
$GLOBALS['opts'][ESC_HKD_Security::OPTION]['submissions']=2;
check(ESC_HKD_Security::check_submission()===null&&ESC_HKD_Security::check_submission()===null&&ESC_HKD_Security::check_submission()->status===429,'submission cap not enforced');
$fingerprint=str_repeat('a',64);check(ESC_HKD_Security::reserve_submission($fingerprint)===true&&ESC_HKD_Security::reserve_submission($fingerprint)===false,'duplicate reservation failed');ESC_HKD_Security::release_submission($fingerprint);
check(ESC_HKD_Security::reserve_submission($fingerprint)===true,'failed insert cleanup did not release reservation');
$wpdb->match=array('f_tax'=>1,'f_email'=>0,'f_phone'=>1,'f_address'=>0);
$d=array('name'=>'Fixture','addr'=>'Fixture','phone'=>'0900000000','email'=>'fixture@example.test','tax_code'=>'0000000000','province_code'=>'79','ward_code'=>'26809','lat'=>45,'lng'=>12,'update_id'=>'hkd-example');
$flags=ESC_HKD_Security::risk($d,'reg-fixture');foreach(array('tax','phone','coord','update') as $f)check(in_array($f,$flags,true),'missing risk flag '.$f);
check(ESC_HKD_Security::record('reg-fixture',$d),'metadata not written');
check(ESC_HKD_Security::meta('reg-fixture')['email']===true&&get_option('esc_hkd_security_flag_reg-fixture')===1,'verification metadata/flag missing');
ESC_HKD_Security::undo_record('reg-fixture');check(!get_option('esc_hkd_security_flag_reg-fixture')&&!ESC_HKD_Security::meta('reg-fixture'),'metadata cleanup failed');
echo "HKD SECURITY UNIT PASS: config privacy, CAPTCHA origin/action/replay, OTP expiry/email binding/attempts/replay/cooldown, atomic limits, risk flags and cleanup\n";
