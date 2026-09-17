// ============================================================
// PDFWorld AI Platform - Chat Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { ChatMessage, ChatRequest, ChatResponse, RAGSource } from '../types';
import { RAGPipeline } from '../rag/RAGPipeline';
import { PromptManager } from '../prompts/PromptManager';

// ============================================================
// Conversation Store
// ============================================================

interface Conversation {
  id: string;
  documentId?: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================
// Chat Service
// ============================================================

export class ChatService {
  private ragPipeline: RAGPipeline;
  private promptManager: PromptManager;
  private conversations: Map<string, Conversation>;

  constructor(ragPipeline: RAGPipeline) {
    this.ragPipeline = ragPipeline;
    this.promptManager = new PromptManager();
    this.conversations = new Map();
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const conversationId = request.conversationId || uuidv4();
    let conversation = this.conversations.get(conversationId);

    if (!conversation) {
      conversation = {
        id: conversationId,
        documentId: request.documentId,
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };
      this.conversations.set(conversationId, conversation);
    }

    const userMessage: ChatMessage = {
      role: 'user',
      content: request.messages[request.messages.length - 1].content,
      timestamp: new Date()
    };
    conversation.messages.push(userMessage);

    let context = '';
    let sources: RAGSource[] = [];

    if (request.documentId) {
      const retrievalResult = await this.ragPipeline.retrieveRelevantChunks(
        userMessage.content,
        5,
        { documentId: request.documentId }
      );
      
      context = retrievalResult.map(r => r.content).join('\n\n');
      sources = retrievalResult;
    }

    const conversationHistory = conversation.messages
      .slice(-6)
      .map(m => `${m.role}: ${m.content}`)
      .join('\n');

    const prompt = this.promptManager.buildChatPrompt(
      userMessage.content,
      context || conversationHistory
    );

    const responseContent = await this.callLLM(prompt, request.temperature);

    const assistantMessage: ChatMessage = {
      role: 'assistant',
      content: responseContent,
      timestamp: new Date()
    };
    conversation.messages.push(assistantMessage);
    conversation.updatedAt = new Date();

    return {
      message: assistantMessage,
      sources,
      tokensUsed: prompt.length + responseContent.length
    };
  }

  async chatStream(
    request: ChatRequest,
    onChunk: (chunk: string) => void
  ): Promise<ChatResponse> {
    const conversationId = request.conversationId || uuidv4();
    let conversation = this.conversations.get(conversationId);

    if (!conversation) {
      conversation = {
        id: conversationId,
        documentId: request.documentId,
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };
      this.conversations.set(conversationId, conversation);
    }

    const userMessage: ChatMessage = {
      role: 'user',
      content: request.messages[request.messages.length - 1].content,
      timestamp: new Date()
    };
    conversation.messages.push(userMessage);

    let context = '';
    let sources: RAGSource[] = [];

    if (request.documentId) {
      const retrievalResult = await this.ragPipeline.retrieveRelevantChunks(
        userMessage.content,
        5,
        { documentId: request.documentId }
      );
      
      context = retrievalResult.map(r => r.content).join('\n\n');
      sources = retrievalResult;
    }

    const prompt = this.promptManager.buildChatPrompt(
      userMessage.content,
      context
    );

    let fullResponse = '';

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [{ role: 'user', content: prompt }],
          temperature: request.temperature || 0.7,
          max_tokens: request.maxTokens || 1000,
          stream: true
        })
      });

      if (!response.ok) {
        throw new Error('LLM request failed');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No response body');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') break;
            
            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices[0]?.delta?.content || '';
              if (content) {
                fullResponse += content;
                onChunk(content);
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      }
    } catch (error) {
      fullResponse = 'I apologize, but I encountered an error processing your request.';
      onChunk(fullResponse);
    }

    const assistantMessage: ChatMessage = {
      role: 'assistant',
      content: fullResponse,
      timestamp: new Date()
    };
    conversation.messages.push(assistantMessage);
    conversation.updatedAt = new Date();

    return {
      message: assistantMessage,
      sources,
      tokensUsed: prompt.length + fullResponse.length
    };
  }

  getConversation(conversationId: string): Conversation | undefined {
    return this.conversations.get(conversationId);
  }

  getConversations(documentId?: string): Conversation[] {
    const allConversations = Array.from(this.conversations.values());
    if (documentId) {
      return allConversations.filter(c => c.documentId === documentId);
    }
    return allConversations;
  }

  deleteConversation(conversationId: string): boolean {
    return this.conversations.delete(conversationId);
  }

  clearDocumentConversations(documentId: string): void {
    for (const [id, conversation] of this.conversations.entries()) {
      if (conversation.documentId === documentId) {
        this.conversations.delete(id);
      }
    }
  }

  private async callLLM(prompt: string, temperature?: number): Promise<string> {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [{ role: 'user', content: prompt }],
          temperature: temperature || 0.7,
          max_tokens: 1000
        })
      });

      if (!response.ok) {
        throw new Error('LLM request failed');
      }

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (error) {
      return 'I apologize, but I encountered an error. Please try again.';
    }
  }
}

export default ChatService;
