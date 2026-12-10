#!/usr/bin/env node
import { constants, createCipheriv, publicEncrypt, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const KEY_URL = process.env.ESC_AI_BRIDGE_KEY_URL
  || 'https://admin.esc.vn/wp-json/esc-ai/v1/bridge-key';
const ALLOWED_OPERATIONS = new Set([
  'pair',
  'whoami',
  'create_post_draft',
  'update_post',
  'set_taxonomy_seo',
  'upload_media',
  'publish_post',
]);

function usage() {
  return [
    'Usage:',
    '  echo \'{"operation":"pair","arguments":{"pairing_code":"..."}}\' |',
    '    node scripts/esc-ai-bridge-encrypt.mjs --output-dir requests/esc-ai-publish',
    '',
    'Input is read from stdin. Plaintext is never written by this script.',
    'Without --output-dir, the encrypted envelope is written to stdout.',
  ].join('\n');
}

function parseArgs(argv) {
  let outputDir = '';
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--output-dir') {
      outputDir = argv[i + 1] || '';
      i += 1;
    } else if (arg === '--help' || arg === '-h') {
      console.log(usage());
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { outputDir };
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

function assertPlainCommand(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Input must be a JSON object');
  }
  if (!ALLOWED_OPERATIONS.has(value.operation)) {
    throw new Error('Unsupported bridge operation');
  }
  if (!value.arguments || typeof value.arguments !== 'object' || Array.isArray(value.arguments)) {
    throw new Error('arguments must be a JSON object');
  }
  const keys = Object.keys(value);
  if (keys.some((key) => !['operation', 'arguments'].includes(key))) {
    throw new Error('Only operation and arguments are accepted in plaintext input');
  }
}

function assertKeyResponse(data) {
  if (!data || data.ok !== true || data.version !== 1) {
    throw new Error('ESC bridge key endpoint returned an invalid response');
  }
  if (!/^[0-9a-f]{64}$/.test(String(data.kid || ''))) {
    throw new Error('ESC bridge key id is invalid');
  }
  if (!String(data.public_key || '').includes('BEGIN PUBLIC KEY')) {
    throw new Error('ESC bridge public key is invalid');
  }
}

const { outputDir } = parseArgs(process.argv.slice(2));
const rawInput = await readStdin();
if (!rawInput.trim()) throw new Error(`Missing JSON command on stdin\n${usage()}`);
if (Buffer.byteLength(rawInput, 'utf8') > 196608) throw new Error('Plaintext command is too large');

const command = JSON.parse(rawInput);
assertPlainCommand(command);

const keyResponse = await fetch(KEY_URL, {
  headers: { Accept: 'application/json', 'User-Agent': 'ESC-AI-Bridge-Encrypt/1.0' },
  signal: AbortSignal.timeout(30000),
});
if (!keyResponse.ok) {
  throw new Error(`ESC bridge key endpoint failed with HTTP ${keyResponse.status}`);
}
const key = await keyResponse.json();
assertKeyResponse(key);

const requestId = randomUUID();
const plain = Buffer.from(JSON.stringify({
  version: 1,
  request_id: requestId,
  created_at: new Date().toISOString(),
  operation: command.operation,
  arguments: command.arguments,
}), 'utf8');

const aesKey = randomBytes(32);
const iv = randomBytes(12);
const aad = Buffer.from(`esc-ai-github-bridge-v1:${requestId}:${key.kid}`, 'utf8');
const cipher = createCipheriv('aes-256-gcm', aesKey, iv);
cipher.setAAD(aad);
const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
const tag = cipher.getAuthTag();

const encryptedKey = publicEncrypt({
  key: key.public_key,
  padding: constants.RSA_PKCS1_OAEP_PADDING,
  oaepHash: 'sha1',
}, aesKey);

const envelope = {
  version: 1,
  kid: key.kid,
  request_id: requestId,
  alg: 'RSA-OAEP',
  enc: 'A256GCM',
  encrypted_key: encryptedKey.toString('base64'),
  iv: iv.toString('base64'),
  tag: tag.toString('base64'),
  ciphertext: ciphertext.toString('base64'),
};
const output = `${JSON.stringify(envelope)}\n`;

if (outputDir) {
  await mkdir(outputDir, { recursive: true });
  const path = join(outputDir, `${requestId}.json`);
  await writeFile(path, output, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
  process.stderr.write(`Encrypted ESC AI request: ${path}\n`);
} else {
  process.stdout.write(output);
}
