import Link from "next/link";
import { readCart } from "@/lib/cart/cookie";

type Active = "shop" | "outfits" | "bundles" | "about" | "journal" | "reviews" | null;

// Server Component — reads the cart cookie server-side and renders a live
// count in the header. Callers that still pass `bagCount` can override for
// edge cases (e.g. the bag page itself where we already have the resolved cart).
export async function SiteHeader({ active = null, bagCount }: { active?: Active; bagCount?: number }) {
  const count = bagCount ?? (await readCart()).reduce((s, c) => s + c.q, 0);
  const cls = (k: Active) => (active === k ? "active" : undefined);
  return (
    <header className="site-header">
      <nav className="site-nav">
        <div className="site-nav-left">
          <Link href="/shop" className={cls("shop")}>SHOP</Link>
          <Link href="/outfits" className={cls("outfits")}>OUTFITS</Link>
          <Link href="/shop?cat=bundles" className={cls("bundles")}>BUNDLES</Link>
        </div>
        <Link href="/" className="wordmark" aria-label="distrac.t — home">
          distrac<span className="dot">.</span>t
        </Link>
        <div className="site-nav-right">
          <Link href="/about" className={cls("about")}>ABOUT</Link>
          <Link href="/blog" className={cls("journal")}>JOURNAL</Link>
          <Link href="/bag">BAG ({count})</Link>
        </div>
      </nav>
      <div className="hairline" aria-hidden="true" />
    </header>
  );
}

export async function HomeHeader() {
  const count = (await readCart()).reduce((s, c) => s + c.q, 0);
  return (
    <header className="site-header">
      <nav className="site-nav">
        <div className="site-nav-left">
          <Link href="/shop">SHOP</Link>
          <Link href="/outfits">OUTFITS</Link>
          <Link href="/shop?cat=bundles">BUNDLES</Link>
        </div>
        <Link href="/" className="wordmark" aria-label="distrac.t — home">
          distrac<span className="dot">.</span>t
        </Link>
        <div className="site-nav-right">
          <Link href="/about">ABOUT</Link>
          <Link href="/blog">JOURNAL</Link>
          <Link href="/bag">BAG ({count})</Link>
        </div>
      </nav>
      <svg
        width="100%"
        height="24"
        viewBox="0 0 1176 24"
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{ display: "block", marginTop: 20 }}
      >
        <path d="M0 12 H560 M616 12 H1176" stroke="#e2cfc4" strokeWidth="1" />
        <path
          d="M572 12 c6 -10 16 -10 16 0 c0 10 10 10 16 0"
          stroke="#5b4535"
          strokeWidth="1.3"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    </header>
  );
}
