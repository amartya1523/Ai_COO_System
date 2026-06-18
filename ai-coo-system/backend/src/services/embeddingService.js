import { getOpenAI, getGemini, AI_PROVIDER, MODELS, isAIConfigured } from '../config/ai.js';
import logger from '../utils/logger.js';

/**
 * Generate embedding for a single text string.
 * Returns [] when AI is not configured (documents still save, just not vector-searchable).
 */
export const generateEmbedding = async (text) => {
  if (!isAIConfigured()) return [];

  try {
    if (AI_PROVIDER === 'openai') {
      const openai = getOpenAI();
      const response = await openai.embeddings.create({
        model: MODELS.openai.embedding,
        input: text.substring(0, 8000),
      });
      return response.data[0].embedding;
    }

    if (AI_PROVIDER === 'gemini') {
      const genAI = getGemini();
      const model = genAI.getGenerativeModel({ model: MODELS.gemini.embedding });
      const result = await model.embedContent(text.substring(0, 2000));
      return result.embedding.values;
    }

    return [];
  } catch (error) {
    logger.error(`Embedding generation failed: ${error.message}`);
    return []; // never throw — just skip embedding
  }
};

/**
 * Generate embeddings for multiple text chunks in batches.
 * Returns chunks with empty embeddings when AI not configured.
 */
export const generateBatchEmbeddings = async (chunks, batchSize = 20) => {
  if (!isAIConfigured()) {
    logger.debug('Skipping embeddings — AI not configured');
    return chunks.map((c) => ({ ...c, embedding: [] }));
  }

  const results = [];

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);

    try {
      if (AI_PROVIDER === 'openai') {
        const openai = getOpenAI();
        const response = await openai.embeddings.create({
          model: MODELS.openai.embedding,
          input: batch.map((c) => c.content.substring(0, 8000)),
        });
        batch.forEach((chunk, idx) => {
          results.push({ ...chunk, embedding: response.data[idx].embedding });
        });
      } else {
        // Gemini: one at a time
        for (const chunk of batch) {
          const embedding = await generateEmbedding(chunk.content);
          results.push({ ...chunk, embedding });
        }
      }

      logger.info(`Embeddings batch ${Math.floor(i / batchSize) + 1} done`);
    } catch (error) {
      logger.error(`Batch embedding failed at index ${i}: ${error.message}`);
      batch.forEach((chunk) => results.push({ ...chunk, embedding: [] }));
    }

    // Rate-limit pause between batches
    if (i + batchSize < chunks.length) {
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  return results;
};

/**
 * Cosine similarity between two vectors (0–1).
 */
export const cosineSimilarity = (vecA, vecB) => {
  if (!vecA?.length || !vecB?.length || vecA.length !== vecB.length) return 0;

  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot   += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
};
