import { useEffect, useState } from "react";
import {
  CLOAK_OPTIONS,
  applyCloak,
  getActiveCloakId,
  getPanicUrl,
  setPanicUrl,
  openInAboutBlank,
  triggerPanic,
} from "@/lib/cloak";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { EyeOff, ExternalLink, Zap } from "lucide-react";

export function CloakSettings() {
  const [open, setOpen] = useState(false);
  const [cloakId, setCloakId] = useState<string>(() => getActiveCloakId());
  const [panicUrl, setPanicUrlState] = useState<string>(() => getPanicUrl());

  useEffect(() => {
    applyCloak(cloakId);
  }, [cloakId]);

  useEffect(() => {
    setPanicUrl(panicUrl);
  }, [panicUrl]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-xs text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
        >
          <EyeOff className="w-3.5 h-3.5 mr-2" />
          Stealth mode
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Stealth mode</DialogTitle>
          <DialogDescription>
            Disguise this tab and set up a quick exit so it blends in.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="cloak-select">Tab disguise</Label>
            <Select value={cloakId} onValueChange={setCloakId}>
              <SelectTrigger id="cloak-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CLOAK_OPTIONS.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Changes the browser tab title and icon. The page contents stay the
              same.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="panic-url">Panic key destination</Label>
            <Input
              id="panic-url"
              type="url"
              value={panicUrl}
              onChange={(e) => setPanicUrlState(e.target.value)}
              placeholder="https://classroom.google.com/"
            />
            <p className="text-xs text-muted-foreground">
              Press the <kbd className="px-1 py-0.5 rounded bg-muted text-[10px] font-mono">,</kbd>{" "}
              key anytime to instantly jump to this URL. Press{" "}
              <kbd className="px-1 py-0.5 rounded bg-muted text-[10px] font-mono">Esc</kbd>{" "}
              to close any chat input first.
            </p>
          </div>

          <div className="rounded-md border border-border bg-muted/30 p-3 space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Zap className="w-3.5 h-3.5" />
              About:blank window
            </div>
            <p className="text-xs text-muted-foreground">
              Opens this app inside a blank-titled window with no URL bar entry.
              Helpful when bookmark history is monitored.
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const ok = openInAboutBlank();
                if (!ok) {
                  alert(
                    "Your browser blocked the popup. Allow popups for this site and try again.",
                  );
                }
              }}
            >
              <ExternalLink className="w-3.5 h-3.5 mr-2" />
              Open in about:blank
            </Button>
          </div>
        </div>

        <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Done
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              triggerPanic();
            }}
          >
            Panic now
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
