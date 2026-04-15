import { useCallback } from 'react';
import { useChatStore } from '../store/chatStore';
import { useLanguageStore } from '../store/languageStore';

export function useChat() {
  const store = useChatStore();
  const language = useLanguageStore((s) => s.language);

  const handleSend = useCallback(async (message: string) => {
    if (!message.trim()) return;
    try {
      if (!useChatStore.getState().currentSession) {
        await useChatStore.getState().createSession();
      }
      await useChatStore.getState().sendMessage(message, language);
    } catch {
      // Error handled inside store
    }
  }, [language]);

  const handleRetry = useCallback(async () => {
    try {
      await useChatStore.getState().retryLastMessage(language);
    } catch {
      // Error handled inside store
    }
  }, [language]);

  const handleSendWithDocument = useCallback(async (file: File, message: string) => {
    try {
      if (!useChatStore.getState().currentSession) {
        await useChatStore.getState().createSession();
      }
      await useChatStore.getState().sendMessageWithDocument(file, message, language);
    } catch {
      // Error handled inside store
    }
  }, [language]);

  const handleCaseAnalysis = useCallback(async (file: File, message: string) => {
    try {
      if (!useChatStore.getState().currentSession) {
        await useChatStore.getState().createSession();
      }
      await useChatStore.getState().sendCaseAnalysis(file, message, language);
    } catch {
      // Error handled inside store
    }
  }, [language]);

  const handleRegenerate = useCallback(async (userMsgIndex: number) => {
    try {
      await useChatStore.getState().regenerateResponse(userMsgIndex, language);
    } catch {
      // Error handled inside store
    }
  }, [language]);

  return { ...store, handleSend, handleSendWithDocument, handleCaseAnalysis, handleRetry, handleRegenerate };
}
