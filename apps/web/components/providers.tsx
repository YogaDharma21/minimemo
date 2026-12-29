"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexReactClient } from "convex/react";
import { ReactNode, useMemo } from "react";

export function Providers({ children }: { children: ReactNode }) {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const client = useMemo(
    () => (url ? new ConvexReactClient(url) : null),
    [url],
  );
  const missingVars = [
    !url || !client ? "NEXT_PUBLIC_CONVEX_URL" : null,
    !clerkKey ? "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY" : null,
  ].filter((name): name is string => Boolean(name));

  if (!url || !clerkKey || !client) {
    return (
      <main className="min-h-screen bg-background text-foreground">
        <div className="mx-auto w-full max-w-[620px] px-5 pt-20 pb-16 sm:px-6">
          <h1 className="text-[18px] font-medium tracking-[-0.02em] text-foreground">
            Missing variables
          </h1>
          <ul className="mt-6 border-t border-border-subtle">
            {missingVars.map((name) => (
              <li
                key={name}
                className="border-b border-border-subtle py-3 font-mono text-[13px] text-fg-muted"
              >
                {name}
              </li>
            ))}
          </ul>
        </div>
      </main>
    );
  }

  return (
    <ClerkProvider publishableKey={clerkKey}>
      <ConvexProviderWithClerk client={client} useAuth={useAuth}>
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
