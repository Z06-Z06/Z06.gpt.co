import React from "react";
import { motion } from "framer-motion";
import { Sparkles, MessageSquarePlus, Lightbulb, Code, BookOpen } from "lucide-react";
import { useListSuggestions } from "@workspace/api-client-react";
import { Card } from "./ui/card";

interface EmptyStateProps {
  onSuggestionClick: (prompt: string) => void;
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  "Code": <Code className="w-4 h-4" />,
  "Writing": <BookOpen className="w-4 h-4" />,
  "Brainstorming": <Lightbulb className="w-4 h-4" />,
};

export function EmptyState({ onSuggestionClick }: EmptyStateProps) {
  const { data: suggestions } = useListSuggestions();

  // Group suggestions by category
  const groupedSuggestions = suggestions?.reduce((acc, curr) => {
    if (!acc[curr.category]) {
      acc[curr.category] = [];
    }
    acc[curr.category].push(curr);
    return acc;
  }, {} as Record<string, typeof suggestions>) || {};

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="flex flex-col items-center justify-start p-6 md:p-8 pt-10 pb-48 max-w-4xl mx-auto w-full min-h-full">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center mb-10 md:mb-12"
      >
        <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-primary/20 shadow-sm">
          <Sparkles className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-4xl md:text-5xl font-display font-bold text-foreground mb-4 tracking-tight">
          Z06.co
        </h1>
        <p className="text-xl text-muted-foreground max-w-lg mx-auto font-light">
          A clear, deliberate space for thinking.
        </p>
      </motion.div>

      {Object.keys(groupedSuggestions).length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {Object.entries(groupedSuggestions).map(([category, items], i) => (
            <div key={category} className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground px-1">
                {CATEGORY_ICONS[category] || <MessageSquarePlus className="w-4 h-4" />}
                {category}
              </div>
              <div className="space-y-2">
                {items.map((suggestion, j) => (
                  <motion.div
                    key={suggestion.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.2 + (i * 0.1) + (j * 0.05) }}
                  >
                    <Card
                      className="p-4 hover:border-primary/50 hover:bg-muted/50 cursor-pointer transition-all duration-200 text-left border-border bg-card shadow-sm hover:shadow"
                      onClick={() => onSuggestionClick(suggestion.prompt)}
                    >
                      <h3 className="font-medium text-foreground text-sm mb-1">{suggestion.title}</h3>
                      <p className="text-xs text-muted-foreground line-clamp-2">{suggestion.prompt}</p>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </div>
          ))}
        </motion.div>
      )}
      </div>
    </div>
  );
}
