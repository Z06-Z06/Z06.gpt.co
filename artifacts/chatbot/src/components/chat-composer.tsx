import React, { useRef, useEffect, useState } from "react";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { ArrowUp, Square, ImagePlus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

interface ChatComposerProps {
  onSend: (content: string, imageUrl?: string) => void;
  isStreaming: boolean;
  onStopStreaming?: () => void;
  disabled?: boolean;
}

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export function ChatComposer({ onSend, isStreaming, onStopStreaming, disabled }: ChatComposerProps) {
  const [content, setContent] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleSend = () => {
    const trimmed = content.trim();
    if ((!trimmed && !imageDataUrl) || isStreaming || disabled) return;
    const messageContent = trimmed || (imageDataUrl ? "What is in this image?" : "");
    onSend(messageContent, imageDataUrl ?? undefined);
    setContent("");
    setImageDataUrl(null);
    setImageName("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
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

  const handlePickFile = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Unsupported file",
        description: "Only image files can be attached.",
        variant: "destructive",
      });
      e.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast({
        title: "Image too large",
        description: "Please choose an image under 8 MB.",
        variant: "destructive",
      });
      e.target.value = "";
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setImageDataUrl(dataUrl);
      setImageName(file.name);
    } catch (err) {
      toast({
        title: "Could not read image",
        description: err instanceof Error ? err.message : "Try a different file.",
        variant: "destructive",
      });
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (!file) continue;
        e.preventDefault();
        if (file.size > MAX_IMAGE_BYTES) {
          toast({
            title: "Image too large",
            description: "Please paste an image under 8 MB.",
            variant: "destructive",
          });
          return;
        }
        try {
          const dataUrl = await fileToDataUrl(file);
          setImageDataUrl(dataUrl);
          setImageName(file.name || "Pasted image");
        } catch {
          // ignore
        }
        return;
      }
    }
  };

  const removeImage = () => {
    setImageDataUrl(null);
    setImageName("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Auto-focus on mount
  useEffect(() => {
    if (textareaRef.current && !disabled) {
      textareaRef.current.focus();
    }
  }, [disabled]);

  const canSend = (content.trim().length > 0 || !!imageDataUrl) && !disabled;

  return (
    <div className="w-full max-w-3xl mx-auto">
      {imageDataUrl && (
        <div className="mb-2 inline-flex items-center gap-2 bg-background border border-border rounded-lg p-2 pr-3 shadow-sm">
          <img
            src={imageDataUrl}
            alt={imageName}
            className="w-12 h-12 rounded object-cover border border-border"
          />
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-medium truncate max-w-[180px]">
              {imageName || "Image attachment"}
            </span>
            <span className="text-[10px] text-muted-foreground">
              Will be sent with your message
            </span>
          </div>
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6 ml-1"
            onClick={removeImage}
            title="Remove image"
          >
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>
      )}

      <div className="text-[10px] text-muted-foreground/70 mb-1 px-1 hidden sm:block">
        Tip: paste a link to read it · type{" "}
        <span className="font-mono bg-muted/60 px-1 rounded">/image a cat in space</span>{" "}
        to generate · attach an image and use{" "}
        <span className="font-mono bg-muted/60 px-1 rounded">/edit add sunglasses</span>{" "}
        to edit.
      </div>
      <div className="relative w-full flex items-end gap-1 bg-background border border-border rounded-xl shadow-sm focus-within:ring-1 focus-within:ring-ring focus-within:border-ring transition-all overflow-hidden p-1">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
        <Button
          size="icon"
          variant="ghost"
          className="w-8 h-8 rounded-lg shrink-0 mb-1 ml-1"
          onClick={handlePickFile}
          disabled={disabled}
          title="Attach image"
        >
          <ImagePlus className="w-4 h-4" />
          <span className="sr-only">Attach image</span>
        </Button>
        <Textarea
          ref={textareaRef}
          value={content}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder="Message Z06.co..."
          className="min-h-[44px] max-h-[200px] border-0 focus-visible:ring-0 resize-none bg-transparent py-3 px-2 shadow-none scrollbar-thin"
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
              disabled={!canSend}
              className={cn(
                "w-8 h-8 rounded-lg transition-all duration-200",
                canSend
                  ? "bg-primary text-primary-foreground opacity-100 scale-100"
                  : "bg-muted text-muted-foreground opacity-50 scale-95",
              )}
            >
              <ArrowUp className="w-4 h-4" />
              <span className="sr-only">Send</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
