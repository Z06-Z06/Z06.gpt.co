import React, { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import {
  Conversation,
  useListConversations,
  useCreateConversation,
  useDeleteConversation,
  useRenameConversation,
  useGetChatStats,
} from "@workspace/api-client-react";
import { Button } from "./ui/button";
import { ScrollArea } from "./ui/scroll-area";
import { Skeleton } from "./ui/skeleton";
import { 
  MessageSquare, 
  Plus, 
  MoreHorizontal, 
  Trash2, 
  Edit2, 
  Check, 
  X,
  Activity
} from "lucide-react";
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
import { Input } from "./ui/input";
import { CloakSettings } from "./cloak-settings";

export function ChatSidebar() {
  const [location, setLocation] = useLocation();
  const { data: conversations, isLoading } = useListConversations();
  const { data: stats } = useGetChatStats();
  const createMutation = useCreateConversation();

  const handleNewChat = () => {
    createMutation.mutate(
      { data: { title: "New chat" } },
      {
        onSuccess: (newConv) => {
          setLocation(`/c/${newConv.id}`);
        },
      }
    );
  };

  return (
    <div className="w-64 border-r border-border bg-sidebar flex flex-col h-full h-[100dvh]">
      <div className="p-4">
        <Button 
          onClick={handleNewChat} 
          className="w-full justify-start shadow-sm"
          disabled={createMutation.isPending}
        >
          <Plus className="w-4 h-4 mr-2" />
          New chat
        </Button>
      </div>

      <ScrollArea className="flex-1 px-2">
        <div className="space-y-1 pb-4">
          <div className="px-2 py-1.5 text-xs font-semibold text-sidebar-foreground/50 tracking-wider uppercase">
            Conversations
          </div>
          
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="px-2 py-2">
                <Skeleton className="h-5 w-3/4 mb-2" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))
          ) : conversations?.length === 0 ? (
            <div className="px-2 py-4 text-sm text-sidebar-foreground/50 text-center">
              No conversations yet
            </div>
          ) : (
            conversations?.map((conv) => (
              <SidebarItem 
                key={conv.id} 
                conversation={conv} 
                isActive={location === `/c/${conv.id}`} 
              />
            ))
          )}
        </div>
      </ScrollArea>

      <div className="border-t border-border/50 bg-sidebar/50 p-2 space-y-1">
        <CloakSettings />
        {stats && (
          <div className="flex items-center gap-2 text-xs text-sidebar-foreground/60 px-2 py-1.5">
            <Activity className="w-3.5 h-3.5" />
            <div className="flex flex-col">
              <span>{stats.totalConversations} chats</span>
              <span>{stats.totalMessages} messages</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SidebarItem({ conversation, isActive }: { conversation: Conversation; isActive: boolean }) {
  const [location, setLocation] = useLocation();
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(conversation.title);
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);
  
  const renameMutation = useRenameConversation();
  const deleteMutation = useDeleteConversation();

  const handleRename = () => {
    if (editTitle.trim() && editTitle !== conversation.title) {
      renameMutation.mutate({ id: conversation.id, data: { title: editTitle.trim() } });
    } else {
      setEditTitle(conversation.title);
    }
    setIsEditing(false);
  };

  const handleDelete = () => {
    deleteMutation.mutate(
      { id: conversation.id },
      {
        onSuccess: () => {
          if (isActive) setLocation("/");
        },
      }
    );
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-1 px-2 py-1.5 bg-sidebar-accent rounded-md">
        <MessageSquare className="w-4 h-4 text-sidebar-accent-foreground shrink-0" />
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
          className="h-7 text-sm px-1 py-0 bg-background"
        />
      </div>
    );
  }

  return (
    <>
      <Link 
        href={`/c/${conversation.id}`}
        className={cn(
          "group flex flex-col justify-center px-2 py-2 text-sm rounded-md transition-colors w-full text-left relative",
          isActive 
            ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" 
            : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
        )}
      >
        <div className="flex items-center gap-2 min-w-0 w-full pr-8">
          <MessageSquare className="w-4 h-4 shrink-0 opacity-70" />
          <div className="truncate flex-1">
            {conversation.title}
          </div>
        </div>
        <div className="text-[10px] text-muted-foreground/60 pl-6 mt-0.5 truncate">
          {formatDistanceToNow(new Date(conversation.createdAt), { addSuffix: true })}
        </div>

        <div className={cn(
          "absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-1 shrink-0 transition-opacity bg-gradient-to-l from-sidebar-accent via-sidebar-accent to-transparent pl-4",
          isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100",
          !isActive && "from-sidebar-accent/50 via-sidebar-accent/50"
        )}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
              <Button variant="ghost" size="icon" className="w-6 h-6 hover:bg-background/50 h-7 w-7">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onClick={(e) => {
                e.stopPropagation();
                setIsEditing(true);
              }}>
                <Edit2 className="w-4 h-4 mr-2" />
                Rename
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                className="text-destructive focus:bg-destructive focus:text-destructive-foreground"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowDeleteAlert(true);
                }}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </Link>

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
    </>
  );
}
