import React, { useState, useEffect } from "react";
import { ChatSidebar } from "./chat-sidebar";
import { Sheet, SheetContent } from "./ui/sheet";

export function Layout({ children }: { children: React.ReactNode }) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const checkIsDesktop = () => {
      setIsDesktop(window.innerWidth >= 768);
    };
    
    checkIsDesktop();
    window.addEventListener("resize", checkIsDesktop);
    return () => window.removeEventListener("resize", checkIsDesktop);
  }, []);

  return (
    <div className="flex h-[100dvh] w-full bg-background overflow-hidden">
      {/* Desktop Sidebar */}
      {isDesktop && (
        <div className="flex-shrink-0 z-20">
          <ChatSidebar />
        </div>
      )}

      {/* Mobile Sidebar */}
      {!isDesktop && (
        <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
          <SheetContent side="left" className="p-0 w-72 flex flex-col gap-0 border-r border-border">
            <ChatSidebar />
          </SheetContent>
        </Sheet>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-[100dvh] relative">
        {/* Pass a setter down via context or cloneElement for the mobile menu button if needed, 
            but standardizing on passing it explicitly in the page is cleaner */}
        {React.Children.map(children, (child) => {
          if (React.isValidElement(child)) {
            return React.cloneElement(child as React.ReactElement<any>, {
              onMenuClick: () => setIsMobileOpen(true)
            });
          }
          return child;
        })}
      </div>
    </div>
  );
}
