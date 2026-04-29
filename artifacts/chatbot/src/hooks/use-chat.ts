import { useState, useCallback, useRef, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  getListMessagesQueryKey,
  getListConversationsQueryKey,
  getGetChatStatsQueryKey,
  getGetConversationQueryKey,
  Message
} from "@workspace/api-client-react";

export type OptimisticMessage = Message & {
  isStreaming?: boolean;
  isError?: boolean;
};

export function useChat(conversationId: number | null) {
  const [streamingMessage, setStreamingMessage] = useState<string>("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [optimisticMessages, setOptimisticMessages] = useState<OptimisticMessage[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Reset state when conversation changes
  useEffect(() => {
    setOptimisticMessages([]);
    setStreamingMessage("");
    setIsStreaming(false);
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, [conversationId]);

  const sendMessage = useCallback(async (content: string, imageUrl?: string) => {
    if (!conversationId) return;

    if (isStreaming) {
      return;
    }

    const tempUserMsgId = -Date.now();
    const tempAssistantMsgId = tempUserMsgId - 1;

    const newOptimisticUserMsg: OptimisticMessage = {
      id: tempUserMsgId,
      conversationId,
      role: "user",
      content,
      imageUrl: imageUrl ?? null,
      createdAt: new Date().toISOString(),
    };

    const newOptimisticAssistantMsg: OptimisticMessage = {
      id: tempAssistantMsgId,
      conversationId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
      isStreaming: true,
    };

    setOptimisticMessages((prev) => [...prev, newOptimisticUserMsg, newOptimisticAssistantMsg]);
    setIsStreaming(true);
    setStreamingMessage("");

    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/openai/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(imageUrl ? { content, imageUrl } : { content }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      if (!response.body) {
        throw new Error("No response body");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let done = false;
      let assistantContent = "";

      while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;

        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');
          
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const dataStr = line.slice(6);
              if (!dataStr.trim()) continue;
              
              try {
                const data = JSON.parse(dataStr);
                if (data.content) {
                  assistantContent += data.content;
                  setStreamingMessage(assistantContent);
                }
                if (data.done) {
                  done = true;
                }
              } catch (e) {
                console.error("Error parsing SSE JSON", e, dataStr);
              }
            }
          }
        }
      }

      // Done streaming
      setOptimisticMessages([]);
      setStreamingMessage("");
      setIsStreaming(false);

      // Invalidate queries to get real data
      queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(conversationId) });
      queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetChatStatsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(conversationId) });

    } catch (error: any) {
      if (error.name !== "AbortError") {
        console.error("Chat error:", error);
        setOptimisticMessages((prev) => 
          prev.map(msg => msg.id === tempAssistantMsgId ? { ...msg, isError: true, isStreaming: false } : msg)
        );
        setIsStreaming(false);
        toast({
          title: "Error sending message",
          description: error.message || "Failed to communicate with the server",
          variant: "destructive",
        });
      }
    } finally {
      abortControllerRef.current = null;
    }
  }, [conversationId, isStreaming, queryClient, toast]);

  const generateImage = useCallback(
    async (prompt: string, baseImageUrl?: string) => {
      if (!conversationId) return;
      if (isStreaming) return;

      const tempUserMsgId = -Date.now();
      const tempAssistantMsgId = tempUserMsgId - 1;
      const isEdit = !!baseImageUrl;

      const newOptimisticUserMsg: OptimisticMessage = {
        id: tempUserMsgId,
        conversationId,
        role: "user",
        content: isEdit ? `/edit ${prompt}` : `/image ${prompt}`,
        imageUrl: baseImageUrl ?? null,
        createdAt: new Date().toISOString(),
      };

      const newOptimisticAssistantMsg: OptimisticMessage = {
        id: tempAssistantMsgId,
        conversationId,
        role: "assistant",
        content: isEdit
          ? "Editing your image..."
          : "Creating your image...",
        createdAt: new Date().toISOString(),
        isStreaming: true,
      };

      setOptimisticMessages((prev) => [
        ...prev,
        newOptimisticUserMsg,
        newOptimisticAssistantMsg,
      ]);
      setIsStreaming(true);

      try {
        const response = await fetch(
          `${import.meta.env.BASE_URL}api/openai/conversations/${conversationId}/image`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              baseImageUrl ? { prompt, baseImageUrl } : { prompt },
            ),
          },
        );
        if (!response.ok) {
          const errBody = await response.json().catch(() => ({}));
          throw new Error(errBody.error || `HTTP ${response.status}`);
        }

        setOptimisticMessages([]);
        setIsStreaming(false);

        queryClient.invalidateQueries({
          queryKey: getListMessagesQueryKey(conversationId),
        });
        queryClient.invalidateQueries({
          queryKey: getListConversationsQueryKey(),
        });
        queryClient.invalidateQueries({
          queryKey: getGetChatStatsQueryKey(),
        });
        queryClient.invalidateQueries({
          queryKey: getGetConversationQueryKey(conversationId),
        });
      } catch (error: any) {
        console.error("Image error:", error);
        setOptimisticMessages((prev) =>
          prev.map((msg) =>
            msg.id === tempAssistantMsgId
              ? { ...msg, isError: true, isStreaming: false }
              : msg,
          ),
        );
        setIsStreaming(false);
        toast({
          title: "Could not create image",
          description: error.message || "Try again in a moment.",
          variant: "destructive",
        });
      }
    },
    [conversationId, isStreaming, queryClient, toast],
  );

  const stopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsStreaming(false);
      
      // Update the optimistic message to not be streaming
      setOptimisticMessages((prev) => {
        const newMsgs = [...prev];
        const lastMsg = newMsgs[newMsgs.length - 1];
        if (lastMsg && lastMsg.isStreaming) {
          lastMsg.isStreaming = false;
          lastMsg.content = streamingMessage;
        }
        return newMsgs;
      });
      
      // Still need to invalidate to get whatever was saved on the server if anything
      if (conversationId) {
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(conversationId) });
      }
    }
  }, [conversationId, queryClient, streamingMessage]);

  return {
    sendMessage,
    generateImage,
    isStreaming,
    optimisticMessages,
    streamingMessage,
    stopStreaming
  };
}
