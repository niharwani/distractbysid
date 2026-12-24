import type { ReactNode } from "react";
import { formatINR } from "@/lib/orders/format";

// Dashboard primitives shared across the main /admin page.

export function KpiCard({
  label,
  value,
  sub,
  tint,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tint?: "rose" | "moss" | "warn" | "muted";
}) {
  const color =
    tint === "rose" ? "var(--admin-primary)" :
    tint === "moss" ? "var(--admin-success)" :
    tint === "warn" ? "var(--admin-warn)"    :
    "var(--admin-text)";
  return (
    <div className="admin-card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ fontSize: 11, color: "var(--admin-text-dim)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 600, color, fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: "var(--admin-text-muted)" }}>{sub}</div>}
    </div>
  );
}

export interface HBarRow {
  key: string;
  label: ReactNode;
  value: number;
  valueLabel?: string;
  href?: string;
  suffix?: ReactNode;    // small secondary label next to the row
}

export function HBarChart({ rows, color = "var(--admin-primary)", emptyLabel }: {
  rows: HBarRow[];
  color?: string;
  emptyLabel?: string;
}) {
  if (rows.length === 0) {
    return <p style={{ fontSize: 12, color: "var(--admin-text-dim)", textAlign: "center", padding: "32px 0" }}>{emptyLabel ?? "No data yet."}</p>;
  }
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {rows.map((r) => {
        const pct = Math.round((r.value / max) * 100);
        const inner = (
          <div style={{ display: "grid", gridTemplateColumns: "150px 1fr 70px", alignItems: "center", gap: 10 }}>
            <div style={{ fontSize: 12, color: "var(--admin-text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {r.label}
              {r.suffix && <span style={{ color: "var(--admin-text-dim)", marginLeft: 4 }}>{r.suffix}</span>}
            </div>
            <div style={{ height: 22, background: "var(--admin-border)", borderRadius: 3, position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: 0, width: `${pct}%`, background: color, borderRadius: 3, transition: "width 0.5s ease" }} />
            </div>
            <div style={{ fontSize: 12, fontWeight: 500, textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--admin-text)" }}>
              {r.valueLabel ?? r.value.toLocaleString("en-IN")}
            </div>
          </div>
        );
        return r.href ? (
          <a key={r.key} href={r.href} style={{ textDecoration: "none", color: "inherit" }}>{inner}</a>
        ) : (
          <div key={r.key}>{inner}</div>
        );
      })}
    </div>
  );
}

export function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="admin-card admin-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h3 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

export function PaiseLabel({ paise }: { paise: number }) {
  return <>{formatINR(paise)}</>;
}
