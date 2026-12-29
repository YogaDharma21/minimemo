"use client";

import { useState } from "react";
import { SignInButton } from "@clerk/nextjs";
import { Lock } from "lucide-react";

type PreviewTab = "day" | "month" | "year" | "important";

const TABS: { id: PreviewTab; label: string }[] = [
  { id: "day", label: "Day" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
  { id: "important", label: "Important" },
];

const MONTH_ROWS = [
  { date: "Oct 22", title: "Walked before coffee", count: "3" },
  { date: "Oct 19", title: "Sunday reset and desk cleanup", count: "2" },
  { date: "Oct 16", title: "Notes from the evening train", count: "1" },
  { date: "Oct 12", title: "Reading list for winter", count: "4" },
  { date: "Oct 07", title: "Quiet dinner at home", count: "2" },
  { date: "Oct 03", title: "First rain of the month", count: "1" },
];

const YEAR_ROWS = [
  { month: "October", count: "24" },
  { month: "September", count: "19" },
  { month: "August", count: "31" },
  { month: "July", count: "15" },
  { month: "June", count: "22" },
];

export function LandingPage() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("day");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-background">
        <div className="mx-auto flex h-[56px] max-w-[960px] items-center justify-between px-5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/splash-icon-dark.png"
              alt="MiniMemo"
              width={20}
              height={20}
              className="size-5 rounded-[4px] object-contain"
            />
            <span className="text-[14px] font-medium tracking-[-0.01em] text-foreground">
              MiniMemo
            </span>
          </div>

          <SignInButton mode="modal">
            <button
              type="button"
              className="inline-flex h-[44px] items-center rounded-[6px] px-3 text-[13px] font-medium text-fg-muted transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-foreground active:scale-[0.98] sm:h-9"
            >
              Sign in
            </button>
          </SignInButton>
        </div>
      </header>

      <main className="mx-auto max-w-[960px] px-5 pt-[72px] pb-16 sm:px-6 sm:pt-[84px] sm:pb-24">
        <section className="max-w-[680px]">
          <h1 className="max-w-[14ch] text-[clamp(2.1rem,10.5vw,3.1rem)] leading-[1.05] font-normal tracking-[-0.04em] text-foreground sm:text-[clamp(2.4rem,5.8vw,4.75rem)]">
            Your life in a continuous flow of moments.
          </h1>

          <div className="mt-8">
            <SignInButton mode="modal">
              <button
                type="button"
                className="inline-flex h-[44px] items-center rounded-[6px] bg-stone px-5 text-[14px] font-medium text-stone-fg transition-all duration-[120ms] ease-zen hover:opacity-90 active:scale-[0.98] active:duration-[100ms] sm:h-[40px]"
              >
                Start writing
              </button>
            </SignInButton>
          </div>
        </section>

        <section className="mt-[84px] max-w-[620px]">
          <div
            role="tablist"
            aria-label="Preview views"
            className="flex items-center gap-6"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[44px] items-center border-b text-[13px] font-medium transition-colors duration-[120ms] ease-zen sm:min-h-[36px] ${
                    isActive
                      ? "border-foreground text-foreground"
                      : "border-transparent text-fg-subtle hover:text-fg-muted"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="mt-6">
            {activeTab === "day" && (
              <div className="ml-[54px] border-l border-rail-line pl-5 sm:ml-[62px] sm:pl-6">
                <div className="relative pb-7">
                  <span className="absolute top-0.5 -left-[74px] w-[42px] text-right font-mono text-[11px] text-fg-subtle sm:-left-[86px] sm:w-[46px]">
                    08:45
                  </span>
                  <p className="text-[14px] leading-[1.55] text-foreground">
                    Walked before coffee. Cold air cleared the head.
                  </p>
                </div>

                <div className="relative pb-7">
                  <span className="absolute top-0.5 -left-[74px] w-[42px] text-right font-mono text-[11px] text-fg-subtle sm:-left-[86px] sm:w-[46px]">
                    14:15
                  </span>
                  <div className="inline-flex items-center gap-2 text-[13px] text-fg-subtle">
                    <Lock className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>Locked note</span>
                  </div>
                </div>

                <div className="relative">
                  <span className="absolute top-0.5 -left-[74px] w-[42px] text-right font-mono text-[11px] text-fg-subtle sm:-left-[86px] sm:w-[46px]">
                    19:30
                  </span>
                  <p className="text-[14px] leading-[1.55] text-foreground">
                    Trimmed the timeline down to the lines that matter.
                  </p>
                </div>
              </div>
            )}

            {activeTab === "month" && (
              <div className="border-t border-border-subtle">
                {MONTH_ROWS.map((row) => (
                  <button
                    key={row.date}
                    type="button"
                    onClick={() => setActiveTab("day")}
                    className="flex min-h-[44px] w-full items-center justify-between gap-4 border-b border-border-subtle py-2.5 text-left transition-colors duration-[120ms] ease-zen hover:bg-surface/60"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span className="w-[48px] shrink-0 font-mono text-[11px] text-fg-subtle">
                        {row.date}
                      </span>
                      <span className="truncate text-[14px] text-foreground">
                        {row.title}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-fg-subtle">
                      {row.count}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {activeTab === "year" && (
              <div className="border-t border-border-subtle">
                {YEAR_ROWS.map((row) => (
                  <button
                    key={row.month}
                    type="button"
                    onClick={() => setActiveTab("month")}
                    className="flex min-h-[44px] w-full items-center justify-between border-b border-border-subtle py-2.5 text-left transition-colors duration-[120ms] ease-zen hover:bg-surface/60"
                  >
                    <span className="text-[14px] text-foreground">
                      {row.month}
                    </span>
                    <span className="font-mono text-[11px] text-fg-subtle">
                      {row.count}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {activeTab === "important" && (
              <div className="flex flex-col items-start gap-5 pt-2">
                <div className="flex items-center gap-2 text-foreground">
                  <Lock className="size-4 text-fg-subtle" aria-hidden="true" />
                  <h2 className="text-[15px] font-medium tracking-[-0.02em]">
                    Important
                  </h2>
                </div>

                <div className="flex items-center gap-2.5" aria-hidden="true">
                  <span className="h-[2px] w-6 rounded-[2px] bg-fg" />
                  <span className="h-[2px] w-6 rounded-[2px] bg-fg" />
                  <span className="h-[2px] w-6 rounded-[2px] bg-fg" />
                  <span className="h-[2px] w-6 rounded-[2px] bg-border" />
                </div>

                <SignInButton mode="modal">
                  <button
                    type="button"
                    className="inline-flex min-h-[44px] items-center rounded-[6px] text-[14px] font-medium text-signal underline-offset-4 transition-colors duration-[120ms] ease-zen hover:underline sm:min-h-[36px]"
                  >
                    Open vault
                  </button>
                </SignInButton>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-border-subtle">
        <div className="mx-auto flex max-w-[960px] items-center justify-between px-5 pt-7 pb-12 sm:px-6 sm:pt-9 sm:pb-16">
          <div className="flex items-center gap-2">
            <img
              src="/splash-icon-dark.png"
              alt="MiniMemo"
              width={16}
              height={16}
              className="size-4 rounded-[4px] object-contain"
            />
            <span className="text-[13px] font-medium text-foreground">
              MiniMemo
            </span>
          </div>

          <span className="font-mono text-[11px] text-fg-subtle">2026</span>
        </div>
      </footer>
    </div>
  );
}
