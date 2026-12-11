import Link from "next/link";

// The BEAVLE wordmark: the SVG file in /public, sized by the class names. It is a vector, so it stays crisp at any size.

export function Wordmark({ className = "h-[26px] w-auto" }: { className?: string }) {
  return <img src="/beavle-logo.svg" alt="Beavle" className={className} draggable={false} />;
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label="Beavle home" className="inline-flex min-h-[44px] items-center text-[var(--ink-inverse)] no-underline">
      <Wordmark className={className} />
    </Link>
  );
}
