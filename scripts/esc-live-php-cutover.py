#!/usr/bin/env python3
"""Scoped, verified FTPS activation of ESC Live Build PHP; old source backed up privately."""
import ftplib, hashlib, importlib.util, io, json, os, pathlib, secrets, sys

def load(name):
    p=pathlib.Path(__file__).with_name(name+".py")
    spec=importlib.util.spec_from_file_location(name,p)
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod

def sha(data): return hashlib.sha256(data).hexdigest()
def read(ftp,p):
    b=bytearray()
    try:ftp.retrbinary("RETR "+p,b.extend)
    except ftplib.error_perm as e:
        if str(e).startswith("550"):return None
        raise
    return bytes(b)
def put(ftp,p,b):
    ftp.storbinary("STOR "+p,io.BytesIO(b))
    if read(ftp,p)!=b:raise RuntimeError("FTPS checksum mismatch")
def main():
    signed=load("esc-signed-unzip");config=signed.configuration()
    assert config["host"]=="esc.vn" and config["backend"]=="https://admin.esc.vn"
    common={"host":config["host"],"target":config["target"]}
    pre=signed.post(config,{"action":"check",**common})
    if pre.get("esc_live_enabled"):raise RuntimeError("New worker already enabled; refuse overwrite")
    prefix="wp-content/plugins/github-trigger/"
    ordered=[prefix+"esc-live-"+name+".php" for name in ("fence","products","publish","scope","setting","spool","worker")]
    ordered+=["wp-content/mu-plugins/esc-mini-build.php",prefix+"vcs-mini-events.php",prefix+"vcs-hook.php",prefix+"vcs-build-trigger.php","esc-delta.php","unzip-v2.php"]
    source=pathlib.Path("backend");old=pathlib.Path("predecessor")
    root="/domains/admin.esc.vn/";live=root+"public_html/"
    run=secrets.token_hex(10)
    ftp=load("esc-ftps-upload").connect()
    staged={};backups={};installed=[];original={};payloads={}
    try:
        for i,p in enumerate(ordered):
            payload=(source/p).read_bytes(); current=read(ftp,live+p)
            expected=(old/p).read_bytes() if (old/p).is_file() else None
            if current not in (expected,payload):raise RuntimeError("Predecessor changed: "+p)
            if not payload.startswith(b"<?php"):raise RuntimeError("Invalid source "+p)
            original[p]=current;payloads[p]=payload
            if current==payload:continue
            base=root+".esc-live-migration-"+run+"-"+str(i)
            if current is not None:
                backup=base+".rollback";put(ftp,backup,current);ftp.sendcmd("SITE CHMOD 600 "+backup)
                backups[p]=backup
            stage=base+".incoming";put(ftp,stage,payload);staged[p]=stage
        for p in ordered:
            if p not in staged:continue
            if read(ftp,live+p)!=original[p]:raise RuntimeError("Concurrent change: "+p)
            # POSIX rename over destination; no delete/gap or secret rotation.
            ftp.rename(staged[p],live+p);installed.append(p)
            if read(ftp,live+p)!=payloads[p]:raise RuntimeError("Installed source mismatch: "+p)
            print("ESC_LIVE_PHP_INSTALLED "+p+" "+sha(payloads[p]),flush=True)
        receipt=signed.post(config,{"action":"check",**common})
        assert receipt.get("esc_live_epoch_version")==1 and receipt.get("esc_live_enabled") is False and receipt.get("legacy_mini_enabled") is False, "Unexpected signed receiver state"
        wake=signed.post(config,{"action":"live_worker_wake",**common})
        assert wake.get('status')=='off', 'New worker not disabled'
        print("ESC_LIVE_PHP_CUTOVER_PASS files="+str(len(ordered))+" signed_epoch=1 live=off legacy=off backup="+run,flush=True)
    except BaseException:
        for p in reversed(installed):
            try:
                if read(ftp,live+p)!=payloads[p]:raise RuntimeError("Concurrent change; skip rollback")
                if p in backups:
                    # Keep the authenticated backup. Restore via another staged copy.
                    restored=backups[p]+".restore"
                    data=read(ftp,backups[p]);put(ftp,restored,data)
                    ftp.rename(restored,live+p)
                else:ftp.delete(live+p)
                if read(ftp,live+p)!=original[p]:raise RuntimeError("Rollback mismatch")
                print("ESC_LIVE_PHP_ROLLBACK_PASS "+p,flush=True)
            except Exception:print("::error::ESC_LIVE_PHP_ROLLBACK_REVIEW "+p,flush=True)
        raise
    finally:
        for p in staged.values():
            try:
                if read(ftp,p) is not None:ftp.delete(p)
            except ftplib.all_errors:pass
        ftp.close()
if __name__=="__main__":main()
