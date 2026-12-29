"use client";

import * as React from "react";
import * as DialogPrimitive from "radix-ui";
import { cn } from "cn";

function Dialog(props: React.ComponentProps<typeof DialogPrimitive.Dialog.Root>) {
  return <DialogPrimitive.Dialog.Root data-slot="dialog" {...props} />;
}

function DialogContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Dialog.Content>) {
  return (
    <DialogPrimitive.Dialog.Portal>
      <DialogPrimitive.Dialog.Overlay
        data-slot="dialog-overlay"
        className="fixed inset-0 z-50 bg-[rgba(16,16,22,0.82)] transition-opacity duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)]"
      />
      <DialogPrimitive.Dialog.Content
        data-slot="dialog-content"
        className={cn(
          "bg-popover text-popover-foreground fixed top-1/2 left-1/2 z-50 w-[min(300px,86%)] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border border-border p-4 shadow-[var(--shadow-overlay)] transition-all duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)]",
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Dialog.Content>
    </DialogPrimitive.Dialog.Portal>
  );
}

function DialogTitle(props: React.ComponentProps<typeof DialogPrimitive.Dialog.Title>) {
  return <DialogPrimitive.Dialog.Title {...props} />;
}

export { Dialog, DialogContent, DialogTitle };
