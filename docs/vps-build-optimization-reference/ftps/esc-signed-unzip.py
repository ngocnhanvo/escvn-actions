#!/usr/bin/env python3
"""Signed ESC Astro deployment against existing WordPress unzip-v2.php.

check is read-only and fails closed; unpack requires SHA-bound release marker.
Never dump ENV_FILE or the bearer HMAC secret.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from zipfile import ZipFile

HOST = re.compile(r"[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?")
SHA = re.compile(r"[a-f0-9]{40}")


class RejectRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def value(env: str, key: str) -> str:
    found = []
    for line in env.splitlines():
        line = line.strip()
        if line.startswith("export "):
            line = line[7:].lstrip()
        if line.startswith(key + "="):
            v = line.split("=", 1)[1].strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            found.append(v)
    if len(found) != 1 or not found[0]:
        raise ValueError("Invalid environment origin: " + key)
    return found[0]


def origin(value: str) -> tuple[str, str]:
    p = urlsplit(value)
    hostname = (p.hostname or "").lower()
    if (p.scheme != "https" or not HOST.fullmatch(hostname) or "." not in hostname
            or ".." in hostname or p.username or p.password or p.port not in (None, 443)
            or p.path not in ("", "/") or p.query or p.fragment):
        raise ValueError("Invalid HTTPS environment origin")
    return "https://" + hostname, hostname


def configuration() -> dict[str, str]:
    raw = os.environ["ENV_FILE"]
    backend, wp_host = origin(value(raw, "WC_URL"))
    frontend, client_host = origin(value(raw, "WC_URL_CLIENT"))
    if wp_host == client_host:
        raise ValueError("WordPress and frontend hosts must differ")
    target = f"/domains/{client_host}/public_html/"
    if os.environ.get("ASTRO_FTP_TARGET", target) != target:
        raise ValueError("FTP target conflicts with WordPress frontend")
    token = os.environ["SOURCE_REPO_PAT"]
    if len(token) < 20:
        raise ValueError("Missing signed deploy secret")
    return {"backend": backend, "frontend": frontend,
            "host": client_host, "target": target, "token": token}


def http_request(url: str, body: bytes | None = None, headers: dict | None = None,
                 timeout: int = 30) -> tuple[int, bytes]:
    req = Request(url, data=body, headers=headers or {}, method="POST" if body is not None else "GET")
    opener = build_opener(RejectRedirect())
    try:
        with opener.open(req, timeout=timeout) as response:
            return response.status, response.read(2 * 1024 * 1024)
    except HTTPError as error:
        raise RuntimeError(f"Signed deploy server returned HTTP {error.code}") from error
    except URLError as error:
        raise RuntimeError("Signed deploy endpoint unavailable") from error


def post(config: dict[str, str], data: dict) -> dict:
    raw = json.dumps(data, separators=(",", ":"), sort_keys=True).encode("utf-8")
    timestamp = str(int(time.time()))
    # Domain-separated HMAC secret installed outside WordPress webroot, never
    # the SOURCE_REPO_PAT itself. No PAT copied to shared hosting.
    key = hmac.new(config["token"].encode(), b"esc-wordpress-signed-unzip-v2",
                   hashlib.sha256).hexdigest().encode()
    signature = hmac.new(key, timestamp.encode() + b"\n" + raw,
                         hashlib.sha256).hexdigest()
    status, body = http_request(config["backend"] + "/unzip-v2.php", raw, {
        "Content-Type": "application/json", "Cache-Control": "no-store",
        "X-Esc-Deploy-Timestamp": timestamp,
        "X-Esc-Deploy-Signature": signature,
    }, timeout=300 if data["action"] in ("unpack", "mini-unpack", "mini-rollback") else 30)
    try:
        parsed = json.loads(body)
    except (ValueError, UnicodeError) as exc:
        raise RuntimeError("Signed deploy endpoint returned non-JSON") from exc
    if status != 200 or parsed.get("ok") is not True or parsed.get("protocol") != 2:
        raise RuntimeError("Signed deploy endpoint denied request")
    for field in ("host", "target"):
        if parsed.get(field) != config[field]:
            raise RuntimeError("Signed deploy endpoint disagrees on destination: " + field)
    return parsed


def release_zip(config: dict[str, str], path: Path, commit: str) -> str:
    if not SHA.fullmatch(commit):
        raise ValueError("Missing immutable Astro production SHA")
    if not path.is_file():
        raise ValueError("Missing release ZIP")
    with ZipFile(path) as z:
        members = set(z.namelist())
        if ".env" in members or any(n.startswith(".env/") for n in members):
            raise ValueError("Secret .env cannot be included in ZIP")
        for name in ("server/entry.mjs", "client/index.html", "esc-release.json"):
            if name not in members:
                raise ValueError("Release ZIP missing required item: " + name)
        marker = json.loads(z.read("esc-release.json"))
        if marker != {"branch": "master", "commit": commit, "target": config["host"]}:
            raise ValueError("Release ZIP source/target marker mismatch")
        if z.testzip() is not None:
            raise ValueError("Release ZIP CRC failure")
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


SCOPED_ASSET = re.compile(r"_astro/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,199}\.(?:css|m?js|png|webp|avif|jpe?g|svg|ico|woff2?|ttf|otf|gif|wasm|webmanifest)")
SCOPED_HTML = re.compile(r"([a-z0-9][a-z0-9-]{0,119})/index\.html")
SCOPED_IMAGE = re.compile(r"images/pages/[A-Za-z0-9_./-]+\.(?:webp|png|jpe?g|avif)")
SHA256 = re.compile(r"[a-f0-9]{64}")


def scoped_mini_members(z, manifest, config, commit, revision):
    """Explicit opt-in for offline v6 qualification; legacy validation is unchanged."""
    if (config.get("allow_scoped_mini") is not True
        or manifest.get("target") != config["host"] or config["host"] != "esc.vn"
        or manifest.get("sourceSha") != commit or manifest.get("revision") != revision):
        raise ValueError("Scoped Mini disabled or release identity mismatch")
    kind = manifest.get("kind")
    paths = manifest.get("paths")
    html = manifest.get("htmlPaths")
    page = manifest.get("pageJsonPaths")
    assets = manifest.get("assetPaths")
    olds, hashes = manifest.get("baseline"), manifest.get("published")
    if (kind not in ("products", "posts")
        or not all(isinstance(v, list) for v in (paths, html, page, assets, olds, hashes))
        or not 1 <= len(paths) <= 201 or not 1 <= len(html) <= 20
        or len(html) != len(page) or not len(paths)==len(olds)==len(hashes)
        or any(not isinstance(p,str) or any(seg in ("",".","..") or seg.startswith(".")
             for seg in p.split("/")) for p in paths)
        or any(not isinstance(p,str) for p in html+page+assets)
        or any(len(set(v)) != len(v) for v in (paths,html,page,assets))):
        raise ValueError("Invalid scoped Mini member lists")
    ids = manifest.get("productIds" if kind=="products" else "postIds")
    if (not isinstance(ids,list) or not 1 <= len(ids) <= 20
        or any(type(i) is not int or not 1 <= i <= 2147483647 for i in ids)
        or len(set(ids))!=len(ids)):
        raise ValueError("Invalid signed Mini CMS IDs")
    pairs = []
    for h,j in zip(html,page):
        route=SCOPED_HTML.fullmatch(h)
        if not route or j != "data/page-"+route[1]+".json":
            raise ValueError("Missing or mismatched whole-page companion")
        pairs.extend((j,h))
    parents = ["data/cms-products.json"] if kind=="products" else []
    mandatory = parents+assets+pairs
    if paths[:len(mandatory)] != mandatory:
        raise ValueError("Scoped Mini members not in expected transfer order")
    tail=paths[len(mandatory):]
    if ((kind=="posts" and tail) or any(not SCOPED_IMAGE.fullmatch(p) for p in tail)
        or any(not SCOPED_ASSET.fullmatch(p) for p in assets)
        or set(z.namelist()) != {"esc-product-mini.json", *("client/"+p for p in paths)}):
        raise ValueError("Scoped Mini contains unrelated files")
    total=0
    for i,p in enumerate(paths):
        old,new=olds[i],hashes[i]
        if (not isinstance(new,str) or not SHA256.fullmatch(new)
            or (old is not None and (not isinstance(old,str) or not SHA256.fullmatch(old)))
            or (p in assets and old is not None)
            or (p in parents+pairs and old is None)):
            raise ValueError("Invalid scoped Mini baseline or published digest")
        entry=z.getinfo("client/"+p)
        mode=(entry.external_attr >> 16) & 0o170000
        total+=entry.file_size
        if (entry.is_dir() or mode not in (0,0o100000)
            or not 0 < entry.file_size <= 12582912 or total > 67108864):
            raise ValueError("Unsafe bounded scoped Mini payload")
        if hashlib.sha256(z.read(entry)).hexdigest()!=new:
            raise ValueError("Scoped Mini payload checksum mismatch")


def mini_release_zip(config: dict[str, str], path: Path, commit: str,
                     revision: str) -> str:
    if not SHA.fullmatch(commit) or not re.fullmatch(r"[a-f0-9]{64}", revision):
        raise ValueError("Mini release identity invalid")
    if path.is_symlink() or not path.is_file() or path.stat().st_size > 80000000:
        raise ValueError("Mini ZIP missing or unsafe")
    with ZipFile(path) as z:
        names = z.namelist()
        if len(names) < 2 or len(names) > 202 or len(set(names)) != len(names):
            raise ValueError("Mini ZIP entry count invalid")
        if "esc-product-mini.json" not in names:
            raise ValueError("Mini manifest missing")
        raw = z.read("esc-product-mini.json")
        if len(raw) > 65536:
            raise ValueError("Oversized Mini manifest")
        manifest = json.loads(raw)
        paths = manifest.get("paths", [])
        if not isinstance(manifest, dict):
            raise ValueError("Invalid Mini manifest object")
        if manifest.get("version") == 6:
            scoped_mini_members(z, manifest, config, commit, revision)
        elif (manifest.get("version") != 4 or manifest.get("kind") != "products"
            or manifest.get("target") != config["host"]
            or manifest.get("sourceSha") != commit
            or manifest.get("revision") != revision
            or not isinstance(paths, list) or not paths
            or paths[0] != "data/cms-products.json"
            or len(paths) > 201 or len(set(paths)) != len(paths)
            or any(not isinstance(p, str) or
                not (p == "data/cms-products.json" or re.fullmatch(
                    r"images/pages/[A-Za-z0-9_./-]+\.(?:webp|png|jpe?g|avif)", p))
                or any(segment in (".","..") or segment.startswith(".")
                       for segment in p.split("/"))
                for p in paths)
            or set(names) != {"esc-product-mini.json"} |
               {"client/" + p for p in paths}):
            raise ValueError("Mini ZIP includes files outside Product allowlist")
        if z.testzip() is not None:
            raise ValueError("Mini ZIP has CRC failure")
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024*1024), b""):
            digest.update(block)
    return digest.hexdigest()


def main() -> None:
    if len(sys.argv) != 2 or sys.argv[1] not in ("check", "unpack", "mini-unpack", "mini-rollback"):
        raise ValueError("Usage: esc-signed-unzip.py check|unpack|mini-unpack|mini-rollback")
    c = configuration()
    common = {"host": c["host"], "target": c["target"]}
    if sys.argv[1] == "check":
        status, marker = http_request(c["backend"] + "/unzip-v2.ready")
        if status != 200 or marker.strip() != b"ESC_ASTRO_UNZIP_PROTOCOL=2":
            raise RuntimeError("Existing WordPress signed unzip v2 marker missing")
        post(c, {"action": "check", **common})
        print("ESC_SIGNED_UNZIP_PREFLIGHT=PASS")
        return
    if sys.argv[1] == "mini-rollback":
        revision = os.environ.get("ESC_MINI_REVISION", "")
        if not re.fullmatch(r"[a-f0-9]{64}", revision):
            raise ValueError("Mini rollback revision missing")
        reply = post(c, {"action":"mini-rollback", "revision":revision, **common})
        if reply.get("rolled_back") is not True or reply.get("revision") != revision:
            raise RuntimeError("Signed Mini rollback was not confirmed")
        print("ESC_SIGNED_MINI_ROLLBACK=PASS")
        return
    if sys.argv[1] == "mini-unpack":
        revision = os.environ.get("ESC_MINI_REVISION", "")
        path = Path(os.environ.get("ZIP_PATH", "source/upload/esc-mini.zip"))
        digest = mini_release_zip(c, path, os.environ.get("ESC_DEPLOY_COMMIT",""), revision)
        reply = post(c, {"action":"mini-unpack","sha256":digest, **common})
        if (reply.get("sha256") != digest or reply.get("revision") != revision
            or reply.get("files_activated", 0) < 1):
            raise RuntimeError("Signed Mini activation returned invalid receipt")
        print("ESC_SIGNED_MINI_UNPACK=PASS sha_prefix=" + digest[:12])
        return
    digest = release_zip(c, Path(os.environ.get("ZIP_PATH", "source/upload/escvn.zip")),
                         os.environ.get("ESC_DEPLOY_COMMIT", ""))
    result = post(c, {"action": "unpack", "sha256": digest, **common})
    if result.get("sha256") != digest or result.get("files_activated", 0) < 2:
        raise RuntimeError("Signed deploy returned invalid release receipt")
    print("ESC_SIGNED_UNZIP=PASS sha_prefix=" + digest[:12])


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError, OSError, KeyError) as e:
        print("::error::ESC signed deploy failed (" + type(e).__name__ + "): " + str(e), file=sys.stderr)
        sys.exit(1)
