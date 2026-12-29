import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-5 text-center text-foreground sm:px-6">
      <p className="font-mono text-[13px] text-fg-subtle">404</p>
      <h1 className="mt-2 text-[22px] font-normal tracking-[-0.02em] text-foreground">
        Nothing here.
      </h1>
      <Link
        href="/"
        className="mt-5 inline-flex min-h-[44px] items-center rounded-[6px] px-2 text-[14px] font-medium text-signal underline-offset-4 transition-colors hover:underline sm:min-h-[36px]"
      >
        Today
      </Link>
    </main>
  );
}
