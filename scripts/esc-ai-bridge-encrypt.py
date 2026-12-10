#!/usr/bin/env python3
import argparse
import base64
import json
import os
import re
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ALLOWED_OPERATIONS = {
    'pair',
    'whoami',
    'create_post_draft',
    'update_post',
    'set_taxonomy_seo',
    'upload_media',
    'publish_post',
}


def fail(message):
    raise SystemExit(message)


def load_key(path):
    data = json.loads(Path(path).read_text(encoding='utf-8'))
    expected = {'version', 'kid', 'alg', 'enc', 'public_key', 'source'}
    if set(data) != expected or data.get('version') != 1:
        fail('Invalid ESC bridge public key snapshot')
    if data.get('alg') != 'RSA-OAEP' or data.get('enc') != 'A256GCM':
        fail('Unsupported ESC bridge crypto contract')
    kid = str(data.get('kid') or '')
    if not re.fullmatch(r'[0-9a-f]{64}', kid):
        fail('Invalid ESC bridge key id')
    public_pem = str(data.get('public_key') or '')
    public_key = serialization.load_pem_public_key(public_pem.encode('utf-8'))
    return kid, public_key


def read_command():
    raw = sys.stdin.buffer.read()
    if not raw.strip():
        fail('Missing JSON command on stdin')
    if len(raw) > 196608:
        fail('Plaintext command is too large')
    command = json.loads(raw.decode('utf-8'))
    if not isinstance(command, dict) or set(command) != {'operation', 'arguments'}:
        fail('Input must contain only operation and arguments')
    if command['operation'] not in ALLOWED_OPERATIONS:
        fail('Unsupported bridge operation')
    if not isinstance(command['arguments'], dict):
        fail('arguments must be a JSON object')
    return command


def main():
    parser = argparse.ArgumentParser(description='Encrypt one ESC AI publishing command without persisting plaintext.')
    parser.add_argument('--key-file', default='config/esc-ai-bridge-key.json')
    parser.add_argument('--output-dir', default='')
    args = parser.parse_args()

    kid, public_key = load_key(args.key_file)
    command = read_command()
    request_id = str(uuid.uuid4())
    plain = json.dumps({
        'version': 1,
        'request_id': request_id,
        'created_at': datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'),
        'operation': command['operation'],
        'arguments': command['arguments'],
    }, separators=(',', ':'), ensure_ascii=False).encode('utf-8')

    aes_key = os.urandom(32)
    iv = os.urandom(12)
    aad = f'esc-ai-github-bridge-v1:{request_id}:{kid}'.encode('utf-8')
    sealed = AESGCM(aes_key).encrypt(iv, plain, aad)
    ciphertext, tag = sealed[:-16], sealed[-16:]
    encrypted_key = public_key.encrypt(
        aes_key,
        padding.OAEP(
            mgf=padding.MGF1(algorithm=hashes.SHA1()),
            algorithm=hashes.SHA1(),
            label=None,
        ),
    )

    envelope = {
        'version': 1,
        'kid': kid,
        'request_id': request_id,
        'alg': 'RSA-OAEP',
        'enc': 'A256GCM',
        'encrypted_key': base64.b64encode(encrypted_key).decode('ascii'),
        'iv': base64.b64encode(iv).decode('ascii'),
        'tag': base64.b64encode(tag).decode('ascii'),
        'ciphertext': base64.b64encode(ciphertext).decode('ascii'),
    }
    output = json.dumps(envelope, separators=(',', ':')) + '\n'

    if args.output_dir:
        out_dir = Path(args.output_dir)
        out_dir.mkdir(parents=True, exist_ok=True)
        path = out_dir / f'{request_id}.json'
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, 'w', encoding='utf-8') as handle:
            handle.write(output)
        print(str(path), file=sys.stderr)
    else:
        sys.stdout.write(output)


if __name__ == '__main__':
    main()
