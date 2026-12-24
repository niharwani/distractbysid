import type { ReactNode, CSSProperties } from "react";

export function EditorField({ label, children, hint, required, style }: {
  label: string;
  children: ReactNode;
  hint?: string;
  required?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div style={style}>
      <label className="admin-label">
        {label}
        {required ? <span style={{ color: "var(--admin-danger)" }}>*</span> : null}
      </label>
      {children}
      {hint ? <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--admin-text-dim)" }}>{hint}</p> : null}
    </div>
  );
}

export function EditorSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--admin-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
        {title}
      </h3>
      {children}
    </section>
  );
}

export function EditorGrid({ cols = 2, children }: { cols?: number; children: ReactNode }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 12 }}>
      {children}
    </div>
  );
}

export function RepeaterCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ padding: 14, border: "1px solid var(--admin-border)", borderRadius: "var(--admin-radius-sm)", background: "var(--admin-surface-2)", display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: "var(--admin-text-dim)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{title}</div>
      {children}
    </div>
  );
}
