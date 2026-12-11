import Link from "next/link";

export default function BrandLogo({ href = "/loc8d" }: { href?: string }) {
  return (
    <Link
      href={href}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        textDecoration: "none",
        color: "inherit",
        fontFamily: "var(--font-display)",
        fontWeight: 700,
        fontSize: 20,
        letterSpacing: "-0.02em",
      }}
    >
      <span>LOC8d</span>
    </Link>
  );
}
