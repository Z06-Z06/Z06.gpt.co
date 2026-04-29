import React, { useEffect, useRef } from "react";
import { useRoute, useLocation } from "wouter";
import { 
  useGetConversation, 
  useListMessages, 
  useCreateConversation 
} from "@workspace/api-client-react";
import { useChat } from "@/hooks/use-chat";
import { Layout } from "@/components/layout";
import { ChatHeader } from "@/components/chat-header";
import { ChatComposer } from "@/components/chat-composer";
import { ChatMessage } from "@/components/chat-message";
import { EmptyState } from "@/components/empty-state";
import { ScrollArea } from "@/components/ui/scroll-area";

interface ChatPageProps {
  onMenuClick?: () => void;
}

export default function ChatPage({ onMenuClick }: ChatPageProps) {
  const [match, params] = useRoute("/c/:id");
  const [, setLocation] = useLocation();
  const conversationId = match ? parseInt(params.id) : null;

  const { data: conversation } = useGetConversation(conversationId || 0, {
    query: { enabled: !!conversationId }
  });

  const { data: serverMessages = [] } = useListMessages(conversationId || 0, {
    query: { enabled: !!conversationId }
  });

  const createMutation = useCreateConversation();

  const { 
    sendMessage, 
    generateImage,
    isStreaming, 
    optimisticMessages, 
    streamingMessage, 
    stopStreaming 
  } = useChat(conversationId);

  const dispatchSend = (content: string, imageUrl?: string) => {
    const trimmed = content.trim();
    const imageMatch = trimmed.match(/^\/(image|img|edit)\s+([\s\S]+)$/i);
    if (imageMatch) {
      const prompt = imageMatch[2].trim();
      if (prompt.length > 0) {
        generateImage(prompt, imageUrl);
        return;
      }
    }
    if (imageUrl && /^\/(edit)\b/i.test(trimmed) === false && trimmed.length === 0) {
      // image-only message handled by sendMessage path (asks model to look at it)
    }
    sendMessage(content, imageUrl);
  };

  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change or streaming updates
  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [serverMessages, optimisticMessages, streamingMessage]);

  const handleSend = (content: string, imageUrl?: string) => {
    if (conversationId) {
      dispatchSend(content, imageUrl);
    } else {
      // Create new conversation first
      createMutation.mutate(
        { data: { title: content.slice(0, 40) + (content.length > 40 ? "..." : "") } },
        {
          onSuccess: (newConv) => {
            setLocation(`/c/${newConv.id}`);
            setTimeout(() => {
              sessionStorage.setItem("pending_initial_message", content);
              if (imageUrl) {
                sessionStorage.setItem("pending_initial_image", imageUrl);
              }
            }, 100);
          }
        }
      );
    }
  };

  // Handle pending initial message after redirect
  useEffect(() => {
    if (conversationId) {
      const pendingMsg = sessionStorage.getItem("pending_initial_message");
      const pendingImg = sessionStorage.getItem("pending_initial_image");
      if (pendingMsg) {
        sessionStorage.removeItem("pending_initial_message");
        sessionStorage.removeItem("pending_initial_image");
        dispatchSend(pendingMsg, pendingImg ?? undefined);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  // Combine and sort messages
  const allMessages = [...serverMessages];
  
  // Apply optimistic updates
  // If we have optimistic messages, we replace the last server messages if they match
  // or append them
  const displayMessages = [...allMessages];
  
  if (optimisticMessages.length > 0) {
    // Add the optimistic user message
    const optUserMsg = optimisticMessages[0];
    displayMessages.push(optUserMsg);
    
    // Add the optimistic assistant message
    const optAstMsg = optimisticMessages[1];
    if (optAstMsg) {
      displayMessages.push({
        ...optAstMsg,
        content: optAstMsg.isStreaming ? streamingMessage : optAstMsg.content
      });
    }
  }

  return (
    <Layout>
      <div className="flex flex-col h-full bg-background relative">
        <ChatHeader 
          conversation={conversation || undefined} 
          onMenuClick={onMenuClick} 
        />
        
        {!conversationId && displayMessages.length === 0 ? (
          <EmptyState onSuggestionClick={handleSend} />
        ) : (
          <ScrollArea className="flex-1 px-4 py-6 md:px-8">
            <div className="max-w-3xl mx-auto space-y-6 pb-32 flex flex-col">
              {displayMessages.map((msg, idx) => (
                <ChatMessage 
                  key={msg.id || `temp-${idx}`} 
                  message={msg as any} 
                  onRetry={msg.id < 0 ? () => {
                    // Filter out this error message and resend
                    if (msg.role === "user") {
                       sendMessage(msg.content);
                    }
                  } : undefined}
                />
              ))}
              <div ref={bottomRef} className="h-1" />
            </div>
          </ScrollArea>
        )}

        <div className="px-4 pb-4 md:px-6 md:pb-6 pt-8 bg-gradient-to-t from-background via-background/95 to-transparent absolute bottom-0 left-0 right-0 z-10 pointer-events-none">
          <div className="pointer-events-auto max-w-3xl mx-auto">
            <ChatComposer 
              onSend={handleSend} 
              isStreaming={isStreaming} 
              onStopStreaming={stopStreaming}
              disabled={createMutation.isPending}
            />
            <div className="text-center mt-2 text-[10px] text-muted-foreground/60">
              Z06.co can make mistakes. Consider verifying important information.
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
