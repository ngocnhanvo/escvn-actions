<?php
// Offline fixtures only; never touch production WordPress data.
define('ABSPATH',__DIR__);
define('ARRAY_A','ARRAY_A');
function remove_accents($s){return strtr($s,array('Đ'=>'D','đ'=>'d','ế'=>'e','ệ'=>'e','ă'=>'a','ả'=>'a','ộ'=>'o','ô'=>'o','à'=>'a','ú'=>'u','í'=>'i','ư'=>'u','ờ'=>'o','ề'=>'e','ã'=>'a','ơ'=>'o','á'=>'a','ậ'=>'a','ọ'=>'o','ố'=>'o','ê'=>'e','ấ'=>'a','ơ'=>'o','ị'=>'i','ĩ'=>'i','ứ'=>'u','ở'=>'o'));}
function sanitize_text_field($s){return trim(strip_tags($s));}
function sanitize_textarea_field($s){return trim(strip_tags($s));}
function wp_salt($scheme){return 'fixture-only';}
function is_email($s){return filter_var($s,FILTER_VALIDATE_EMAIL);}
function esc_url_raw($s,$protocols){return preg_match('#^https?://#',$s)?$s:'';}
function esc_html($s){return $s;}
function wp_die($s,$title='',$args=array()){throw new RuntimeException($s);}
function get_current_user_id(){return 1;}
function update_option($name,$value,$autoload=false){$GLOBALS['audit'][$name]=$value;return true;}
function expect($check,$label){if(!$check){fwrite(STDERR,"FAIL: $label\n");exit(1);}}
function rejects($fn,$label){try{$fn();}catch(RuntimeException $e){return;}expect(false,$label);}
require $argv[1];
$headers=array_keys(ESC_HKD_Admin_Import::HEADERS);
$values=array('Fixture shop','Test contact','0901234567','fixture@example.test','0123456789','example.test','Test address','1','2','retail','','10.77','106.7');
$csv=tempnam(sys_get_temp_dir(),'hkd-csv-');
try{
  $f=fopen($csv,'wb');
  fwrite($f,"\xEF\xBB\xBF");fputcsv($f,$headers,',','"','');fputcsv($f,$values,',','"','');fclose($f);
  $csvData=ESC_HKD_Admin_Import::map_rows(ESC_HKD_Admin_Import::read_csv($csv));
  expect(count($csvData)===1&&$csvData[0]['line']===2,'CSV BOM and header map');
  expect($csvData[0]['data']['phone']==='0901234567','leading zero preserved');
  expect($csvData[0]['data']['tax_code']==='0123456789','tax leading zero preserved');
  $p=array(array('code'=>'01','name'=>'Province'));
  $w=array(array('code'=>'00002','name'=>'Ward','province_code'=>'01'));
  $i=array(array('code'=>'retail','name'=>'Retail'));
  $d=$csvData[0]['data'];
  $v=ESC_HKD_Admin_Import::normalize_row($d,$p,$w,$i);
  expect($v['status']==='pending'&&$v['update_id']===null,'import never publishes or updates existing');
  expect($v['province_code']==='01'&&$v['ward_code']==='00002','numeric taxonomy codes resolved');
  expect($v['web']==='https://example.test'&&$v['lat']===10.77,'website and coordinates');
  expect($v['id']===ESC_HKD_Admin_Import::normalize_row($d,$p,$w,$i)['id'],'repeat import identity stable');
  $byName=array_merge($d,array('province_code'=>'Province','ward_code'=>'Ward','industry_code'=>'Retail','lat'=>'','lng'=>''));
  $blank=ESC_HKD_Admin_Import::normalize_row($byName,$p,$w,$i);
  expect($blank['ward_code']==='00002'&&$blank['lat']===null&&$blank['lng']===null,'names and optional coordinate pair');
  foreach(array(array('name'=>''),array('ward_code'=>'99999'),array('phone'=>'123'),array('tax_code'=>'12'),array('lat'=>''),array('lat'=>'999'),array('lat'=>'0','lng'=>'0'),array('email'=>'bad')) as $bad)
      rejects(function()use($bad,$d,$p,$w,$i){ESC_HKD_Admin_Import::normalize_row(array_merge($d,$bad),$p,$w,$i);},'invalid row rejected');
  rejects(function(){ESC_HKD_Admin_Import::map_rows(array(array('line'=>1,'cells'=>array('name'),'formula'=>false)));},'missing headers');
  $extra=ESC_HKD_Admin_Import::map_rows(array(array('line'=>1,'cells'=>$headers,'formula'=>false),array('line'=>2,'cells'=>$values,'formula'=>true)));
  expect($extra[0]['invalid']===true,'formula row marked invalid');
}finally{unlink($csv);}

// Genuine workbook ZIP structure including shared strings, sparse cells and inline text.
expect(class_exists('ZipArchive')&&class_exists('DOMDocument'),'XLSX ZIP and DOM runtime available');
$file=tempnam(sys_get_temp_dir(),'hkd-xlsx-');
$zip=new ZipArchive();expect($zip->open($file,ZipArchive::OVERWRITE)===true,'ZIP fixture opens');
try{
  $zip->addFromString('xl/workbook.xml','<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Data" r:id="rId2"/></sheets></workbook>');
  $zip->addFromString('xl/_rels/workbook.xml.rels','<Relationships><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>');
  $ss='<sst><si><t>0901234567</t></si></sst>';
  $zip->addFromString('xl/sharedStrings.xml',$ss);
  $xml='<worksheet><sheetData><row r="1">';
  foreach($headers as $n=>$h){$col=chr(65+$n);$xml.='<c r="'.$col.'1" t="inlineStr"><is><t>'.$h.'</t></is></c>';}
  $xml.='</row><row r="2">';
  foreach($values as $n=>$cellValue){if($cellValue==='')continue;$col=chr(65+$n);$xml.=$n===2?'<c r="C2" t="s"><v>0</v></c>':'<c r="'.$col.'2" t="inlineStr"><is><t>'.$cellValue.'</t></is></c>';}
  $xml.='</row><row r="3"><c r="A3"><f>1+2</f><v>3</v></c></row></sheetData></worksheet>';
  $zip->addFromString('xl/worksheets/sheet2.xml',$xml);$zip->close();
  $parsed=ESC_HKD_Admin_Import::map_rows(ESC_HKD_Admin_Import::read_xlsx($file));
  expect(count($parsed)===2&&$parsed[0]['data']['phone']==='0901234567'&&$parsed[1]['invalid'],'XLSX first actual sheet, shared/inline cells, formula guard');
}finally{unlink($file);}

// The generated workbook, not an unrelated handcrafted fixture, is tested as a ZIP package.
$template=tempnam(sys_get_temp_dir(),'hkd-template-');
$provs=array(array('code'=>'01','name'=>'Province A'),array('code'=>'02','name'=>'Province B'));
$wards=array(
    array('code'=>'00001','name'=>'Ward A','province_code'=>'01'),
    array('code'=>'00002','name'=>'Same ward','province_code'=>'01'),
    array('code'=>'00003','name'=>'Same ward','province_code'=>'01'),
    array('code'=>'00004','name'=>'Ward B','province_code'=>'02')
);
$inds=array(array('code'=>'retail','name'=>'Retail'),array('code'=>'food','name'=>'Food'));
function xdoc($zip,$part) {
    $xml=$zip->getFromName($part);expect(is_string($xml),'template contains '.$part);
    $doc=new DOMDocument();expect($doc->loadXML($xml,LIBXML_NONET),'well-formed '.$part);
    return $doc;
}
try {
    ESC_HKD_Admin_Import::template_xlsx($template,$provs,$wards,$inds);
    $z=new ZipArchive();expect($z->open($template)===true,'generated XLSX opens');
    try {
        foreach(array('[Content_Types].xml','_rels/.rels','xl/_rels/workbook.xml.rels','xl/styles.xml','xl/worksheets/sheet2.xml') as $part) xdoc($z,$part);
        $book=new DOMXPath(xdoc($z,'xl/workbook.xml'));
        expect($book->query('//*[local-name()="sheet"]')->item(0)->getAttribute('name')==='Import','import sheet first');
        expect($book->query('//*[local-name()="sheet" and @name="DanhMuc"]')->item(0)->getAttribute('state')==='hidden','reference list hidden');
        $named=array();
        foreach($book->query('//*[local-name()="definedName"]') as $n)$named[$n->getAttribute('name')]=$n->textContent;
        expect($named['HKD_Provinces']==='DanhMuc!$A$1:$A$2'&&$named['HKD_Province_Map']==='DanhMuc!$A$1:$B$2','province ranges');
        expect($named['HKD_W_01']==='DanhMuc!$D$1:$D$3'&&$named['HKD_W_02']==='DanhMuc!$D$4:$D$4','separate ward ranges per province');
        $sheetDoc=xdoc($z,'xl/worksheets/sheet1.xml');$sx=new DOMXPath($sheetDoc);
        $valid=array();
        foreach($sx->query('//*[local-name()="dataValidation"]') as $n){
            $t=$n->getAttribute('sqref');$valid[$t]=$n;
            expect($n->getAttribute('showErrorMessage')==='1','validation blocks incorrect values');
        }
        $last=ESC_HKD_Admin_Import::MAX_ROWS+1;
        expect(count($valid)===5&&isset($valid["H2:H$last"],$valid["I2:I$last"],$valid["J2:J$last"],$valid["L2:L$last"],$valid["M2:M$last"]),'all rows have appropriate validation');
        expect($valid["H2:H$last"]->textContent==='HKD_Provinces'&&$valid["J2:J$last"]->textContent==='HKD_Industries','province and industry drop-down');
        expect(strpos($valid["I2:I$last"]->textContent,'VLOOKUP($H2,HKD_Province_Map,2,FALSE)')!==false,'dependent ward list refers to province on same row');
        expect($valid["L2:L$last"]->getAttribute('allowBlank')==='1'&&$valid["M2:M$last"]->getAttribute('allowBlank')==='1','coordinates optional');
        expect($sx->query('//*[local-name()="c" and @r="C2"]')->item(0)->getAttribute('s')==='2','phone formatted as text');
        $styles=new DOMXPath(xdoc($z,'xl/styles.xml'));
        expect($styles->query('//*[local-name()="cellXfs"]/*[local-name()="xf"]')->item(2)->getAttribute('numFmtId')==='49','text format preserves leading zero');
        $dict=new DOMXPath(xdoc($z,'xl/worksheets/sheet3.xml'));
        expect($dict->query('//*[local-name()="c" and @r="B1"]')->item(0)->textContent==='HKD_W_01','province label maps to first ward range');
        expect($dict->query('//*[local-name()="c" and @r="B2"]')->item(0)->textContent==='HKD_W_02','province label maps to second ward range');
        expect($dict->query('//*[local-name()="c" and @r="D1"]')->item(0)->textContent==='Same ward (00002)'&&$dict->query('//*[local-name()="c" and @r="D2"]')->item(0)->textContent==='Same ward (00003)','duplicate names disambiguated by code');
        $testValues=array('Shop','Contact','0901234567','','0123456789','','Address','Province A','Same ward (00003)','Retail','','','');
        foreach($testValues as $n=>$value) {
            if($value==='')continue;
            $cell=$sx->query('//*[local-name()="c" and @r="'.chr(65+$n).'2"]')->item(0);
            $cell->setAttribute('t','inlineStr');
            $is=$sheetDoc->createElementNS('http://schemas.openxmlformats.org/spreadsheetml/2006/main','is');
            $t=$sheetDoc->createElementNS('http://schemas.openxmlformats.org/spreadsheetml/2006/main','t');
            $t->appendChild($sheetDoc->createTextNode($value));$is->appendChild($t);$cell->appendChild($is);
        }
        expect($z->addFromString('xl/worksheets/sheet1.xml',$sheetDoc->saveXML()),'simulate populated native workbook');
    } finally {$z->close();}
    $mapped=ESC_HKD_Admin_Import::map_rows(ESC_HKD_Admin_Import::read_xlsx($template));
    expect(count($mapped)===1,'empty styled template rows are ignored');
    $final=ESC_HKD_Admin_Import::normalize_row($mapped[0]['data'],$provs,$wards,$inds);
    expect($final['province_code']==='01'&&$final['ward_code']==='00003'&&$final['industry_code']==='retail'&&$final['lat']===null&&$final['lng']===null&&$final['phone']==='0901234567','generated workbook round trip with optional coordinates');
    rejects(function()use($mapped,$provs,$wards,$inds){ESC_HKD_Admin_Import::normalize_row(array_merge($mapped[0]['data'],array('province_code'=>'Province B')),$provs,$wards,$inds);},'ward from different province still rejected after paste/change');
} finally {unlink($template);}
echo "HKD native XLSX template, cascading validations, optional coordinates and round-trip PASS\n";

class Hkd_Bulk_Fixture_DB {
    public $prefix='wp_',$last_error='',$registrations=array(),$businesses=array(),$snapshot=null;
    private $args=array();
    public function prepare($sql,$params){$this->args=$params;return $sql;}
    public function query($sql){
        if($sql==='START TRANSACTION'){$this->snapshot=array($this->registrations,$this->businesses);return 1;}
        if($sql==='COMMIT'){$this->snapshot=null;return 1;}
        if($sql==='ROLLBACK'){list($this->registrations,$this->businesses)=$this->snapshot;$this->snapshot=null;return 1;}
        throw new RuntimeException('unexpected query');
    }
    public function get_row($sql,$fmt){
        if(strpos($sql,'hkd_registrations')!==false)return $this->registrations[$this->args[0]]??null;
        if(strpos($sql,'hkd_wards')!==false||strpos($sql,'hkd_industries')!==false)return array('code'=>'ok');
        throw new RuntimeException('unexpected select');
    }
    public function insert($table,$values){
        expect($table==='wp_hkd_businesses','only business table on approval');
        if(isset($this->businesses[$values['id']]))return false;
        $this->businesses[$values['id']]=$values;return 1;
    }
    public function update($table,$values,$where){
        expect($table==='wp_hkd_registrations'&&$where['status']==='pending','only selected pending registrations updated');
        $id=$where['id'];
        if($this->registrations[$id]['status']!=='pending')return 0;
        $this->registrations[$id]=array_merge($this->registrations[$id],$values);return 1;
    }
}
$wpdb=new Hkd_Bulk_Fixture_DB();$GLOBALS['audit']=array();
foreach(array('a','b','c','update') as $id) $wpdb->registrations[$id]=array_merge($v,array('id'=>$id,'update_id'=>$id==='update'?'existing':null));
expect(ESC_HKD_Admin_Transactions::bulk_approve(array('a','b'),'fixture')===2,'batch approved');
expect(count($wpdb->businesses)===2&&$wpdb->registrations['a']['status']==='approved'&&$wpdb->registrations['b']['status']==='approved'&&$wpdb->registrations['c']['status']==='pending','selected only published');
expect(count($GLOBALS['audit'])===2,'review audit preserved');
$before=$wpdb->registrations;$beforeBiz=$wpdb->businesses;
rejects(function(){ESC_HKD_Admin_Transactions::bulk_approve(array('c','update'),'fixture');},'update requires individual review');
expect($wpdb->registrations===$before&&$wpdb->businesses===$beforeBiz,'all-or-nothing batch rollback');
rejects(function(){ESC_HKD_Admin_Transactions::bulk_approve(array('a'),'fixture');},'already approved rejected');
expect($wpdb->registrations===$before&&$wpdb->businesses===$beforeBiz,'retry does not duplicate');
echo "HKD Excel/CSV import and bulk approval fixtures PASS\n";
