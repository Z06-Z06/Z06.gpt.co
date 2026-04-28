import React, { useState, useEffect } from "react";
import { formatDistanceToNow } from "date-fns";
import { ConversationWithMessages, useRenameConversation, useDeleteConversation } from "@workspace/api-client-react";
import { ThemeToggle } from "./ui/theme-toggle";
import { Menu, Edit2, Trash2, MoreHorizontal } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useLocation } from "wouter";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "./ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";

interface ChatHeaderProps {
  conversation?: ConversationWithMessages;
  onMenuClick?: () => void;
}

export function ChatHeader({ conversation, onMenuClick }: ChatHeaderProps) {
  const [, setLocation] = useLocation();
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(conversation?.title || "");
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);

  const renameMutation = useRenameConversation();
  const deleteMutation = useDeleteConversation();

  useEffect(() => {
    if (conversation) {
      setEditTitle(conversation.title);
    }
  }, [conversation?.title]);

  const handleRename = () => {
    if (conversation && editTitle.trim() && editTitle !== conversation.title) {
      renameMutation.mutate({ id: conversation.id, data: { title: editTitle.trim() } });
    } else if (conversation) {
      setEditTitle(conversation.title);
    }
    setIsEditing(false);
  };

  const handleDelete = () => {
    if (conversation) {
      deleteMutation.mutate(
        { id: conversation.id },
        {
          onSuccess: () => {
            setLocation("/");
          },
        }
      );
    }
  };

  return (
    <>
      <header className="h-14 flex items-center justify-between px-4 border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center gap-3 min-w-0">
          <Button 
            variant="ghost" 
            size="icon" 
            className="md:hidden h-8 w-8 shrink-0" 
            onClick={onMenuClick}
          >
            <Menu className="h-4 w-4" />
          </Button>
          
          {conversation ? (
            <div className="flex flex-col min-w-0 max-w-[200px] sm:max-w-[400px]">
              {isEditing ? (
                <Input
                  autoFocus
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleRename();
                    if (e.key === "Escape") {
                      setEditTitle(conversation.title);
                      setIsEditing(false);
                    }
                  }}
                  onBlur={handleRename}
                  className="h-6 text-sm font-semibold px-1 py-0 bg-background mb-0.5 mt-0.5 -ml-1 border-primary/50 focus-visible:ring-1 focus-visible:ring-primary"
                />
              ) : (
                <div className="flex items-center gap-2 group">
                  <h1 
                    className="text-sm font-semibold truncate text-foreground cursor-pointer hover:text-primary transition-colors"
                    onClick={() => setIsEditing(true)}
                    title="Click to rename"
                  >
                    {conversation.title}
                  </h1>
                </div>
              )}
              
              <div className="text-xs text-muted-foreground flex gap-2 truncate">
                <span>{conversation.messages?.length || 0} messages</span>
                <span className="hidden sm:inline">&bull;</span>
                <span className="hidden sm:inline">
                  Created {formatDistanceToNow(new Date(conversation.createdAt), { addSuffix: true })}
                </span>
              </div>
            </div>
          ) : (
            <h1 className="text-sm font-semibold text-foreground">Z06.co</h1>
          )}
        </div>

        <div className="flex items-center gap-2">
          {conversation && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem onClick={() => setIsEditing(true)}>
                  <Edit2 className="w-4 h-4 mr-2" />
                  Rename
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  className="text-destructive focus:bg-destructive focus:text-destructive-foreground"
                  onClick={() => setShowDeleteAlert(true)}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <ThemeToggle />
        </div>
      </header>

      {conversation && (
        <AlertDialog open={showDeleteAlert} onOpenChange={setShowDeleteAlert}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete "{conversation.title}" and all of its messages. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={handleDelete} 
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleteMutation.isPending ? "Deleting..." : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
