"use client";

import * as React from "react";
import * as DialogPrimitive from "radix-ui";
import { cn } from "cn";

function Sheet(props: React.ComponentProps<typeof DialogPrimitive.Dialog.Root>) {
  return <DialogPrimitive.Dialog.Root data-slot="sheet" {...props} />;
}

function SheetContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Dialog.Content>) {
  return (
    <DialogPrimitive.Dialog.Portal>
      <DialogPrimitive.Dialog.Overlay
        data-slot="sheet-overlay"
        className="fixed inset-0 z-50 bg-[rgba(16,16,22,0.82)] transition-opacity duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)]"
      />
      <DialogPrimitive.Dialog.Content
        data-slot="sheet-content"
        className={cn(
          "bg-popover text-popover-foreground fixed inset-x-0 bottom-0 z-50 mx-auto w-[min(390px,100%)] rounded-t-[10px] border-t border-border p-4 pb-6 shadow-[var(--shadow-overlay)] transition-all duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)]",
          "sm:top-1/2 sm:bottom-auto sm:w-[min(480px,94%)] sm:-translate-y-1/2 sm:rounded-[10px] sm:border",
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Dialog.Content>
    </DialogPrimitive.Dialog.Portal>
  );
}

function SheetTitle(props: React.ComponentProps<typeof DialogPrimitive.Dialog.Title>) {
  return <DialogPrimitive.Dialog.Title {...props} />;
}

export { Sheet, SheetContent, SheetTitle };
