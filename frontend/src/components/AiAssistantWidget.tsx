import React, { useEffect, useRef, useState } from 'react';
import { Bot, Globe, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import api from '../api';
import { usePreferences } from '../context/PreferencesContext';

interface ChatMessage {
  sender: 'ai' | 'user';
  text: string;
  meta?: string;
}

const AI_LANGUAGES = [
  { code: 'auto', label: 'Auto (All Languages)' },
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'rw', label: 'Kinyarwanda' },
  { code: 'sw', label: 'Kiswahili' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
  { code: 'de', label: 'Deutsch' },
  { code: 'ar', label: 'العربية' },
  { code: 'zh', label: '中文' },
];

export const AiAssistantWidget: React.FC = () => {
  const { lang, t } = usePreferences();
  const [open, setOpen] = useState(false);
  const [aiLang, setAiLang] = useState<string>(lang);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAiLang(lang);
  }, [lang]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const loadBriefing = async (targetLang = aiLang) => {
    setLoading(true);
    try {
      const { data } = await api.post('/ai/guide', { lang: targetLang, history: [] });
      setMessages([{ sender: 'ai', text: data.answer, meta: data.engine }]);
    } catch {
      setMessages([{ sender: 'ai', text: t('aiGuideSubtitle') }]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && messages.length === 0) {
      loadBriefing(aiLang);
    }
  }, [open]);

  const ask = async (textToAsk: string) => {
    const trimmed = textToAsk.trim();
    if (!trimmed) return;
    const nextHistory = [...messages, { sender: 'user' as const, text: trimmed }];
    setMessages(nextHistory);
    setQuestion('');
    setLoading(true);
    try {
      const { data } = await api.post('/ai/guide', {
        lang: aiLang,
        question: trimmed,
        history: nextHistory.slice(-8).map((m) => ({ sender: m.sender, text: m.text })),
      });
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: data.answer,
          meta: data.topic ? `${data.engine} • ${data.topic}` : data.engine,
        },
      ]);
    } catch {
      setMessages((prev) => [...prev, { sender: 'ai', text: 'AI Guide temporarily unavailable.' }]);
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    t('aiQuick1'),
    'End-to-end flow step by step',
    t('aiQuick2'),
    t('aiQuick3'),
    'Live system status',
    'Defense Q&A & limitations',
  ];

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="px-4 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-cyan-600 text-white font-semibold text-sm shadow-2xl shadow-indigo-600/30 hover:scale-105 transition flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4 animate-pulse" />
          <span>{t('aiAskBtn')}</span>
        </button>
      ) : (
        <div className="w-[355px] sm:w-[430px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[600px]">
          {/* Header */}
          <div className="p-4 bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-cyan-600 text-white space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold">{t('aiGuideTitle')}</div>
                  <div className="text-[11px] text-white/85">{t('aiGuideSubtitle')}</div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => { setMessages([]); loadBriefing(aiLang); }}
                  title="New Discussion"
                  className="p-1.5 rounded-lg hover:bg-white/20"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-white/20">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* AI Language Selector (All Languages) */}
            <div className="flex items-center justify-between gap-2 bg-black/20 rounded-xl px-2.5 py-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white/90">
                <Globe className="w-3.5 h-3.5" /> AI Language:
              </span>
              <select
                value={aiLang}
                onChange={(e) => {
                  setAiLang(e.target.value);
                  loadBriefing(e.target.value);
                }}
                className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer border-0 p-0 text-[11px]"
              >
                {AI_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-slate-900 text-white">
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Conversation History */}
          <div ref={scrollRef} className="p-4 flex-1 overflow-y-auto space-y-3 bg-slate-50 dark:bg-slate-950/60 min-h-[250px]">
            {messages.map((m, i) => (
              <div key={i} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`p-3 rounded-2xl text-xs leading-relaxed whitespace-pre-line max-w-[90%] ${
                    m.sender === 'ai'
                      ? 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                      : 'bg-indigo-600 text-white'
                  }`}
                >
                  {m.text}
                </div>
                {m.meta && (
                  <span className="text-[10px] text-slate-400 mt-1 px-1">{m.meta}</span>
                )}
              </div>
            ))}
            {loading && <div className="text-xs text-slate-400 italic">TOMIC AI is thinking...</div>}
          </div>

          {/* Discussion Starters */}
          <div className="px-3 pt-2 pb-1.5 flex flex-wrap gap-1.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => ask(qp)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900 font-medium transition"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(question);
            }}
            className="p-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t('aiPlaceholder')}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
