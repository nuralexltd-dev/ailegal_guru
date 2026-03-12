import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Send, User, Sparkles, MessageSquare, Plus, Clock,
  Scale, ArrowDown, X, Maximize2, Minimize2, Copy, Check,
  Shield, Gavel, BookOpen,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useChat } from '../hooks/useChat';
import VoiceBot from '../components/chat/VoiceBot';
import { getChatSessions } from '../services/api';
import type { ChatSession, ChatMessage as ChatMsg, ReferencedSection } from '../types';

/* ── Parse legal metadata from response text ── */
interface ParsedContent {
  body: string;
  disclaimer: string;
  badges: { label: string; value: string; variant: 'green' | 'red' | 'blue' | 'gray' }[];
}

function parseLegalContent(text: string): ParsedContent {
  const badges: ParsedContent['badges'] = [];
  let body = text;
  let disclaimer = '';

  // Extract disclaimer line (English + Hindi + other Indian languages)
  const disclaimerMatch = body.match(/[⚖️]\s*.+$/m) || body.match(/^.*(?:AI-generated|AI-जनित|कानूनी सलाह नहीं|legal advice).*$/mi);
  if (disclaimerMatch) {
    disclaimer = disclaimerMatch[0].trim();
    body = body.replace(disclaimerMatch[0], '').trim();
  }

  // Extract bailability — broad patterns for all languages
  // Matches: "Bail: Yes", "बेल: यह बेल योग्य है।", "Bailability: Yes", bullet "- **बेल**: ..." etc.
  const bailPatterns = [
    /[-•*]*\s*\*?\*?(?:Bail(?:ability)?)\*?\*?\s*[:：]\s*(.+)/i,
    /[-•*]*\s*\*?\*?(?:बेल|ज़मानत|जमानत)\*?\*?\s*[:：]\s*(.+)/i,
    /[-•*]*\s*\*?\*?(?:బెయిల్|জামিন|ಜಾಮೀನು|ജാമ്യം|ﺿﻤﺎﻧﺖ|ਜ਼ਮਾਨਤ|જામીન|பிணை)\*?\*?\s*[:：]\s*(.+)/i,
  ];
  for (const pat of bailPatterns) {
    const m = body.match(pat);
    if (m) {
      const val = m[1].trim();
      const isYes = /yes|bailable|योग्य|जमानती|ज़मानती|হ্যাঁ|জামিনযোগ্য|అవును|ಹೌದು|ஆம்|હા|ਹਾਂ|ହଁ|ہاں/i.test(val)
        && !/non|गैर|না|নয়|కాదు|ಅಲ್ಲ|இல்லை|નહીં|ਨਹੀਂ|ନୁହେଁ|نہیں/i.test(val);
      badges.push({ label: 'Bail', value: isYes ? 'Bailable' : 'Non-Bailable', variant: isYes ? 'green' : 'red' });
      body = body.replace(m[0], '').trim();
      break;
    }
  }

  // Extract cognizability — broad patterns
  const cogPatterns = [
    /[-•*]*\s*\*?\*?(?:Cogniz(?:ability|able)?)\*?\*?\s*[:：]\s*(.+)/i,
    /[-•*]*\s*\*?\*?(?:कॉग्निज़ेबल|संज्ञेय)\*?\*?\s*[:：]\s*(.+)/i,
    /[-•*]*\s*\*?\*?(?:కాగ్నిజబుల్|আমলযোগ্য|ಕಾಗ್ನಿಜಬಲ್|കോഗ്നിസബിൾ|قابل سماعت|ਕੋਗਨਿਜ਼ੇਬਲ|કોગ્નિઝેબલ|அறியத்தக்க)\*?\*?\s*[:：]\s*(.+)/i,
  ];
  for (const pat of cogPatterns) {
    const m = body.match(pat);
    if (m) {
      const val = m[1].trim();
      const isYes = /yes|हां|হ্যাঁ|అవును|ಹೌದು|ஆம்|હા|ਹਾਂ|ହଁ|ہاں/i.test(val)
        && !/no|नहीं|না|না|కాదు|ಅಲ್ಲ|இல்லை|નહીં|ਨਹੀਂ|ନୁହେଁ|نہیں|गैर|non/i.test(val);
      badges.push({ label: 'Cognizable', value: isYes ? 'Yes' : 'No', variant: isYes ? 'blue' : 'gray' });
      body = body.replace(m[0], '').trim();
      break;
    }
  }

  // Clean up stray empty list items and excessive whitespace
  body = body
    .replace(/^[-•*]\s*$/gm, '')          // empty list items
    .replace(/^\s*\n/gm, '\n')            // blank lines with whitespace
    .replace(/\n{3,}/g, '\n\n')           // collapse 3+ newlines to 2
    .replace(/(<br\s*\/?>){3,}/gi, '<br/><br/>') // collapse excessive br tags
    .trim();

  return { body, disclaimer, badges };
}

/* ── Markdown renderer ── */
function renderMarkdown(text: string) {
  // Pre-clean: collapse blank lines between list items, and reduce excess newlines
  let cleaned = text
    .replace(/\n{3,}/g, '\n\n')
    // Remove blank lines between consecutive list items (- item\n\n- item → - item\n- item)
    .replace(/(^[-•] .+)\n\n([-•] )/gm, '$1\n$2')
    .replace(/(^\d+\. .+)\n\n(\d+\. )/gm, '$1\n$2')
    .trim();

  const html = cleaned
    .replace(/^#### (.+)$/gm, '<h4 class="chat-h4">$1</h4>')
    .replace(/^### (.+)$/gm, '<h3 class="chat-h3">$1</h3>')
    .replace(/^## (.+)$/gm, '<h3 class="chat-h3">$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^---$/gm, '<hr class="chat-hr"/>')
    .replace(/^[-•] (.+)$/gm, '<li>$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li>$2</li>')
    .replace(/((?:<li>.*<\/li>\n?)+)/g, '<ul class="chat-ul">$1</ul>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br/>')
    // Post-clean: remove empty paragraphs and consecutive breaks
    .replace(/<p>\s*<\/p>/g, '')
    .replace(/(<br\s*\/?>){2,}/g, '<br/>')
    .replace(/<p><br\s*\/?>/g, '<p>')
    .replace(/<br\s*\/?><\/p>/g, '</p>')
    // Clean breaks inside/around lists
    .replace(/<br\s*\/?><ul/g, '<ul')
    .replace(/<\/ul><br\s*\/?>/g, '</ul>');

  return `<p>${html}</p>`;
}

/* ── Typewriter hook ── */
function useTypewriter(text: string, enabled: boolean, speed = 8) {
  const [displayed, setDisplayed] = useState(enabled ? '' : text);
  const [done, setDone] = useState(!enabled);

  useEffect(() => {
    if (!enabled) { setDisplayed(text); setDone(true); return; }
    setDisplayed(''); setDone(false);
    let i = 0;
    const id = setInterval(() => {
      i += 3;
      setDisplayed(text.slice(0, i));
      if (i >= text.length) { clearInterval(id); setDone(true); }
    }, speed);
    return () => clearInterval(id);
  }, [text, enabled, speed]);

  return { displayed, done };
}

/* ── Badge component ── */
function Badge({ label, value, variant }: { label: string; value: string; variant: 'green' | 'red' | 'blue' | 'gray' }) {
  const colors = {
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    gray: 'bg-gray-50 text-gray-600 border-gray-200',
  };
  return (
    <span className={`inline-flex items-center gap-0.5 px-1.5 py-px text-[10px] font-semibold rounded border ${colors[variant]}`}>
      <span className="opacity-60">{label}:</span> {value}
    </span>
  );
}

/* ── Referenced section chips ── */
function SectionChips({ sections }: { sections: ReferencedSection[] }) {
  if (!sections || sections.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1 mt-2 pt-1.5 border-t border-gray-100">
      <BookOpen className="w-3 h-3 text-gray-400" />
      {sections.map((s, i) => (
        <span
          key={`${s.law_code}-${s.section_number}-${i}`}
          className="inline-flex items-center gap-0.5 px-1.5 py-px text-[10px] font-medium text-amber-700 bg-amber-50 border border-amber-200/60 rounded"
        >
          {s.law_code} § {s.section_number}
        </span>
      ))}
    </div>
  );
}

/* ── Copy button ── */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [text]);

  return (
    <button
      onClick={handleCopy}
      className="inline-flex items-center gap-1 text-[11px] text-gray-400 hover:text-amber-600 transition-colors opacity-0 group-hover:opacity-100"
      title="Copy"
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

/* ── Timestamp ── */
function MessageTime({ date }: { date: string }) {
  if (!date) return null;
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return null;
    return (
      <span className="text-[10px] text-gray-400">
        {d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </span>
    );
  } catch {
    return null;
  }
}

/* ── Message Bubble ── */
function MessageBubble({ msg, index, isLatestAssistant }: { msg: ChatMsg; index: number; isLatestAssistant: boolean }) {
  const { t } = useTranslation(['chat', 'common']);
  const isUser = msg.role === 'user';
  const { displayed, done } = useTypewriter(msg.content, isLatestAssistant && !isUser && msg.id !== 'error');

  const parsed = useMemo(() => {
    if (isUser || msg.id === 'error') return null;
    return parseLegalContent(done ? msg.content : displayed);
  }, [isUser, msg.id, msg.content, displayed, done]);

  return (
    <div
      className={`flex gap-2.5 animate-message-in ${isUser ? 'justify-end' : ''}`}
      style={{ animationDelay: `${Math.min(index * 0.04, 0.3)}s` }}
    >
      {/* Bot avatar */}
      {!isUser && (
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0 mt-1 shadow-sm">
          <Scale className="w-3.5 h-3.5 text-white" />
        </div>
      )}

      {/* Message */}
      <div className={`group max-w-[85%] sm:max-w-[75%]`}>
        <div
          className={`rounded-2xl transition-all ${
            isUser
              ? 'bg-gradient-to-br from-gray-800 to-gray-900 text-white shadow-md rounded-br-md px-3.5 py-2'
              : 'bg-white border border-gray-200/80 shadow-sm rounded-bl-md px-3.5 py-2.5'
          }`}
        >
          {/* Bot header */}
          {!isUser && (
            <div className="flex items-center gap-1.5 mb-1.5">
              <Sparkles className="w-2.5 h-2.5 text-amber-500" />
              <span className="text-[9px] font-bold text-amber-600 uppercase tracking-widest">
                AI Legal Guru
              </span>
            </div>
          )}

          {/* Error state */}
          {msg.id === 'error' ? (
            <div className="flex items-center gap-2 text-sm text-red-500">
              <X className="w-4 h-4 shrink-0" />
              <p>{t('errorMessage')}</p>
            </div>
          ) : isUser ? (
            <p className="text-sm leading-relaxed">{msg.content}</p>
          ) : parsed ? (
            <>
              {/* Main content */}
              <div className="chat-markdown text-[13px] leading-[1.55] text-gray-700">
                <span dangerouslySetInnerHTML={{ __html: renderMarkdown(parsed.body) }} />
                {!done && (
                  <span className="inline-block w-0.5 h-4 bg-amber-500 ml-0.5 animate-pulse align-text-bottom" />
                )}
              </div>

              {/* Legal badges */}
              {done && parsed.badges.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {parsed.badges.map((b) => (
                    <Badge key={b.label} {...b} />
                  ))}
                </div>
              )}

              {/* Referenced sections */}
              {done && msg.referenced_sections && (
                <SectionChips sections={msg.referenced_sections} />
              )}

              {/* Disclaimer */}
              {done && parsed.disclaimer && (
                <p className="text-[10px] text-gray-400 mt-2 pt-1.5 border-t border-gray-100 leading-snug flex items-start gap-1">
                  <Scale className="w-2.5 h-2.5 shrink-0 mt-0.5 opacity-50" />
                  {parsed.disclaimer.replace(/^⚖️?\s*/, '')}
                </p>
              )}
            </>
          ) : (
            <div className="chat-markdown text-[13px] leading-[1.55] text-gray-700">
              <span dangerouslySetInnerHTML={{ __html: renderMarkdown(displayed) }} />
              {!done && (
                <span className="inline-block w-0.5 h-4 bg-amber-500 ml-0.5 animate-pulse align-text-bottom" />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={`flex items-center gap-2 mt-0.5 px-1 ${isUser ? 'justify-end' : 'justify-start'}`}>
          <MessageTime date={msg.created_at} />
          {!isUser && msg.id !== 'error' && done && <CopyButton text={msg.content} />}
        </div>
      </div>

      {/* User avatar */}
      {isUser && (
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center shrink-0 mt-1 shadow-sm">
          <User className="w-3.5 h-3.5 text-white" />
        </div>
      )}
    </div>
  );
}

/* ── Typing indicator ── */
function TypingIndicator() {
  return (
    <div className="flex gap-2.5 animate-message-in">
      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0 shadow-sm animate-glow">
        <Scale className="w-3.5 h-3.5 text-white" />
      </div>
      <div className="bg-white border border-gray-200/80 rounded-2xl rounded-bl-md px-5 py-3 shadow-sm">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 bg-amber-500 rounded-full typing-dot" />
          <span className="w-1.5 h-1.5 bg-amber-400 rounded-full typing-dot" />
          <span className="w-1.5 h-1.5 bg-amber-300 rounded-full typing-dot" />
        </div>
      </div>
    </div>
  );
}

/* ── Chat UI ── */
function ChatUI({ fullscreen, onToggleFullscreen }: { fullscreen: boolean; onToggleFullscreen: () => void }) {
  const { t } = useTranslation(['chat', 'common']);
  const { messages, sending, handleSend, currentSession, createSession, loadSession } = useChat();
  const [input, setInput] = useState('');
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [showSidebar, setShowSidebar] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const latestAssistantId = useRef<string | null>(null);
  const prevMsgCount = useRef(messages.length);

  useEffect(() => {
    if (messages.length > prevMsgCount.current) {
      const last = messages[messages.length - 1];
      if (last?.role === 'assistant') latestAssistantId.current = last.id;
    }
    prevMsgCount.current = messages.length;
  }, [messages]);

  const suggestedQuestions = [
    t('suggestedQuestions.q1'), t('suggestedQuestions.q2'), t('suggestedQuestions.q3'),
    t('suggestedQuestions.q4'), t('suggestedQuestions.q5'), t('suggestedQuestions.q6'),
  ];

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, sending]);
  useEffect(() => { getChatSessions().then(setSessions).catch(() => {}); }, [currentSession]);
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      inputRef.current.style.height = Math.min(inputRef.current.scrollHeight, 120) + 'px';
    }
  }, [input]);

  const onScroll = () => {
    if (!scrollAreaRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current;
    setShowScrollBtn(scrollHeight - scrollTop - clientHeight > 100);
  };

  const scrollToBottom = () => bottomRef.current?.scrollIntoView({ behavior: 'smooth' });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const msg = input;
    setInput('');
    if (inputRef.current) inputRef.current.style.height = 'auto';
    await handleSend(msg);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSubmit(e); }
  };

  const onSuggestionClick = async (q: string) => {
    if (sending) return;
    if (!currentSession) await createSession();
    setInput('');
    await handleSend(q);
  };

  const onNewChat = async () => {
    latestAssistantId.current = null;
    await createSession();
    setShowSidebar(false);
    inputRef.current?.focus();
  };

  const onLoadSession = async (id: string) => {
    latestAssistantId.current = null;
    await loadSession(id);
    setShowSidebar(false);
  };

  return (
    <div className={`flex flex-col ${fullscreen ? 'h-screen p-4 sm:p-6' : 'h-[calc(100vh-10rem)] sm:h-[calc(100vh-12rem)]'}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-amber-400 via-orange-500 to-red-500 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-300/30 animate-gradient">
            <Scale className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-serif font-bold text-gray-900">{t('title')}</h1>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600">
              <Sparkles className="w-3 h-3" /> {t('common:aiGenerated')}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onToggleFullscreen} className="flex items-center gap-1.5 px-2.5 py-2 text-sm font-medium text-gray-600 glass border border-gray-200/60 rounded-xl hover:bg-white/80 transition-all" aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
            {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button onClick={() => setShowSidebar(!showSidebar)} className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-600 glass border border-gray-200/60 rounded-xl hover:bg-white/80 transition-all">
            <Clock className="w-4 h-4" />
            <span className="hidden sm:inline">{t('history')}</span>
          </button>
          <button onClick={onNewChat} className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-gradient-to-r from-gray-800 to-gray-900 rounded-xl hover:from-gray-900 hover:to-black transition-all shadow-md">
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">{t('newChat')}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-1 gap-3 min-h-0">
        {/* Sidebar */}
        {showSidebar && (
          <div className="w-72 shrink-0 bg-white rounded-2xl border border-gray-200/80 shadow-lg p-3 overflow-auto custom-scrollbar animate-slide-in hidden sm:flex flex-col">
            <div className="flex items-center justify-between px-2 mb-3">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">{t('conversations')}</h3>
              <button onClick={() => setShowSidebar(false)} className="text-gray-400 hover:text-gray-600 transition-colors"><X className="w-4 h-4" /></button>
            </div>
            {sessions.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
                <MessageSquare className="w-8 h-8 text-gray-300 mb-2" />
                <p className="text-sm text-gray-400">{t('noConversations')}</p>
              </div>
            ) : (
              <div className="space-y-1">
                {sessions.map((s) => (
                  <button key={s.id} onClick={() => onLoadSession(s.id)} className={`group w-full text-start px-3 py-2.5 rounded-xl text-sm transition-all truncate flex items-center gap-2 ${currentSession?.id === s.id ? 'bg-amber-50 text-amber-800 font-medium border border-amber-200/60' : 'text-gray-600 hover:bg-gray-50'}`}>
                    <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-40" />
                    <span className="truncate">{s.title || t('newChat')}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Chat area */}
        <div className="flex-1 flex flex-col min-w-0">
          <div ref={scrollAreaRef} onScroll={onScroll} className="relative flex-1 overflow-y-auto rounded-2xl border border-gray-200/80 bg-gradient-to-b from-gray-50/50 to-white p-4 sm:p-5 custom-scrollbar">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 animate-fade-in">
                <div className="relative mb-6">
                  <div className="w-20 h-20 bg-gradient-to-br from-amber-50 via-orange-50 to-red-50 rounded-3xl flex items-center justify-center animate-float border border-amber-200/40">
                    <Scale className="w-10 h-10 text-amber-500" />
                  </div>
                  <div className="absolute -top-1 -right-1 w-6 h-6 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center shadow-md">
                    <Sparkles className="w-3 h-3 text-white" />
                  </div>
                </div>
                <h2 className="text-2xl font-serif font-bold text-gray-900 mb-2">{t('askAboutLaw')}</h2>
                <p className="text-gray-500 text-sm mb-8 max-w-md leading-relaxed">{t('helpText')}</p>
                <div className="flex flex-wrap justify-center gap-2 mb-6">
                  {[
                    { icon: Shield, label: '8 Law Codes' },
                    { icon: Gavel, label: '1,239 Sections' },
                    { icon: Sparkles, label: '11 Languages' },
                  ].map(({ icon: Icon, label }) => (
                    <span key={label} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200/60 rounded-full">
                      <Icon className="w-3 h-3" /> {label}
                    </span>
                  ))}
                </div>
                <div className="grid sm:grid-cols-2 gap-2 w-full max-w-xl">
                  {suggestedQuestions.map((q, i) => (
                    <button key={`suggestion-${i}`} onClick={() => onSuggestionClick(q)} className="group text-start p-3 text-sm bg-white border border-gray-200/80 rounded-xl hover:border-amber-300 hover:shadow-md hover:bg-amber-50/30 text-gray-600 transition-all duration-200 animate-message-in" style={{ animationDelay: `${i * 0.06}s` }}>
                      <span className="group-hover:text-amber-700 transition-colors leading-snug">{q}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((m, i) => (
                  <MessageBubble key={`${m.id}-${i}`} msg={m} index={i} isLatestAssistant={m.id === latestAssistantId.current} />
                ))}
                {sending && <TypingIndicator />}
                <div ref={bottomRef} className="h-1" />
              </div>
            )}
            {showScrollBtn && (
              <button onClick={scrollToBottom} className="sticky bottom-3 float-right w-8 h-8 bg-white border border-gray-200 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl hover:bg-gray-50 transition-all animate-fade-in">
                <ArrowDown className="w-4 h-4 text-gray-600" />
              </button>
            )}
          </div>

          <p className="text-[11px] text-gray-400 text-center my-1.5 px-4">{t('common:disclaimer.aiDisclaimer')}</p>

          {/* Input */}
          <form onSubmit={onSubmit} className="relative flex items-end gap-2">
            <div className="flex-1 relative">
              <textarea ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKeyDown} placeholder={t('inputPlaceholder')} disabled={sending} rows={1} className="w-full px-4 py-3 bg-white border border-gray-200/80 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/30 focus:border-amber-400 transition-all disabled:opacity-50 placeholder:text-gray-400 resize-none overflow-hidden shadow-sm" />
            </div>
            <VoiceBot />
            <button type="submit" disabled={!input.trim() || sending} className="bg-gradient-to-br from-amber-500 to-orange-600 text-white px-4 py-3 rounded-xl hover:from-amber-600 hover:to-orange-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg active:scale-95">
              <Send className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ── Page export ── */
export default function ChatPage() {
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFullscreen(false); };
    if (fullscreen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  useEffect(() => {
    document.body.style.overflow = fullscreen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [fullscreen]);

  const toggle = () => setFullscreen((f) => !f);

  if (fullscreen) {
    return (
      <>
        <div className="h-[calc(100vh-12rem)]" />
        {createPortal(
          <div className="fixed inset-0 z-[9999] bg-[#f8f9fa]">
            <ChatUI fullscreen onToggleFullscreen={toggle} />
          </div>,
          document.body,
        )}
      </>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-3 py-3 sm:py-5 sm:px-6 lg:px-8">
      <ChatUI fullscreen={false} onToggleFullscreen={toggle} />
    </div>
  );
}
