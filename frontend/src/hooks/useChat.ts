import { useCallback } from 'react';
import { useChatStore } from '../store/chatStore';
import { useLanguageStore } from '../store/languageStore';

export function useChat() {
  const store = useChatStore();
  const language = useLanguageStore((s) => s.language);

  const handleSend = useCallback(async (message: string) => {
    if (!message.trim()) return;
    if (!store.currentSession) {
      await store.createSession();
    }
    await store.sendMessage(message, language);
  }, [store, language]);

  return { ...store, handleSend };
}
