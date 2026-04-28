import React, { useRef, useEffect } from "react";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { ArrowUp, Square } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatComposerProps {
  onSend: (content: string) => void;
  isStreaming: boolean;
  onStopStreaming?: () => void;
  disabled?: boolean;
}

export function ChatComposer({ onSend, isStreaming, onStopStreaming, disabled }: ChatComposerProps) {
  const [content, setContent] = React.useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    if (!content.trim() || isStreaming || disabled) return;
    onSend(content.trim());
    setContent("");
    
    // Reset height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const target = e.target;
    target.style.height = "auto";
    target.style.height = `${Math.min(target.scrollHeight, 200)}px`;
    setContent(target.value);
  };

  // Auto-focus on mount
  useEffect(() => {
    if (textareaRef.current && !disabled) {
      textareaRef.current.focus();
    }
  }, [disabled]);

  return (
    <div className="relative w-full max-w-3xl mx-auto flex items-end gap-2 bg-background border border-border rounded-xl shadow-sm focus-within:ring-1 focus-within:ring-ring focus-within:border-ring transition-all overflow-hidden p-1">
      <Textarea
        ref={textareaRef}
        value={content}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        placeholder="Message Z06.co..."
        className="min-h-[44px] max-h-[200px] border-0 focus-visible:ring-0 resize-none bg-transparent py-3 px-4 shadow-none scrollbar-thin"
        disabled={disabled}
        rows={1}
      />
      <div className="flex-shrink-0 p-1 mb-1">
        {isStreaming ? (
          <Button 
            size="icon" 
            variant="secondary" 
            className="w-8 h-8 rounded-lg animate-pulse-soft"
            onClick={onStopStreaming}
            title="Stop generation"
          >
            <Square className="w-4 h-4 fill-current" />
          </Button>
        ) : (
          <Button 
            size="icon" 
            onClick={handleSend}
            disabled={!content.trim() || disabled}
            className={cn(
              "w-8 h-8 rounded-lg transition-all duration-200",
              content.trim() ? "bg-primary text-primary-foreground opacity-100 scale-100" : "bg-muted text-muted-foreground opacity-50 scale-95"
            )}
          >
            <ArrowUp className="w-4 h-4" />
            <span className="sr-only">Send</span>
          </Button>
        )}
      </div>
    </div>
  );
}
