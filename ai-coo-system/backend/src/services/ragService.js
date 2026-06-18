import Document from '../models/Document.js';
import { generateEmbedding, cosineSimilarity } from './embeddingService.js';
import { getOpenAI, getGemini, AI_PROVIDER, MODELS, isAIConfigured } from '../config/ai.js';
import logger from '../utils/logger.js';

// ── Fallback when no API key is configured ────────────────────────────────────

const buildNoKeyResponse = () => ({
  content: [
    '## ⚠️ AI Not Configured',
    '',
    'No valid AI API key is set. To enable AI features:',
    '',
    '**Option A — Google Gemini (FREE tier):**',
    '1. Go to https://aistudio.google.com/app/apikey',
    '2. Click **Create API key**',
    '3. Add to `backend/.env`:',
    '```',
    'AI_PROVIDER=gemini',
    'GEMINI_API_KEY=AIzaSy-your-real-key',
    '```',
    '',
    '**Option B — OpenAI (paid, ~$0.01/1K tokens):**',
    '1. Go to https://platform.openai.com/api-keys',
    '2. Click **Create new secret key**',
    '3. Add to `backend/.env`:',
    '```',
    'AI_PROVIDER=openai',
    'OPENAI_API_KEY=sk-proj-your-real-key',
    '```',
    '',
    '4. **Restart the server:** `npm run dev`',
    '',
    'All other features (documents, tasks, reports) work without an AI key.',
  ].join('\n'),
  tokensUsed: 0,
  model: 'none',
  citations: [],
});

// ── Retrieval ─────────────────────────────────────────────────────────────────

/**
 * Find the most relevant document chunks for a query using cosine similarity.
 */
export const retrieveRelevantChunks = async (query, orgId, documentIds = null, topK = 5) => {
  if (!isAIConfigured()) return [];

  try {
    const queryEmbedding = await generateEmbedding(query);
    if (!queryEmbedding.length) return [];

    const filter = { organization: orgId, status: 'ready', isDeleted: false };
    if (documentIds?.length) filter._id = { $in: documentIds };

    const documents = await Document.find(filter)
      .select('originalName chunks')
      .lean();

    const scored = [];

    for (const doc of documents) {
      for (const chunk of doc.chunks || []) {
        if (!chunk.embedding?.length) continue;
        const score = cosineSimilarity(queryEmbedding, chunk.embedding);
        if (score > 0.3) {
          scored.push({
            documentId:   doc._id,
            documentName: doc.originalName,
            chunkIndex:   chunk.chunkIndex,
            content:      chunk.content,
            similarity:   score,
          });
        }
      }
    }

    scored.sort((a, b) => b.similarity - a.similarity);
    return scored.slice(0, topK);
  } catch (error) {
    logger.error(`RAG retrieval failed: ${error.message}`);
    return [];
  }
};

// ── Generation ────────────────────────────────────────────────────────────────

/**
 * Generate an AI response with optional RAG context.
 */
export const generateRAGResponse = async ({
  query,
  context        = [],
  conversationHistory = [],
  agentType      = 'general',
  systemPromptOverride = null,
}) => {
  // ── Guard: no key configured ──────────────────────────────────────────────
  if (!isAIConfigured()) {
    return buildNoKeyResponse();
  }

  // ── System prompts per agent ──────────────────────────────────────────────
  const systemPrompts = {
    general: `You are an intelligent AI assistant for a business operating system. Help users analyze documents, answer questions, and provide insights. Be precise, professional, and always cite source documents when using them.`,

    finance: `You are an expert financial analyst AI. Specialize in:
- Analyzing financial statements, invoices, and reports
- Detecting anomalies and irregularities
- Providing financial forecasts and trend analysis
- Identifying cost optimization opportunities
Provide specific numbers, percentages, and actionable insights.`,

    sales: `You are an expert sales strategy AI. Specialize in:
- Analyzing sales data and identifying trends
- Suggesting growth strategies and improvements
- Forecasting revenue and pipeline performance
Provide actionable recommendations with clear metrics.`,

    hr: `You are an expert HR AI assistant. Specialize in:
- Reviewing and summarizing resumes
- Drafting professional HR communications
- Analyzing workforce data
Maintain confidentiality and professionalism.`,

    legal: `You are an expert legal document AI. Specialize in:
- Explaining contract terms in plain language
- Identifying risky or unusual clauses
- Summarizing legal documents
IMPORTANT: This is informational only, not legal advice.`,

    marketing: `You are an expert marketing AI. Specialize in:
- Creating compelling content (blogs, ads, social media)
- Analyzing campaign performance
- Brand voice and messaging
Create engaging, conversion-focused content.`,

    operations: `You are an expert operations AI. Specialize in:
- Identifying workflow inefficiencies
- Suggesting process improvements and automations
- Resource allocation and capacity planning
Focus on practical, implementable recommendations.`,
  };

  const systemPrompt = systemPromptOverride
    || systemPrompts[agentType]
    || systemPrompts.general;

  // ── Build context block ───────────────────────────────────────────────────
  let contextBlock = '';
  if (context?.length > 0) {
    contextBlock = '\n\n## RELEVANT DOCUMENT CONTEXT\n\n';
    context.forEach((chunk, idx) => {
      contextBlock +=
        `[Source ${idx + 1}: ${chunk.documentName} — chunk ${chunk.chunkIndex}] ` +
        `(relevance: ${(chunk.similarity * 100).toFixed(0)}%)\n` +
        `${chunk.content}\n\n`;
    });
    contextBlock += '---\nAnswer using the above context. Cite sources as [Source N].';
  }

  const messages = [
    { role: 'system', content: systemPrompt + contextBlock },
    ...conversationHistory.slice(-10).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: query },
  ];

  // ── Call AI provider ──────────────────────────────────────────────────────
  try {
    if (AI_PROVIDER === 'openai') {
      const openai = getOpenAI();
      const completion = await openai.chat.completions.create({
        model:       MODELS.openai.chat,
        messages,
        temperature: 0.7,
        max_tokens:  2000,
      });

      return {
        content:    completion.choices[0].message.content,
        tokensUsed: completion.usage.total_tokens,
        model:      completion.model,
        citations:  buildCitations(context),
      };
    }

    if (AI_PROVIDER === 'gemini') {
      const genAI   = getGemini();
      const model   = genAI.getGenerativeModel({
        model:          MODELS.gemini.chat,
        systemInstruction: systemPrompt + contextBlock,
      });

      const history = conversationHistory.slice(-10).map((m) => ({
        role:  m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

      const chat   = model.startChat({ history });
      const result = await chat.sendMessage(query);
      const text   = result.response.text();

      return {
        content:    text,
        tokensUsed: result.response.usageMetadata?.totalTokenCount || 0,
        model:      MODELS.gemini.chat,
        citations:  buildCitations(context),
      };
    }

    throw new Error(`Unknown AI_PROVIDER: ${AI_PROVIDER}`);
  } catch (error) {
    // Surface a clean error instead of crashing
    logger.error(`RAG generation error: ${error.message}`);

    // Detect invalid-key errors explicitly
    if (error.status === 401 || error.message?.includes('401') || error.message?.toLowerCase().includes('api key')) {
      return {
        content:
          `## ❌ API Key Error\n\n` +
          `The AI key in \`backend/.env\` is invalid or expired.\n\n` +
          `**Current provider:** \`${AI_PROVIDER}\`\n\n` +
          `1. Open \`backend/.env\`\n` +
          `2. Update \`${AI_PROVIDER === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY'}\` with a valid key\n` +
          `3. Restart the server: \`npm run dev\`\n\n` +
          `Get a free Gemini key → https://aistudio.google.com/app/apikey`,
        tokensUsed: 0,
        model:      'error',
        citations:  [],
      };
    }

    throw error;
  }
};

// ── Helpers ───────────────────────────────────────────────────────────────────

const buildCitations = (context) =>
  (context || []).map((c, idx) => ({
    documentId:    c.documentId,
    documentName:  c.documentName,
    chunkIndex:    c.chunkIndex,
    excerpt:       c.content.substring(0, 200) + '…',
    relevanceScore: c.similarity,
    sourceIndex:   idx + 1,
  }));
