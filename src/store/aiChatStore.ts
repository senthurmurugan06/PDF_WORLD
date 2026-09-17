// ============================================================
// AI Chat with PDF - Zustand Store
// ============================================================

import { create } from "zustand";
import type {
  AiChatDocument,
  AiChatConversation,
  ChatMessage,
  AiChatSettings,
  AiChatStatus,
  Citation,
  SearchResult,
  ChatSuggestion,
} from "@/types/aiChat";
import { DEFAULT_CHAT_SETTINGS, DEFAULT_SUGGESTIONS } from "@/types/aiChat";

export interface AiChatState {
  // Document
  document: AiChatDocument | null;
  status: AiChatStatus;
  error: string | null;
  progress: { phase: string; current: number; total: number; message: string } | null;

  // Chat
  conversations: AiChatConversation[];
  activeConversation: AiChatConversation | null;
  messages: ChatMessage[];
  isStreaming: boolean;
  streamingMessageId: string | null;

  // Search
  searchResults: SearchResult[];

  // Settings
  settings: AiChatSettings;

  // UI
  suggestedQuestions: ChatSuggestion[];
  selectedCitation: Citation | null;

  // Actions
  setStatus: (status: AiChatStatus) => void;
  setError: (error: string | null) => void;
  setProgress: (progress: { phase: string; current: number; total: number; message: string } | null) => void;
  setDocument: (doc: AiChatDocument | null) => void;
  setConversations: (conversations: AiChatConversation[]) => void;
  setActiveConversation: (conversation: AiChatConversation | null) => void;
  setMessages: (messages: ChatMessage[]) => void;
  addMessage: (message: ChatMessage) => void;
  updateMessage: (id: string, updates: Partial<ChatMessage>) => void;
  setIsStreaming: (streaming: boolean) => void;
  setStreamingMessageId: (id: string | null) => void;
  setSearchResults: (results: SearchResult[]) => void;
  updateSettings: (settings: Partial<AiChatSettings>) => void;
  setSelectedCitation: (citation: Citation | null) => void;
  reset: () => void;
}

const initialState = {
  document: null,
  status: "idle" as AiChatStatus,
  error: null,
  progress: null,
  conversations: [],
  activeConversation: null,
  messages: [],
  isStreaming: false,
  streamingMessageId: null,
  searchResults: [],
  settings: { ...DEFAULT_CHAT_SETTINGS },
  suggestedQuestions: DEFAULT_SUGGESTIONS,
  selectedCitation: null,
};

export const useAiChatStore = create<AiChatState>((set) => ({
  ...initialState,

  setStatus: (status) => set({ status }),
  setError: (error) => set({ error, status: error ? "error" : "idle" }),
  setProgress: (progress) => set({ progress }),
  setDocument: (document) => set({ document }),
  setConversations: (conversations) => set({ conversations }),
  setActiveConversation: (activeConversation) => set({ activeConversation }),
  setMessages: (messages) => set({ messages }),

  addMessage: (message) =>
    set((state) => ({
      messages: [...state.messages, message],
    })),

  updateMessage: (id, updates) =>
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === id ? { ...m, ...updates } : m
      ),
    })),

  setIsStreaming: (isStreaming) => set({ isStreaming }),
  setStreamingMessageId: (streamingMessageId) => set({ streamingMessageId }),
  setSearchResults: (searchResults) => set({ searchResults }),
  updateSettings: (newSettings) =>
    set((state) => ({
      settings: { ...state.settings, ...newSettings },
    })),
  setSelectedCitation: (selectedCitation) => set({ selectedCitation }),

  reset: () => set(initialState),
}));
