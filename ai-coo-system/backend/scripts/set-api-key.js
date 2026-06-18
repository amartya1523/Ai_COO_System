#!/usr/bin/env node
/**
 * Usage:
 *   node scripts/set-api-key.js openai  sk-proj-xxxxxxxxxx
 *   node scripts/set-api-key.js gemini  AIzaSy-xxxxxxxxxx
 *
 * Writes the key directly into backend/.env on disk.
 */
import { readFileSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dir = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dir, '../.env');

const [, , provider, key] = process.argv;

if (!provider || !key) {
  console.error('Usage: node scripts/set-api-key.js <openai|gemini> <your-api-key>');
  process.exit(1);
}

let content = readFileSync(envPath, 'utf8');

if (provider === 'openai') {
  content = content.replace(/^OPENAI_API_KEY=.*/m, `OPENAI_API_KEY=${key}`);
  content = content.replace(/^AI_PROVIDER=.*/m, `AI_PROVIDER=openai`);
  console.log('✅ OPENAI_API_KEY set. AI_PROVIDER=openai');
} else if (provider === 'gemini') {
  content = content.replace(/^GEMINI_API_KEY=.*/m, `GEMINI_API_KEY=${key}`);
  content = content.replace(/^AI_PROVIDER=.*/m, `AI_PROVIDER=gemini`);
  console.log('✅ GEMINI_API_KEY set. AI_PROVIDER=gemini');
} else {
  console.error('Provider must be "openai" or "gemini"');
  process.exit(1);
}

writeFileSync(envPath, content, 'utf8');
console.log('Restart the server: npm run dev');
