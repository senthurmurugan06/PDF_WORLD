// ============================================================
// AI Chat - Conversation Engine
// ============================================================

import type {
  AiChatConversation,
  ChatMessage,
  IConversationEngine,
} from "@/types/aiChat";

let conversationIdCounter = 0;

function generateConversationId(): string {
  return `conv_${Date.now()}_${++conversationIdCounter}`;
}

let messageIdCounter = 0;

function generateMessageId(): string {
  return `msg_${Date.now()}_${++messageIdCounter}`;
}

export function createConversationEngine(): IConversationEngine {
  const createConversation = (documentId: string): AiChatConversation => {
    return {
      id: generateConversationId(),
      title: "New Conversation",
      documentId,
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: true,
    };
  };

  const addMessage = (
    conversation: AiChatConversation,
    message: ChatMessage
  ): AiChatConversation => {
    const newMessage: ChatMessage = {
      ...message,
      id: message.id || generateMessageId(),
      timestamp: message.timestamp || new Date(),
    };

    return {
      ...conversation,
      messages: [...conversation.messages, newMessage],
      updatedAt: new Date(),
    };
  };

  const getConversationHistory = (
    conversation: AiChatConversation,
    maxTokens: number
  ): ChatMessage[] => {
    const messages = conversation.messages;
    let totalTokens = 0;
    const result: ChatMessage[] = [];

    // Start from most recent and work backwards
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      const msgTokens = estimateTokens(msg.content);

      if (totalTokens + msgTokens > maxTokens) break;

      result.unshift(msg);
      totalTokens += msgTokens;
    }

    return result;
  };

  const generateTitle = (messages: ChatMessage[]): string => {
    const userMessages = messages.filter((m) => m.role === "user");
    if (userMessages.length === 0) return "New Conversation";

    const firstQuestion = userMessages[0].content;

    // Take first 50 chars as title
    if (firstQuestion.length <= 50) {
      return firstQuestion;
    }
    return firstQuestion.substring(0, 47) + "...";
  };

  return {
    createConversation,
    addMessage,
    getConversationHistory,
    generateTitle,
  };
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export { generateMessageId };
