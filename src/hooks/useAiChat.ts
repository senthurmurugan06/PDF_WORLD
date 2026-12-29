// ============================================================
// AI Chat with PDF - Main Hook
// ============================================================

import { useCallback, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { useAiChatStore } from "@/store/aiChatStore";
import { createPdfChatEngine } from "@/lib/aiChatPdfEngine";
import { formatAiUnknownError, isKeylessProvider } from "@/lib/aiProviderHttp";
import type {
  AiChatDocument,
  ChatMessage,
  DocumentChunk,
  Citation,
} from "@/types/aiChat";

let messageIdCounter = 0;
function nextMessageId(): string {
  return `msg_${Date.now()}_${++messageIdCounter}`;
}

const engine = createPdfChatEngine();

export function useAiChat() {
  const store = useAiChatStore(
    useShallow((s) => ({
      document: s.document,
      status: s.status,
      error: s.error,
      progress: s.progress,
      conversations: s.conversations,
      activeConversation: s.activeConversation,
      messages: s.messages,
      isStreaming: s.isStreaming,
      streamingMessageId: s.streamingMessageId,
      searchResults: s.searchResults,
      settings: s.settings,
      suggestedQuestions: s.suggestedQuestions,
      selectedCitation: s.selectedCitation,
      setStatus: s.setStatus,
      setError: s.setError,
      setProgress: s.setProgress,
      setDocument: s.setDocument,
      setConversations: s.setConversations,
      setActiveConversation: s.setActiveConversation,
      setMessages: s.setMessages,
      addMessage: s.addMessage,
      updateMessage: s.updateMessage,
      setIsStreaming: s.setIsStreaming,
      setStreamingMessageId: s.setStreamingMessageId,
      setSearchResults: s.setSearchResults,
      updateSettings: s.updateSettings,
      setSelectedCitation: s.setSelectedCitation,
      reset: s.reset,
    }))
  );

  const chunksRef = useRef<DocumentChunk[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const loadPdf = useCallback(
    async (file: File) => {
      try {
        store.setStatus("loading");
        store.setError(null);

        const metadata = await engine.loadPdf(file);

        const doc: AiChatDocument = {
          id: crypto.randomUUID(),
          name: file.name,
          size: file.size,
          pageCount: metadata.pageCount,
          status: "loaded",
          metadata,
          chunks: [],
          searchIndex: { chunks: [], tfidf: new Map(), documentFrequency: new Map(), totalDocuments: 0 },
          createdAt: new Date(),
        };

        store.setDocument(doc);
        // A new document starts a fresh conversation: previous
        // document's messages must not leak into this session.
        store.setMessages([]);
        store.setActiveConversation(null);
        store.setStatus("loaded");
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load PDF";
        store.setError(message);
        store.setStatus("error");
      }
    },
    [store.setStatus, store.setError, store.setDocument]
  );

  const processDocument = useCallback(
    async (file: File) => {
      try {
        abortRef.current = new AbortController();
        store.setStatus("extracting");
        store.setError(null);

        const chunks = await engine.extractAndChunk(
          file,
          store.settings,
          (p) => store.setProgress(p)
        );

        chunksRef.current = chunks;

        // Read fresh state: the captured store.document may be the
        // previous document (or null on first load), which would
        // resurrect it over the file just selected.
        const currentDocument = useAiChatStore.getState().document;
        if (currentDocument && currentDocument.name === file.name) {
          store.setDocument({
            ...currentDocument,
            status: "ready",
            chunks,
          });
        }

        // Create initial conversation
        const conversation = {
          id: crypto.randomUUID(),
          title: "New Conversation",
          documentId: useAiChatStore.getState().document?.id || "",
          messages: [],
          createdAt: new Date(),
          updatedAt: new Date(),
          isActive: true,
        };

        store.setActiveConversation(conversation);
        store.setStatus("ready");
        store.setProgress(null);
      } catch (err) {
        if (err instanceof Error && err.message.includes("cancelled")) {
          store.setStatus("idle");
        } else {
          const message = err instanceof Error ? err.message : "Processing failed";
          store.setError(message);
          store.setStatus("error");
        }
        store.setProgress(null);
      }
    },
    [store.settings, store.document, store.setStatus, store.setError, store.setProgress, store.setDocument, store.setActiveConversation]
  );

  const sendMessage = useCallback(
    async (content: string) => {
      // Chunks live on the shared store document: this hook is
      // instantiated per component, so a local ref filled by the
      // workspace instance is empty in the panel instance and
      // sending silently no-opped.
      const chunks =
        useAiChatStore.getState().document?.chunks ?? chunksRef.current;
      if (!store.document || chunks.length === 0) {
        store.setError(
          "Document is still processing. Wait for it to finish loading, then ask again."
        );
        return;
      }
      if (useAiChatStore.getState().isStreaming) return;

      // Add user message
      const userMessage: ChatMessage = {
        id: nextMessageId(),
        role: "user",
        content,
        timestamp: new Date(),
        citations: [],
        isStreaming: false,
        confidence: 0,
      };
      store.addMessage(userMessage);

      const provider = store.settings.provider;
      if (!provider.apiKey && !isKeylessProvider(provider.provider)) {
        store.addMessage({
          id: nextMessageId(),
          role: "assistant",
          content:
            "Please configure your AI provider API key in Settings before asking questions. No answer was generated.",
          timestamp: new Date(),
          citations: [],
          isStreaming: false,
          confidence: 0,
        });
        store.setStatus("ready");
        return;
      }

      // Search for relevant chunks
      store.setStatus("chatting");
      const searchResults = engine.searchChunks(
        content,
        chunks,
        store.settings.maxContextChunks
      );
      store.setSearchResults(searchResults);

      // Build context
      const context = searchResults
        .map((r) => `[Page ${r.chunk.pageNumber}] ${r.chunk.text}`)
        .join("\n\n");

      // Create assistant message placeholder
      const assistantMessageId = nextMessageId();
      const assistantMessage: ChatMessage = {
        id: assistantMessageId,
        role: "assistant",
        content: "",
        timestamp: new Date(),
        citations: [],
        isStreaming: true,
        confidence: 0,
      };
      store.addMessage(assistantMessage);
      store.setIsStreaming(true);
      store.setStreamingMessageId(assistantMessageId);

      let fullResponse = "";

      try {
        for await (const chunk of engine.generateAnswer(
          content,
          context,
          store.messages,
          store.settings.provider
        )) {
          fullResponse += chunk;
          store.updateMessage(assistantMessageId, { content: fullResponse });
        }

        // Extract citations
        const citations = searchResults.length > 0
          ? [{
              id: `cite_${Date.now()}`,
              pageNumber: searchResults[0].chunk.pageNumber,
              textSnippet: searchResults[0].chunk.text.substring(0, 150),
              chunkId: searchResults[0].chunk.id,
              relevanceScore: searchResults[0].score,
              startOffset: -1,
              endOffset: -1,
            } as Citation]
          : [];

        // Generate suggested follow-up questions
        const suggestedQuestions = generateFollowUpQuestions(content, fullResponse);

        if (!fullResponse.trim()) {
          throw new Error(
            "The AI provider returned an empty response. Check your provider settings and try again."
          );
        }

        store.updateMessage(assistantMessageId, {
          isStreaming: false,
          citations,
          confidence: searchResults.length > 0 ? searchResults[0].score : 0.5,
          suggestedQuestions,
        });

        store.setIsStreaming(false);
        store.setStreamingMessageId(null);
        store.setStatus("ready");
      } catch (err) {
        store.updateMessage(assistantMessageId, {
          content: fullResponse || `Error: ${formatAiUnknownError(err, "Generation failed. Please try again.")}`,
          isStreaming: false,
        });
        store.setIsStreaming(false);
        store.setStreamingMessageId(null);
        store.setStatus("ready");
      }
    },
    [store.document, store.messages, store.settings, store.addMessage, store.updateMessage, store.setIsStreaming, store.setStreamingMessageId, store.setStatus, store.setSearchResults]
  );

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    engine.cancel();
    store.setIsStreaming(false);
    store.setStreamingMessageId(null);
    store.setStatus("ready");
  }, [store.setIsStreaming, store.setStreamingMessageId, store.setStatus]);

  const askSuggested = useCallback(
    async (prompt: string) => {
      await sendMessage(prompt);
    },
    [sendMessage]
  );

  const exportChat = useCallback(
    async (format: "txt" | "markdown") => {
      if (!store.activeConversation) return;

      const { createAiChatExportEngine } = await import("@/lib/aiChatExportEngine");
      const exporter = createAiChatExportEngine();
      const result = await exporter.exportConversation(
        { ...store.activeConversation, messages: store.messages },
        format
      );

      if (Array.isArray(result)) {
        for (const { blob, filename } of result) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = filename;
          a.click();
          URL.revokeObjectURL(url);
        }
      }
    },
    [store.activeConversation, store.messages]
  );

  const resetAll = useCallback(() => {
    engine.dispose();
    chunksRef.current = [];
    store.reset();
  }, [store.reset]);

  return {
    ...store,
    loadPdf,
    processDocument,
    sendMessage,
    stopGeneration,
    askSuggested,
    exportChat,
    resetAll,
  };
}

function generateFollowUpQuestions(_question: string, answer: string): string[] {
  const questions: string[] = [];

  if (answer.length > 100) {
    questions.push("Can you explain that in more detail?");
    questions.push("What are the implications of this?");
  }

  questions.push("What else should I know about this topic?");
  questions.push("Are there any related sections in the document?");

  return questions.slice(0, 3);
}
