import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import logger from '../utils/logger.js';

// ── Placeholder detection ─────────────────────────────────────────────────────

const PLACEHOLDERS = [
  'your-openai-api-key-here',
  'your-gemini-api-key-here',
  'sk-proj-your-openai-api-key-here',
  'sk-your-openai-api-key',
  'your-',
  'your_',
];

const isPlaceholder = (val) =>
  !val ||
  val.trim() === '' ||
  PLACEHOLDERS.some((p) => val.toLowerCase().includes(p.toLowerCase()));

// ── Provider & key status ─────────────────────────────────────────────────────

export const AI_PROVIDER = (process.env.AI_PROVIDER || 'openai').toLowerCase().trim();

export const AI_STATUS = {
  openai:  !isPlaceholder(process.env.OPENAI_API_KEY),
  gemini:  !isPlaceholder(process.env.GEMINI_API_KEY),
};

export const isAIConfigured = () => {
  if (AI_PROVIDER === 'gemini') return AI_STATUS.gemini;
  return AI_STATUS.openai;
};

// ── Startup log ───────────────────────────────────────────────────────────────

logger.info(`AI Provider : ${AI_PROVIDER}`);
logger.info(`OpenAI key  : ${AI_STATUS.openai  ? '✅ configured' : '❌ missing/placeholder'}`);
logger.info(`Gemini key  : ${AI_STATUS.gemini  ? '✅ configured' : '❌ missing/placeholder'}`);

if (!isAIConfigured()) {
  logger.warn('');
  logger.warn('══════════════════════════════════════════════════════');
  logger.warn('  AI features are DISABLED — no valid API key found.');
  logger.warn('');
  logger.warn('  To enable AI, edit backend/.env and set ONE of:');
  logger.warn('');
  logger.warn('  OPTION A (OpenAI — paid):');
  logger.warn('    OPENAI_API_KEY=sk-proj-xxxxxxxx');
  logger.warn('    AI_PROVIDER=openai');
  logger.warn('    → https://platform.openai.com/api-keys');
  logger.warn('');
  logger.warn('  OPTION B (Gemini — FREE tier):');
  logger.warn('    GEMINI_API_KEY=AIzaSy-xxxxxxxx');
  logger.warn('    AI_PROVIDER=gemini');
  logger.warn('    → https://aistudio.google.com/app/apikey');
  logger.warn('');
  logger.warn('  Then restart: npm run dev');
  logger.warn('══════════════════════════════════════════════════════');
  logger.warn('');
}

// ── Lazy client factories ─────────────────────────────────────────────────────

let _openai = null;
let _gemini  = null;

export const getOpenAI = () => {
  if (!_openai) _openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return _openai;
};

export const getGemini = () => {
  if (!_gemini) _gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  return _gemini;
};

// ── Model names ───────────────────────────────────────────────────────────────

export const MODELS = {
  openai: {
    chat:      'gpt-4o-mini',
    embedding: 'text-embedding-3-small',
    vision:    'gpt-4o',
  },
  gemini: {
    chat:      'gemini-1.5-flash',
    embedding: 'text-embedding-004',
    vision:    'gemini-1.5-flash',
  },
};

export const EMBEDDING_DIMENSIONS = {
  openai: 1536,
  gemini: 768,
};
