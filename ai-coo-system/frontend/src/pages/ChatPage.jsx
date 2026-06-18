import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare, Plus, Send, User, Loader2, Brain,
  Trash2, ChevronDown, Sparkles, BookOpen, Copy, Check,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { chatAPI } from '../services/api';
import Button from '../components/ui/Button';

// ── Constants ─────────────────────────────────────────────────────────────────

const AGENT_TYPES = [
  { value: 'general',    label: 'General AI',    icon: '🤖' },
  { value: 'finance',    label: 'Finance Agent', icon: '💰' },
  { value: 'sales',      label: 'Sales Agent',   icon: '📈' },
  { value: 'hr',         label: 'HR Agent',      icon: '👥' },
  { value: 'legal',      label: 'Legal Agent',   icon: '⚖️' },
  { value: 'marketing',  label: 'Marketing',     icon: '📣' },
  { value: 'operations', label: 'Operations',    icon: '⚙️' },
];

const SUGGESTIONS = [
  'Summarize the key points from my latest documents',
  'What are the main payment terms in my contracts?',
  'List all invoices and their due dates',
  'Identify any compliance risks in my documents',
];

// ── Markdown renderer ─────────────────────────────────────────────────────────

const renderMarkdown = (text) =>
  (text || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code class="font-mono text-xs bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded">$1</code>')
    .replace(/^### (.+)$/gm, '<p class="font-semibold text-sm mt-3 mb-1 text-slate-900 dark:text-white">$1</p>')
    .replace(/^## (.+)$/gm,  '<p class="font-semibold text-base mt-4 mb-1 text-slate-900 dark:text-white">$1</p>')
    .replace(/^# (.+)$/gm,   '<p class="font-bold text-lg mt-4 mb-2 text-slate-900 dark:text-white">$1</p>')
    .replace(/^[-*] (.+)$/gm,'<li class="ml-4 list-disc">$1</li>')
    .replace(/^\d+\. (.+)$/gm,'<li class="ml-4 list-decimal">$1</li>')
    .replace(/\n{2,}/g, '<br/><br/>')
    .replace(/\n/g, '<br/>');

// ── MessageBubble ─────────────────────────────────────────────────────────────

function MessageBubble({ message }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const copy = () => {
    navigator.clipboard.writeText(message.content || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`flex gap-3 group ${isUser ? 'flex-row-reverse' : ''}`}
    >
      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-1
        ${isUser
          ? 'bg-gradient-to-br from-primary-400 to-purple-500'
          : 'bg-gradient-to-br from-primary-600 to-indigo-700'}`}>
        {isUser
          ? <User className="w-4 h-4 text-white" />
          : <Brain className="w-4 h-4 text-white" />}
      </div>

      <div className={`flex-1 max-w-[82%] flex flex-col gap-1 ${isUser ? 'items-end' : 'items-start'}`}>
        <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed
          ${isUser
            ? 'bg-primary-600 text-white rounded-tr-sm'
            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-tl-sm border border-slate-100 dark:border-slate-700 shadow-sm'}`}>
          {isUser
            ? <span className="whitespace-pre-wrap">{message.content}</span>
            : <div className="ai-response"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }} />}
        </div>

        {/* Citations */}
        {!isUser && message.citations?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-0.5">
            {message.citations.map((c, i) => (
              <span key={i}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium
                           bg-primary-50 dark:bg-primary-950/30 text-primary-600 dark:text-primary-400
                           border border-primary-100 dark:border-primary-900">
                <BookOpen className="w-2.5 h-2.5" />
                {c.documentName}
              </span>
            ))}
          </div>
        )}

        {/* Copy + tokens */}
        {!isUser && (
          <div className="flex items-center gap-3">
            <button onClick={copy}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded
                         text-slate-400 hover:text-slate-600">
              {copied
                ? <Check className="w-3.5 h-3.5 text-green-500" />
                : <Copy className="w-3.5 h-3.5" />}
            </button>
            {message.tokensUsed > 0 && (
              <span className="text-[10px] text-slate-300 dark:text-slate-600">
                {message.tokensUsed} tokens · {message.model}
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ── TypingIndicator ───────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-600 to-indigo-700
                      flex items-center justify-center flex-shrink-0 mt-1">
        <Brain className="w-4 h-4 text-white" />
      </div>
      <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700
                      rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
        <div className="flex gap-1.5 items-center h-5">
          {[0, 1, 2].map((i) => (
            <motion.div key={i}
              animate={{ y: [0, -5, 0] }}
              transition={{ repeat: Infinity, delay: i * 0.18, duration: 0.7 }}
              className="w-2 h-2 rounded-full bg-primary-400" />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── ChatPage ──────────────────────────────────────────────────────────────────

export default function ChatPage() {
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [input, setInput]                 = useState('');
  const [selectedAgent, setSelectedAgent] = useState('general');
  const [agentDropdown, setAgentDropdown] = useState(false);
  // Local message list — we manage this manually so we control exactly when things appear
  const [localMessages, setLocalMessages] = useState([]);
  const [isSending, setIsSending]         = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef       = useRef(null);
  const qc = useQueryClient();

  // ── Session list ─────────────────────────────────────────────────────────

  const { data: sessionsData, isLoading: sessionsLoading } = useQuery({
    queryKey: ['chat-sessions'],
    queryFn:  () => chatAPI.getSessions().then((r) => r.data.data),
  });

  // ── Load full session when switching ─────────────────────────────────────

  const { data: sessionData, isLoading: sessionLoading } = useQuery({
    queryKey: ['chat-session', activeSessionId],
    queryFn:  () => chatAPI.getSession(activeSessionId).then((r) => r.data.data),
    enabled:  !!activeSessionId,
  });

  // Sync server messages into local state whenever a session loads
  useEffect(() => {
    if (sessionData?.messages) {
      setLocalMessages(sessionData.messages);
    }
  }, [sessionData]);

  // When user switches to a different session, reload messages from cache/server
  useEffect(() => {
    if (!activeSessionId) { setLocalMessages([]); return; }
    const cached = qc.getQueryData(['chat-session', activeSessionId]);
    if (cached?.messages) setLocalMessages(cached.messages);
  }, [activeSessionId, qc]);

  // ── Auto-scroll ───────────────────────────────────────────────────────────

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [localMessages.length, isSending]);

  // ── Send message ──────────────────────────────────────────────────────────

  const handleSend = useCallback(async () => {
    const msg = input.trim();
    if (!msg || isSending) return;

    setInput('');
    setIsSending(true);

    try {
      // Step 1: create session if needed — WAIT for state + query to settle
      let sessionId = activeSessionId;
      if (!sessionId) {
        const { data: createData } = await chatAPI.createSession({ agentType: selectedAgent });
        sessionId = createData.data._id;
        // Update state synchronously via ref pattern so subsequent code sees new value
        setActiveSessionId(sessionId);
        qc.invalidateQueries({ queryKey: ['chat-sessions'] });
      }

      // Step 2: immediately show user message in local state (no waiting for server)
      const tempUserMsg = {
        _id:       `temp-user-${Date.now()}`,
        role:      'user',
        content:   msg,
        createdAt: new Date().toISOString(),
      };
      setLocalMessages((prev) => [...prev, tempUserMsg]);

      // Step 3: call backend — this is where AI waits
      const { data: sendData } = await chatAPI.sendMessage(sessionId, { message: msg });

      // Step 4: replace temp user msg + add real assistant reply from response
      // Backend returns: { data: { message: assistantMsg, sessionId, tokensUsed } }
      const assistantMsg = sendData?.data?.message;

      if (assistantMsg) {
        setLocalMessages((prev) => {
          // Replace temp user msg with nothing (server already has it), add assistant reply
          const withoutTemp = prev.filter((m) => m._id !== tempUserMsg._id);
          // Re-add user msg with real data + assistant reply
          return [
            ...withoutTemp,
            { ...tempUserMsg, _id: `user-${Date.now()}` }, // keep user msg
            assistantMsg,                                    // add assistant reply
          ];
        });
      }

      // Step 5: refresh session cache and sidebar silently
      qc.invalidateQueries({ queryKey: ['chat-session', sessionId] });
      qc.invalidateQueries({ queryKey: ['chat-sessions'] });

    } catch (err) {
      // Remove temp message on error and restore input
      setLocalMessages((prev) => prev.filter((m) => !m._id?.startsWith('temp-')));
      setInput(msg);
      toast.error(err?.response?.data?.message || 'Failed to send message');
    } finally {
      setIsSending(false);
    }
  }, [input, isSending, activeSessionId, selectedAgent, qc]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  // ── Derived ───────────────────────────────────────────────────────────────

  const sessions          = sessionsData?.sessions || [];
  const activeAgentConfig = AGENT_TYPES.find((a) => a.value === selectedAgent);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden">

      {/* ── Sidebar ──────────────────────────────────────────────────────── */}
      <div className="w-72 flex-shrink-0 bg-white dark:bg-surface-900
                      border-r border-slate-200 dark:border-slate-700/50 flex flex-col">

        {/* New chat */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-700/50">
          <Button size="sm" className="w-full" icon={Plus}
            onClick={async () => {
              const { data } = await chatAPI.createSession({ agentType: selectedAgent });
              const sid = data.data._id;
              setActiveSessionId(sid);
              setLocalMessages([]);
              qc.invalidateQueries({ queryKey: ['chat-sessions'] });
            }}>
            New Chat
          </Button>
        </div>

        {/* Agent picker */}
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700/50">
          <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 mb-2">AI Agent</p>
          <div className="relative">
            <button
              onClick={() => setAgentDropdown((v) => !v)}
              className="flex items-center gap-2 w-full px-3 py-2 rounded-lg
                         bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              <span className="text-base">{activeAgentConfig?.icon}</span>
              <span className="flex-1 text-left text-sm font-medium text-slate-700 dark:text-slate-200">
                {activeAgentConfig?.label}
              </span>
              <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${agentDropdown ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {agentDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}
                  className="absolute top-full left-0 right-0 mt-1 z-20 bg-white dark:bg-surface-900
                             rounded-xl border border-slate-200 dark:border-slate-700 shadow-card-lg overflow-hidden"
                >
                  {AGENT_TYPES.map((agent) => (
                    <button key={agent.value}
                      onClick={() => { setSelectedAgent(agent.value); setAgentDropdown(false); }}
                      className={`flex items-center gap-2 w-full px-3 py-2.5 text-sm
                                  hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors
                        ${selectedAgent === agent.value
                          ? 'text-primary-600 dark:text-primary-400 font-medium'
                          : 'text-slate-600 dark:text-slate-300'}`}
                    >
                      <span>{agent.icon}</span>{agent.label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Session list */}
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {sessionsLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 skeleton rounded-lg" />
            ))
          ) : sessions.length === 0 ? (
            <div className="text-center py-8">
              <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-400">No conversations yet</p>
            </div>
          ) : sessions.map((session) => (
            <motion.div key={session._id}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              onClick={() => {
                setActiveSessionId(session._id);
                // Immediately load from cache if available
                const cached = qc.getQueryData(['chat-session', session._id]);
                if (cached?.messages) setLocalMessages(cached.messages);
                else setLocalMessages([]);
              }}
              className={`group flex items-center gap-2 p-3 rounded-lg cursor-pointer transition-colors
                ${activeSessionId === session._id
                  ? 'bg-primary-50 dark:bg-primary-950/30 text-primary-700 dark:text-primary-300'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'}`}
            >
              <span className="text-base flex-shrink-0">
                {AGENT_TYPES.find((a) => a.value === session.agentType)?.icon || '🤖'}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{session.title}</p>
                <p className="text-[10px] text-slate-400">
                  {session.lastMessageAt
                    ? new Date(session.lastMessageAt).toLocaleDateString()
                    : 'Just created'}
                </p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  chatAPI.deleteSession(session._id).then(() => {
                    qc.invalidateQueries({ queryKey: ['chat-sessions'] });
                    if (activeSessionId === session._id) {
                      setActiveSessionId(null);
                      setLocalMessages([]);
                    }
                  });
                }}
                className="opacity-0 group-hover:opacity-100 p-1 rounded flex-shrink-0
                           hover:bg-red-50 dark:hover:bg-red-950/20 text-slate-400 hover:text-red-500 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </div>
      </div>

      {/* ── Main chat area ────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Welcome / empty state */}
        {!activeSessionId ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-primary-500 to-purple-600
                            flex items-center justify-center mb-6 shadow-glow">
              <Brain className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
              How can I help you today?
            </h2>
            <p className="text-sm text-slate-500 mb-8 max-w-md text-center">
              Ask me anything about your documents, get AI-powered insights,
              or use a specialised agent.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
              {SUGGESTIONS.map((s) => (
                <button key={s}
                  onClick={() => { setInput(s); inputRef.current?.focus(); }}
                  className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-700
                             hover:border-primary-300 hover:bg-primary-50 dark:hover:bg-primary-950/20
                             transition-all text-sm text-slate-600 dark:text-slate-300"
                >
                  <Sparkles className="w-4 h-4 text-primary-500 mb-2" />
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Messages */
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
            {sessionLoading && localMessages.length === 0 ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
              </div>
            ) : localMessages.length === 0 ? (
              <div className="text-center py-20 text-slate-400 text-sm">
                Send a message to start the conversation
              </div>
            ) : (
              localMessages.map((msg, i) => (
                <MessageBubble key={msg._id || i} message={msg} />
              ))
            )}

            {/* Typing indicator while AI is thinking */}
            {isSending && <TypingIndicator />}

            <div ref={messagesEndRef} />
          </div>
        )}

        {/* Input bar */}
        <div className="border-t border-slate-200 dark:border-slate-700/50 p-4 bg-white dark:bg-surface-900">
          <div className="flex items-end gap-3 max-w-4xl mx-auto">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isSending}
              placeholder={`Message ${activeAgentConfig?.label}… (Enter to send, Shift+Enter for newline)`}
              rows={1}
              className="input flex-1 resize-none overflow-y-auto disabled:opacity-60"
              style={{ minHeight: '44px', maxHeight: '128px' }}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isSending}
              className="w-11 h-11 rounded-xl bg-primary-600 hover:bg-primary-700
                         disabled:opacity-40 disabled:cursor-not-allowed
                         flex items-center justify-center transition-colors flex-shrink-0"
            >
              {isSending
                ? <Loader2 className="w-4 h-4 text-white animate-spin" />
                : <Send className="w-4 h-4 text-white" />}
            </button>
          </div>
          <p className="text-[10px] text-slate-400 text-center mt-2">
            AI responses may be inaccurate. Always verify important information.
          </p>
        </div>

      </div>
    </div>
  );
}
