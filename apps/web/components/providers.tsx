"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexReactClient } from "convex/react";
import { ReactNode, useMemo } from "react";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const clerkPublishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

export const hasClientConfig = Boolean(convexUrl && clerkPublishableKey);

export function MissingVariablesView() {
  const missingVars = [
    !convexUrl ? "NEXT_PUBLIC_CONVEX_URL" : null,
    !clerkPublishableKey ? "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY" : null,
  ].filter((name): name is string => Boolean(name));

  return (
    <main className="min-h-screen bg-[#14141b] font-sans text-foreground">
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

export function Providers({ children }: { children: ReactNode }) {
  const client = useMemo(
    () => (convexUrl ? new ConvexReactClient(convexUrl) : null),
    [],
  );

  if (!hasClientConfig || !client || !clerkPublishableKey) {
    return <>{children}</>;
  }

  return (
    <ClerkProvider publishableKey={clerkPublishableKey}>
      <ConvexProviderWithClerk client={client} useAuth={useAuth}>
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
