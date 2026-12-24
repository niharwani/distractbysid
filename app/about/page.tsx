import Link from "next/link";
import { AnnouncementBar } from "@/components/announcement-bar";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Divider } from "@/components/ornaments";

export default function AboutPage() {
  const reviews = [
    {
      bg: "var(--surface-blush)",
      quote:
        "Opened the parcel and gasped — wrapped in tissue, tied with twine, with a hand-drawn note. The bangles are even more beautiful in person.",
      who: "— MEERA, BOMBAY",
    },
    {
      bg: "var(--surface-pistachio)",
      quote: "The packing alone is a love letter. Every piece feels chosen just for me.",
      who: "— TARA, DELHI",
    },
    {
      bg: "var(--surface-blush)",
      quote:
        "I've worn my outfit three ways already and the styling notes made every combination work. Siddhi has an eye.",
      who: "— ANANYA, BANGALORE",
    },
  ];

  return (
    <>
      <AnnouncementBar />
      <SiteHeader active="about" />

      <section
        style={{
          maxWidth: 1240,
          margin: "0 auto",
          padding: "88px 32px 96px",
          display: "flex",
          flexWrap: "wrap",
          gap: 72,
          alignItems: "center",
        }}
      >
        <div style={{ flex: "1 1 440px", minWidth: 0 }}>
          <p className="display" style={{ fontStyle: "italic", fontSize: 26, color: "var(--moss)", margin: "0 0 14px" }}>
            about distrac.t
          </p>
          <h1 className="display" style={{ fontWeight: 300, fontSize: 72, lineHeight: "74px", margin: 0 }}>
            hi, i'm siddhi — i collect <em style={{ color: "var(--rose)" }}>vintage treasures</em>.
          </h1>
          <p style={{ fontSize: 17, lineHeight: "29px", margin: "28px 0 0" }}>
            distrac.t started as a drawer full of bangles I couldn't stop collecting. Now every piece is laid out,
            photographed, and sent on to someone who'll love it as much as I did — and the drawer has grown into a
            little wardrobe of outfits, too.
          </p>
          <p style={{ fontSize: 17, lineHeight: "29px", margin: "16px 0 0", color: "var(--ink-muted)" }}>
            I find pieces in old markets, friends' grandmothers' cupboards and the back rooms of closed-down shops.
            I look for colour, hand-work, something that feels like it was loved before.
          </p>
          <p className="hand" style={{ fontSize: 30, color: "var(--rose)", margin: "24px 0 0" }}>
            ~ siddhi p.
          </p>
        </div>
        <div
          style={{
            flex: "1 1 440px",
            minWidth: 0,
            position: "relative",
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: 20,
          }}
        >
          <div className="arch-frame">
            <img
              src="/assets/56357ec93dbc6ca04b64f1ecf968c95e.jpg"
              alt="Long pendant necklaces"
              className="arch"
              style={{ width: "100%", aspectRatio: "3 / 4", objectFit: "cover", display: "block" }}
            />
          </div>
          <div className="arch-frame" style={{ marginTop: 64, background: "var(--surface-pistachio)" }}>
            <img
              src="/assets/bc49360a3272662ef17d3e817efad63a.jpg"
              alt="Pastel charm bracelet"
              className="arch"
              style={{ width: "100%", aspectRatio: "3 / 4", objectFit: "cover", display: "block" }}
            />
          </div>
        </div>
      </section>

      <section className="band pistachio">
        <div
          style={{
            maxWidth: 1240,
            margin: "0 auto",
            padding: "88px 32px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 48,
            textAlign: "center",
          }}
        >
          {[
            ["i.", "one of one", "Every bangle, bag, necklace and outfit is single. When it sells, it's gone."],
            ["ii.", "wrapped by hand", "Dispatch in 7–10 days. No urgent orders, please."],
            ["iii.", "bundles", "Can't choose? Ask for a stack picked around your colours."],
          ].map(([num, title, body]) => (
            <div key={title}>
              <div className="hand" style={{ color: "var(--rose)", fontSize: 30, marginBottom: 6 }}>{num}</div>
              <div className="display" style={{ fontSize: 32, marginBottom: 10 }}>{title}</div>
              <p style={{ margin: 0, color: "var(--ink-muted)", fontSize: 15, lineHeight: "25px" }}>{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="reviews" style={{ maxWidth: 1240, margin: "0 auto", padding: "96px 32px 0" }}>
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <Divider />
          <h2 className="display" style={{ fontWeight: 400, fontSize: 52, lineHeight: "56px", margin: "12px 0 0" }}>
            kind words
          </h2>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 28 }}>
          {reviews.map((r, i) => (
            <figure
              key={i}
              style={{
                margin: 0,
                background: r.bg,
                padding: 36,
                display: "flex",
                flexDirection: "column",
                gap: 18,
                boxShadow: "var(--shadow-paper)",
              }}
            >
              <blockquote
                className="display"
                style={{ margin: 0, fontStyle: "italic", fontSize: 25, lineHeight: "33px" }}
              >
                “{r.quote}”
              </blockquote>
              <figcaption className="label-sm" style={{ color: "var(--ink-muted)" }}>
                {r.who}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section id="contact" style={{ maxWidth: 1240, margin: "0 auto", padding: "96px 32px" }}>
        <div
          style={{
            border: "1.5px solid var(--sketch)",
            outline: "1px solid var(--hairline)",
            outlineOffset: 8,
            padding: 56,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 32,
          }}
        >
          <div style={{ maxWidth: 580 }}>
            <h2 className="display" style={{ fontWeight: 400, fontSize: 44, lineHeight: "50px", margin: "0 0 12px" }}>
              say hello
            </h2>
            <p style={{ margin: 0, fontSize: 16, lineHeight: "27px", color: "var(--ink-muted)" }}>
              Questions about a piece, a bundle request, an outfit's fit or your order — message on Instagram or write to hello@distrac.t.
            </p>
          </div>
          <a href="https://instagram.com/distrac.t" target="_blank" rel="noreferrer" className="btn btn-primary">
            MESSAGE @DISTRAC.T
          </a>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
