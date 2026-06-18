import asyncHandler from '../utils/asyncHandler.js';
import { ApiError, sendResponse } from '../utils/apiResponse.js';
import { generateRAGResponse, retrieveRelevantChunks } from '../services/ragService.js';
import { getOpenAI, getGemini, AI_PROVIDER, MODELS } from '../config/ai.js';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import Task from '../models/Task.js';
import logger from '../utils/logger.js';

const agentConfigs = {
  finance: {
    name: 'Finance Agent',
    description: 'Analyze expenses, detect anomalies, and generate financial summaries',
    icon: '💰',
    capabilities: ['Expense Analysis', 'Anomaly Detection', 'Financial Forecasting', 'Invoice Processing'],
  },
  sales: {
    name: 'Sales Agent',
    description: 'Analyze sales trends, suggest improvements, and forecast growth',
    icon: '📈',
    capabilities: ['Sales Trend Analysis', 'Growth Forecasting', 'Pipeline Review', 'Performance Metrics'],
  },
  hr: {
    name: 'HR Agent',
    description: 'Summarize resumes, draft offer letters, and generate HR emails',
    icon: '👥',
    capabilities: ['Resume Analysis', 'Offer Letter Drafting', 'HR Email Generation', 'Onboarding Support'],
  },
  legal: {
    name: 'Legal Agent',
    description: 'Explain contracts, highlight risky clauses, and summarize agreements',
    icon: '⚖️',
    capabilities: ['Contract Analysis', 'Risk Assessment', 'Agreement Summarization', 'Clause Extraction'],
  },
  marketing: {
    name: 'Marketing Agent',
    description: 'Generate blogs, write ad copy, and create social media posts',
    icon: '📣',
    capabilities: ['Blog Writing', 'Ad Copywriting', 'Social Media Content', 'Email Campaigns'],
  },
  operations: {
    name: 'Operations Agent',
    description: 'Suggest workflow optimizations, track pending actions, and recommend automations',
    icon: '⚙️',
    capabilities: ['Workflow Optimization', 'Process Analysis', 'Automation Recommendations', 'Resource Planning'],
  },
};

// @GET /api/agents
export const listAgents = asyncHandler(async (req, res) => {
  sendResponse(res, 200, agentConfigs);
});

// @POST /api/agents/:agentType/execute
export const executeAgent = asyncHandler(async (req, res) => {
  const { agentType } = req.params;
  const { task, documentIds, parameters = {} } = req.body;

  if (!agentConfigs[agentType]) {
    throw new ApiError(400, `Unknown agent type: ${agentType}`);
  }

  if (!task) throw new ApiError(400, 'Task description is required.');

  const orgId = req.user.organization._id;

  // Retrieve relevant documents
  let context = [];
  if (documentIds?.length || agentType !== 'marketing') {
    context = await retrieveRelevantChunks(task, orgId, documentIds, 8);
  }

  // Build agent-specific prompt
  const agentPrompts = {
    finance: `You are an expert financial analyst. ${
      parameters.analysisType === 'anomaly'
        ? 'Focus on detecting unusual patterns, discrepancies, or potential fraud indicators.'
        : parameters.analysisType === 'forecast'
        ? 'Provide detailed financial forecasts with trend analysis and projections.'
        : 'Provide comprehensive financial analysis with specific metrics and recommendations.'
    }`,

    sales: `You are an expert sales strategist. ${
      parameters.analysisType === 'forecast'
        ? 'Focus on revenue forecasting, pipeline analysis, and growth projections.'
        : 'Analyze sales performance and provide actionable improvement strategies.'
    }`,

    hr: `You are an expert HR professional. ${
      parameters.taskType === 'resume'
        ? 'Provide detailed resume analysis with strengths, weaknesses, and fit assessment.'
        : parameters.taskType === 'offer_letter'
        ? 'Draft a professional, legally sound offer letter with all standard clauses.'
        : 'Provide professional HR guidance and create appropriate communications.'
    }`,

    legal: `You are an expert legal document analyst. Carefully review the provided content and:
- Identify key obligations, rights, and restrictions
- Highlight potentially risky or unfavorable clauses
- Explain complex legal terms in plain language
- Note any missing standard clauses
IMPORTANT: This analysis is for informational purposes only and does not constitute legal advice.`,

    marketing: `You are an expert marketing copywriter and strategist. Create compelling, ${
      parameters.tone || 'professional'
    } content that:
- Engages the target audience
- Has a clear value proposition
- Includes strong calls-to-action
- Is SEO-optimized when applicable`,

    operations: `You are an expert operations consultant. Analyze the provided information and:
- Identify inefficiencies and bottlenecks
- Suggest specific, implementable improvements
- Recommend automation opportunities
- Provide prioritized action items with expected impact`,
  };

  const response = await generateRAGResponse({
    query: task,
    context,
    agentType,
    systemPromptOverride: agentPrompts[agentType],
  });

  // Update token usage
  await User.findByIdAndUpdate(req.user._id, {
    $inc: { aiTokensUsed: response.tokensUsed || 0 },
  });
  await Organization.findByIdAndUpdate(orgId, {
    $inc: { aiTokensUsed: response.tokensUsed || 0 },
  });

  sendResponse(res, 200, {
    agentType,
    agentName: agentConfigs[agentType].name,
    result: response.content,
    citations: response.citations,
    tokensUsed: response.tokensUsed,
    model: response.model,
  });
});

// @POST /api/agents/email-generator
export const generateEmail = asyncHandler(async (req, res) => {
  const {
    type = 'client',
    tone = 'formal',
    recipient,
    subject,
    keyPoints,
    context: emailContext,
  } = req.body;

  const emailTypes = {
    client: 'client communication',
    reminder: 'payment/deadline reminder',
    hr: 'HR communication',
    vendor: 'vendor communication',
    proposal: 'business proposal',
    followup: 'follow-up email',
  };

  const tones = {
    formal: 'formal and professional, using proper business language',
    friendly: 'warm and friendly while remaining professional',
    executive: 'concise and executive-level, high-level summary focused',
    persuasive: 'persuasive and compelling, focused on benefits and outcomes',
  };

  const prompt = `Generate a ${tones[tone] || tones.formal} ${emailTypes[type] || 'business'} email.

${recipient ? `Recipient: ${recipient}` : ''}
${subject ? `Subject: ${subject}` : ''}
${keyPoints ? `Key Points to Include:\n${keyPoints}` : ''}
${emailContext ? `Additional Context:\n${emailContext}` : ''}

Format the response as:
Subject: [email subject line]
---
[email body]`;

  const response = await generateRAGResponse({
    query: prompt,
    context: [],
    agentType: 'general',
    systemPromptOverride: 'You are an expert business communication specialist. Generate professional, well-structured emails that achieve their intended purpose effectively.',
  });

  await User.findByIdAndUpdate(req.user._id, {
    $inc: { aiTokensUsed: response.tokensUsed || 0 },
  });

  sendResponse(res, 200, {
    email: response.content,
    tokensUsed: response.tokensUsed,
  });
});

// @POST /api/agents/meeting-notes
export const processMeetingNotes = asyncHandler(async (req, res) => {
  const { transcript, participants = [] } = req.body;

  if (!transcript) throw new ApiError(400, 'Meeting transcript is required.');

  const prompt = `Analyze the following meeting transcript and provide:

1. **Executive Summary** (2-3 sentences)
2. **Key Discussion Points** (bullet list)
3. **Action Items** (with owner names and deadlines if mentioned)
4. **Decisions Made**
5. **Follow-up Email** (ready to send to participants)
6. **Next Steps**

Meeting Transcript:
${transcript.substring(0, 10000)}

Participants: ${participants.join(', ') || 'Not specified'}`;

  const response = await generateRAGResponse({
    query: prompt,
    context: [],
    agentType: 'operations',
    systemPromptOverride: 'You are an expert meeting facilitator and executive assistant. Extract actionable insights from meeting transcripts.',
  });

  // Extract and create tasks from action items
  const taskMatches = response.content.match(/(?:action item|task|todo):.+/gi) || [];
  const createdTasks = [];

  for (const match of taskMatches.slice(0, 5)) {
    const task = await Task.create({
      title: match.replace(/^(action item|task|todo):\s*/i, '').trim().substring(0, 200),
      createdBy: req.user._id,
      organization: req.user.organization._id,
      source: 'meeting',
      priority: 'medium',
    });
    createdTasks.push(task);
  }

  await User.findByIdAndUpdate(req.user._id, {
    $inc: { aiTokensUsed: response.tokensUsed || 0 },
  });

  sendResponse(res, 200, {
    analysis: response.content,
    tasksCreated: createdTasks.length,
    tasks: createdTasks,
    tokensUsed: response.tokensUsed,
  });
});
