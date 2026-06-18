import Document from '../models/Document.js';
import Task from '../models/Task.js';
import Report from '../models/Report.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/apiResponse.js';
import { generateEmbedding, cosineSimilarity } from '../services/embeddingService.js';

// @GET /api/search?q=...&types=documents,tasks,reports
export const globalSearch = asyncHandler(async (req, res) => {
  const { q: query, types = 'documents,tasks,reports', page = 1, limit = 10, semantic = 'false' } = req.query;

  if (!query || query.trim().length < 2) {
    return sendResponse(res, 200, { results: [], total: 0 });
  }

  const orgId = req.user.organization._id;
  const searchTypes = types.split(',');
  const results = {};
  let queryEmbedding = null;

  // Generate embedding for semantic search
  if (semantic === 'true') {
    try {
      queryEmbedding = await generateEmbedding(query);
    } catch (err) {
      // Fall back to keyword search
    }
  }

  // Search documents
  if (searchTypes.includes('documents')) {
    const docFilter = {
      organization: orgId,
      isDeleted: false,
      $or: [
        { $text: { $search: query } },
        { originalName: { $regex: query, $options: 'i' } },
        { tags: { $in: [new RegExp(query, 'i')] } },
      ],
    };

    let docs = await Document.find(docFilter)
      .select('originalName mimeType extension size status tags createdAt uploader')
      .populate('uploader', 'name')
      .limit(parseInt(limit))
      .lean();

    // Semantic search overlay
    if (queryEmbedding && docs.length === 0) {
      const docsWithChunks = await Document.find({
        organization: orgId,
        isDeleted: false,
        status: 'ready',
      })
        .select('originalName mimeType extension size status chunks')
        .limit(50)
        .lean();

      const scored = [];
      for (const doc of docsWithChunks) {
        const maxSimilarity = Math.max(
          ...(doc.chunks || []).map((c) => (c.embedding?.length ? cosineSimilarity(queryEmbedding, c.embedding) : 0))
        );
        if (maxSimilarity > 0.5) {
          scored.push({ ...doc, relevanceScore: maxSimilarity });
        }
      }

      scored.sort((a, b) => b.relevanceScore - a.relevanceScore);
      docs = scored.slice(0, parseInt(limit));
    }

    results.documents = docs;
  }

  // Search tasks
  if (searchTypes.includes('tasks')) {
    results.tasks = await Task.find({
      organization: orgId,
      isDeleted: false,
      $or: [
        { $text: { $search: query } },
        { title: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } },
      ],
    })
      .select('title description status priority dueDate assignedTo')
      .populate('assignedTo', 'name')
      .limit(parseInt(limit))
      .lean();
  }

  // Search reports
  if (searchTypes.includes('reports')) {
    results.reports = await Report.find({
      organization: orgId,
      isArchived: false,
      $or: [
        { title: { $regex: query, $options: 'i' } },
        { 'content.summary': { $regex: query, $options: 'i' } },
      ],
    })
      .select('title type status createdAt period')
      .limit(parseInt(limit))
      .lean();
  }

  const total =
    (results.documents?.length || 0) +
    (results.tasks?.length || 0) +
    (results.reports?.length || 0);

  sendResponse(res, 200, { results, total, query });
});
