#!/usr/bin/env python3
"""Opt in only the audited, independently installed ESC Product scope."""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re

spec=importlib.util.spec_from_file_location("staged",Path(__file__).with_name("esc-scope-stage.py"))
staged=importlib.util.module_from_spec(spec)
spec.loader.exec_module(staged)

def main():
    transport=staged.load("esc-ftps-upload")
    signed=staged.load("esc-signed-unzip")
    cfg=signed.configuration()
    if (cfg["backend"]!="https://admin.esc.vn" or cfg["frontend"]!="https://esc.vn"
          or cfg["target"]!="/domains/esc.vn/public_html/"):
        raise ValueError("Unexpected ESC release origins")
    expected=os.environ["SCOPE_SHA256"]
    source=os.environ["SCOPE_ASTRO_SHA"]
    if not re.fullmatch(r"[a-f0-9]{64}",expected) or not re.fullmatch(r"[a-f0-9]{40}",source):
        raise ValueError("Expected immutable Scope identity")
    def check():
        status,raw=signed.http_request(cfg["frontend"]+"/esc-release.json")
        if status!=200 or json.loads(raw)!={"branch":"master","commit":source,"target":"esc.vn"}:
            raise ValueError("Current release differs from the pinned independent audit")
        result=signed.post(cfg,{"action":"check","host":"esc.vn","target":cfg["target"]})
        if type(result.get("scoped_mini_v6_ready")) is not bool:
            raise ValueError("The authenticated Scoped Mini readiness gate is not installed")
        return result
    def verify_after():
        if check()["scoped_mini_v6_ready"] is not True:
            raise ValueError("WordPress did not read the exact independently approved scope")
    check()
    code=("<?php\nif (!defined('ABSPATH')) { exit; }\n"
          "if (!defined('ESC_SCOPED_MINI_V6_INDEX_SHA256')) {\n"
          "    define('ESC_SCOPED_MINI_V6_INDEX_SHA256', '"+expected+"');\n}\n"
          "if (!defined('ESC_SCOPED_MINI_V6')) { define('ESC_SCOPED_MINI_V6', true); }\n").encode()
    ftp=transport.connect()
    try:
        ftp.voidcmd("TYPE I")
        if staged.digest_remote(ftp,"/domains/esc.vn/private/esc-mini-v6-scope.json")!=expected:
            raise ValueError("Published private attestation file is missing or changed")
        staged.stage(ftp,code,hashlib.sha256(code).hexdigest(),check,pin=True,verify_after=verify_after)
    finally:
        try:
            ftp.quit()
        except staged.ftplib.all_errors:
            ftp.close()
    print("ESC_SCOPED_WP_READY=PASS (receiver only; no worker start or deploy)")

if __name__=="__main__":
    main()
