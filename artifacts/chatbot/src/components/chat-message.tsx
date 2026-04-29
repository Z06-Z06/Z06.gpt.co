import React, { useRef, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Message } from "@workspace/api-client-react";
import { motion } from "framer-motion";
import { Sparkles, User, AlertCircle, RefreshCw, Download, Copy, Check } from "lucide-react";
import { Button } from "./ui/button";

interface ChatMessageProps {
  message: Message & { isStreaming?: boolean; isError?: boolean };
  onRetry?: () => void;
}

export function ChatMessage({ message, onRetry }: ChatMessageProps) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system";
  const [copied, setCopied] = useState(false);

  if (isSystem) return null;

  const handleCopy = async () => {
    if (!message.content) return;
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Fallback for older browsers / restricted contexts
      const ta = document.createElement("textarea");
      ta.value = message.content;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const showCopy = !isUser && !message.isStreaming && !message.isError && !!message.content;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "flex w-full gap-4 py-4 px-4 md:px-8 group",
        isUser ? "bg-background" : "bg-muted/30"
      )}
    >
      <div className="flex-shrink-0 mt-1">
        {isUser ? (
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary border border-primary/20">
            <User className="w-4 h-4" />
          </div>
        ) : (
          <div className="w-8 h-8 rounded-full bg-accent/50 flex items-center justify-center text-accent-foreground border border-border">
            <Sparkles className="w-4 h-4" />
          </div>
        )}
      </div>
      
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm text-foreground">
            {isUser ? "You" : "Z06.co"}
          </span>
          <span className="text-xs text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
            {format(new Date(message.createdAt), "h:mm a")}
          </span>
        </div>
        
        {message.imageUrl && (
          <div className="inline-flex flex-col items-start gap-1.5">
            <a
              href={message.imageUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-block max-w-sm rounded-lg overflow-hidden border border-border bg-muted/30 hover:opacity-90 transition-opacity"
            >
              <img
                src={message.imageUrl}
                alt="attachment"
                className="block max-h-80 w-auto object-contain"
              />
            </a>
            <a
              href={message.imageUrl}
              download={`z06-image-${message.id}.png`}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <Download className="w-3 h-3" />
              Save image
            </a>
          </div>
        )}

        <div className="prose prose-sm md:prose-base dark:prose-invert max-w-none text-foreground whitespace-pre-wrap leading-relaxed">
          {message.content}
          {message.isStreaming && (
            <span className="inline-block w-1.5 h-4 ml-1 bg-primary animate-pulse-soft align-middle" />
          )}
        </div>

        {showCopy && (
          <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className="h-auto py-1 px-2 text-xs text-muted-foreground hover:text-foreground"
              data-testid={`button-copy-${message.id}`}
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 mr-1" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 mr-1" />
                  Copy
                </>
              )}
            </Button>
          </div>
        )}

        {message.isError && (
          <div className="flex items-center gap-2 mt-2 text-sm text-destructive">
            <AlertCircle className="w-4 h-4" />
            <span>Message failed to send.</span>
            {onRetry && (
              <Button variant="ghost" size="sm" className="h-auto py-1 px-2 text-xs" onClick={onRetry}>
                <RefreshCw className="w-3 h-3 mr-1" />
                Retry
              </Button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
