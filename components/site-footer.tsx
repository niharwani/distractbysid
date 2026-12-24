import Link from "next/link";

export function SiteFooter({ variant = "compact" }: { variant?: "compact" | "tall" }) {
  if (variant === "tall") {
    return (
      <footer className="site-footer">
        <div className="footer-inner tall">
          <div>
            <div className="footer-wordmark big">
              distrac<span className="dot">.</span>t
            </div>
            <p style={{ fontSize: 14, margin: "14px 0 0" }}>
              by siddhi p. · a little garden of vintage treasures, india
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 56, fontSize: 12, letterSpacing: "0.22em", lineHeight: "32px" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <Link href="/shop">SHOP</Link>
              <Link href="/outfits">OUTFITS</Link>
              <Link href="/shop?cat=bundles">BUNDLES</Link>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <Link href="/about">ABOUT</Link>
              <Link href="/about#reviews">REVIEWS</Link>
              <a href="https://instagram.com/distrac.t" target="_blank" rel="noreferrer">INSTAGRAM</a>
            </div>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-wordmark">
          distrac<span className="dot">.</span>t
        </div>
        <div className="footer-links">
          <Link href="/shop">SHOP</Link>
          <Link href="/outfits">OUTFITS</Link>
          <a href="https://instagram.com/distrac.t" target="_blank" rel="noreferrer">INSTAGRAM</a>
        </div>
      </div>
    </footer>
  );
}
