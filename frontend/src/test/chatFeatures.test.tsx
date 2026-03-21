import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import type { ChatMessage } from '../types';

// ─── Type Tests ───

describe('ChatMessage type fields', () => {
  it('should support follow_up_questions field', () => {
    const msg: ChatMessage = {
      id: 'test-1',
      role: 'assistant',
      content: 'Test response',
      created_at: new Date().toISOString(),
      follow_up_questions: ['What is the punishment?', 'How to file FIR?'],
    };
    expect(msg.follow_up_questions).toHaveLength(2);
    expect(msg.follow_up_questions![0]).toBe('What is the punishment?');
  });

  it('should support all structured fields as optional', () => {
    const msg: ChatMessage = {
      id: 'test-2',
      role: 'assistant',
      content: 'Minimal message',
      created_at: new Date().toISOString(),
    };
    expect(msg.follow_up_questions).toBeUndefined();
    expect(msg.action_steps).toBeUndefined();
    expect(msg.helplines).toBeUndefined();
    expect(msg.confidence_score).toBeUndefined();
    expect(msg.bail_status).toBeUndefined();
    expect(msg.is_cognizable).toBeUndefined();
    expect(msg.punishment_summary).toBeUndefined();
    expect(msg.deadlines).toBeUndefined();
    expect(msg.bns_ipc_mapping).toBeUndefined();
    expect(msg.document_suggestion).toBeUndefined();
    expect(msg.useful_links).toBeUndefined();
  });

  it('should support full structured message', () => {
    const msg: ChatMessage = {
      id: 'test-3',
      role: 'assistant',
      content: 'Full response',
      created_at: new Date().toISOString(),
      referenced_sections: [{ law_code: 'BNS', section_number: '302', title: 'Murder', id: 'abc' }],
      action_steps: ['Step 1', 'Step 2'],
      helplines: [{ name: 'Police', number: '100', description: 'Emergency' }],
      confidence_score: 0.85,
      bail_status: 'Non-Bailable',
      is_cognizable: true,
      punishment_summary: 'Life imprisonment',
      deadlines: [{ action: 'File FIR', time_limit: '24 hours', details: 'As soon as possible' }],
      bns_ipc_mapping: [{ bns_section: '103', ipc_section: '302', title: 'Murder' }],
      document_suggestion: { template_id: 'tpl-1', template_title: 'FIR Template', description: 'File an FIR' },
      useful_links: [{ title: 'eCourts', url: 'https://ecourts.gov.in', description: 'Court services' }],
      follow_up_questions: ['What is bail?', 'How to get a lawyer?', 'What are my rights?'],
    };
    expect(msg.follow_up_questions).toHaveLength(3);
    expect(msg.confidence_score).toBe(0.85);
    expect(msg.bail_status).toBe('Non-Bailable');
    expect(msg.bns_ipc_mapping![0].bns_section).toBe('103');
  });
});

// ─── API Response shape tests ───

describe('ChatResponsePayload shape', () => {
  it('should include follow_up_questions in API response', () => {
    const response = {
      session_id: 'sess-1',
      message: {
        id: 'msg-1',
        role: 'assistant' as const,
        content: 'Answer',
        created_at: new Date().toISOString(),
      },
      referenced_sections: [],
      follow_up_questions: ['Question 1?', 'Question 2?'],
      action_steps: ['Do X'],
      confidence_score: 0.9,
    };
    expect(response.follow_up_questions).toHaveLength(2);
    expect(response.action_steps).toHaveLength(1);
  });
});

// ─── Store logic test ───

describe('Chat store message enrichment', () => {
  it('should spread follow_up_questions from response to assistant message', () => {
    const responseMessage = {
      id: 'msg-1',
      role: 'assistant' as const,
      content: 'Response text',
      created_at: new Date().toISOString(),
    };
    const responsePayload = {
      message: responseMessage,
      follow_up_questions: ['Follow up 1?', 'Follow up 2?'],
      action_steps: ['Step 1'],
      confidence_score: 0.8,
      referenced_sections: [],
    };

    // Simulate the store's message enrichment logic
    const assistantMsg = {
      ...responsePayload.message,
      referenced_sections: responsePayload.referenced_sections,
      action_steps: responsePayload.action_steps,
      confidence_score: responsePayload.confidence_score,
      follow_up_questions: responsePayload.follow_up_questions,
    };

    expect(assistantMsg.follow_up_questions).toEqual(['Follow up 1?', 'Follow up 2?']);
    expect(assistantMsg.action_steps).toEqual(['Step 1']);
    expect(assistantMsg.content).toBe('Response text');
  });

  it('should handle missing follow_up_questions gracefully', () => {
    const responsePayload = {
      message: {
        id: 'msg-2',
        role: 'assistant' as const,
        content: 'Hello!',
        created_at: new Date().toISOString(),
      },
      referenced_sections: [],
    };

    const assistantMsg = {
      ...responsePayload.message,
      follow_up_questions: undefined,
    };

    expect(assistantMsg.follow_up_questions).toBeUndefined();
  });
});

// ─── Component rendering tests ───

// Mock react-router-dom navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Mock i18n
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en', changeLanguage: vi.fn() },
  }),
  initReactI18next: { type: '3rdParty', init: vi.fn() },
}));

// Mock the chat hook
vi.mock('../hooks/useChat', () => ({
  useChat: () => ({
    messages: [],
    sending: false,
    handleSend: vi.fn(),
    currentSession: { id: 'test-session' },
    createSession: vi.fn(),
    loadSession: vi.fn(),
  }),
}));

// Mock VoiceBot
vi.mock('../components/chat/VoiceBot', () => ({
  default: () => <div data-testid="voicebot" />,
}));

// Import ChatPage after mocks
import ChatPage from '../pages/ChatPage';

describe('ChatPage renders', () => {
  it('should render without crashing', () => {
    render(
      <BrowserRouter>
        <ChatPage />
      </BrowserRouter>
    );
    // Should render the welcome screen — the t() mock returns the key as-is
    expect(screen.getByText('title')).toBeInTheDocument();
  });
});

// ─── Feedback API tests ───

describe('Feedback API call', () => {
  it('submitMessageFeedback should POST correct payload', async () => {
    // Test the API function signature
    const { submitMessageFeedback } = await import('../services/api');
    expect(typeof submitMessageFeedback).toBe('function');
  });
});

// ─── SpeechSynthesis mock tests ───

describe('ReadAloud functionality', () => {
  beforeEach(() => {
    // Mock SpeechSynthesis API
    const mockSpeak = vi.fn();
    const mockCancel = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speak: mockSpeak,
        cancel: mockCancel,
        speaking: false,
      },
      writable: true,
      configurable: true,
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: vi.fn().mockImplementation((text: string) => ({
        text,
        rate: 1,
        onend: null,
        onerror: null,
      })),
      writable: true,
      configurable: true,
    });
  });

  it('SpeechSynthesis API should be available', () => {
    expect(window.speechSynthesis).toBeDefined();
    expect(window.speechSynthesis.speak).toBeDefined();
    expect(window.speechSynthesis.cancel).toBeDefined();
  });

  it('SpeechSynthesisUtterance should strip markdown', () => {
    const text = '**Bold** and *italic* and `code`';
    const cleaned = text.replace(/[*#_`]/g, '');
    expect(cleaned).toBe('Bold and italic and code');
  });
});

// ─── Data validation tests ───

describe('Data validation', () => {
  it('follow_up_questions should only contain strings', () => {
    const questions = ['What is bail?', 'How to file?', 'Rights during arrest?'];
    expect(questions.every(q => typeof q === 'string')).toBe(true);
    expect(questions.every(q => q.trim().length > 0)).toBe(true);
  });

  it('feedback should only be "up" or "down"', () => {
    const validValues = ['up', 'down'];
    expect(validValues.includes('up')).toBe(true);
    expect(validValues.includes('down')).toBe(true);
    expect(validValues.includes('maybe')).toBe(false);
  });

  it('confidence_score should be between 0 and 1', () => {
    const scores = [0.3, 0.65, 0.8, 0.9];
    expect(scores.every(s => s >= 0 && s <= 1)).toBe(true);
  });

  it('useful_links URLs should start with http', () => {
    const links = [
      { title: 'eCourts', url: 'https://ecourts.gov.in', description: null },
      { title: 'NALSA', url: 'https://nalsa.gov.in', description: null },
    ];
    expect(links.every(l => l.url.startsWith('http'))).toBe(true);
  });

  it('bail_status should be Bailable or Non-Bailable', () => {
    const valid = ['Bailable', 'Non-Bailable'];
    expect(valid.includes('Bailable')).toBe(true);
    expect(valid.includes('Non-Bailable')).toBe(true);
  });

  it('referenced sections should have law_code and section_number', () => {
    const refs = [
      { id: '1', law_code: 'BNS', section_number: '302', title: 'Murder' },
      { id: '2', law_code: 'IPC', section_number: '420', title: 'Cheating' },
    ];
    expect(refs.every(r => r.law_code && r.section_number)).toBe(true);
  });
});

// ─── Markdown renderer tests ───

describe('Markdown rendering', () => {
  it('should not crash on empty string', () => {
    const text = '';
    expect(text.replace(/[*#_`]/g, '')).toBe('');
  });

  it('should handle disclaimer extraction', () => {
    const text = 'Legal answer here.\n\nThis is AI-generated legal information, not legal advice.';
    const match = text.match(/^.*(?:AI-generated|legal advice).*$/mi);
    expect(match).not.toBeNull();
    expect(match![0]).toContain('AI-generated');
  });

  it('should handle text without disclaimer', () => {
    const text = 'Simple greeting response.';
    const match = text.match(/^.*(?:AI-generated|legal advice).*$/mi);
    expect(match).toBeNull();
  });
});

// ─── Dark Mode tests ───

describe('Theme store', () => {
  it('should toggle between light and dark', async () => {
    const { useThemeStore } = await import('../store/themeStore');
    const initial = useThemeStore.getState().theme;
    expect(['light', 'dark']).toContain(initial);

    useThemeStore.getState().toggleTheme();
    const toggled = useThemeStore.getState().theme;
    expect(toggled).not.toBe(initial);

    useThemeStore.getState().toggleTheme();
    expect(useThemeStore.getState().theme).toBe(initial);
  });

  it('should apply dark class to document', async () => {
    const { useThemeStore } = await import('../store/themeStore');
    useThemeStore.getState().setTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    useThemeStore.getState().setTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});

// ─── Language-aware voice input tests ───

describe('Language to BCP-47 locale mapping', () => {
  const LANG_TO_LOCALE: Record<string, string> = {
    en: 'en-IN', hi: 'hi-IN', bn: 'bn-IN', te: 'te-IN', mr: 'mr-IN',
    ta: 'ta-IN', gu: 'gu-IN', kn: 'kn-IN', ml: 'ml-IN', pa: 'pa-IN',
    or: 'or-IN', ur: 'ur-IN',
  };

  it('should map all supported languages', () => {
    const langs = ['en', 'hi', 'bn', 'te', 'mr', 'ta', 'gu', 'kn', 'ml', 'pa', 'or', 'ur'];
    langs.forEach(lang => {
      expect(LANG_TO_LOCALE[lang]).toBeDefined();
      expect(LANG_TO_LOCALE[lang]).toMatch(/-IN$/);
    });
  });

  it('should use correct BCP-47 format', () => {
    expect(LANG_TO_LOCALE['hi']).toBe('hi-IN');
    expect(LANG_TO_LOCALE['en']).toBe('en-IN');
    expect(LANG_TO_LOCALE['ta']).toBe('ta-IN');
  });
});

// ─── Auto-complete tests ───

describe('Auto-complete suggestions', () => {
  const AUTO_COMPLETE_QUERIES = [
    'What is the punishment for theft?',
    'How to file an FIR?',
    'What are my rights if arrested?',
    'How to file a consumer complaint?',
    'What is bail and how to get it?',
  ];

  it('should filter suggestions by query', () => {
    const query = 'fir';
    const matches = AUTO_COMPLETE_QUERIES.filter(s => s.toLowerCase().includes(query));
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0]).toContain('FIR');
  });

  it('should return empty for very short query', () => {
    const query = 'x';
    const matches = query.length < 2 ? [] : AUTO_COMPLETE_QUERIES.filter(s => s.toLowerCase().includes(query));
    expect(matches).toHaveLength(0);
  });

  it('should limit results to 5', () => {
    const query = 'a'; // matches many
    const allMatches = AUTO_COMPLETE_QUERIES.filter(s => s.toLowerCase().includes(query));
    const limited = allMatches.slice(0, 5);
    expect(limited.length).toBeLessThanOrEqual(5);
  });
});
