import type { CSSProperties } from "react";

export function VineLeft({ style }: { style?: CSSProperties }) {
  return (
    <svg width="230" height="230" viewBox="0 0 220 220" fill="none" aria-hidden="true" style={style}>
      <path d="M10 210 C40 150 30 100 80 80 S150 60 160 20" stroke="#5b4535" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M160 20 c18 -6 28 12 15 18 c-8 3 -12 -5 -6 -8" stroke="#5b4535" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M80 80 c-10 -20 -30 -22 -40 -10 c14 4 26 10 40 10z" fill="#9bb08a" stroke="#45603b" strokeWidth="1.2" />
      <path d="M45 140 c20 -6 30 -24 22 -36 c-8 12 -18 22 -22 36z" fill="#9bb08a" stroke="#45603b" strokeWidth="1.2" />
      <path d="M125 62 c4 -18 20 -26 32 -18 c-14 2 -24 8 -32 18z" fill="#9bb08a" stroke="#45603b" strokeWidth="1.2" />
      <g transform="translate(104 108)" fill="#e3a6b2" stroke="#5b4535" strokeWidth="1">
        <circle cx="0" cy="-8" r="6" />
        <circle cx="7.6" cy="-2.5" r="6" />
        <circle cx="4.7" cy="6.5" r="6" />
        <circle cx="-4.7" cy="6.5" r="6" />
        <circle cx="-7.6" cy="-2.5" r="6" />
        <circle cx="0" cy="0" r="3" fill="#f1e2a2" />
      </g>
    </svg>
  );
}

export function VineRight({ style }: { style?: CSSProperties }) {
  return (
    <svg width="230" height="230" viewBox="0 0 220 220" fill="none" aria-hidden="true" style={{ ...style, transform: "scaleX(-1)" }}>
      <path d="M10 210 C40 150 30 100 80 80 S150 60 160 20" stroke="#5b4535" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M160 20 c18 -6 28 12 15 18 c-8 3 -12 -5 -6 -8" stroke="#5b4535" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M80 80 c-10 -20 -30 -22 -40 -10 c14 4 26 10 40 10z" fill="#9bb08a" stroke="#45603b" strokeWidth="1.2" />
      <path d="M45 140 c20 -6 30 -24 22 -36 c-8 12 -18 22 -22 36z" fill="#9bb08a" stroke="#45603b" strokeWidth="1.2" />
      <path d="M130 40 l4 -10 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4z" fill="#f1e2a2" stroke="#5b4535" strokeWidth="1" />
    </svg>
  );
}

export function Divider() {
  return (
    <svg width="200" height="24" viewBox="0 0 200 24" fill="none" aria-hidden="true">
      <path
        d="M100 12 C84 2 68 22 52 12 S20 4 4 12 M100 12 C116 2 132 22 148 12 S180 4 196 12"
        stroke="#5b4535"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <circle cx="100" cy="12" r="4" fill="#e3a6b2" stroke="#5b4535" />
    </svg>
  );
}

export function Peony({ size = 72 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-36 -36 72 72" aria-hidden="true">
      <g fill="#e3a6b2" stroke="#5b4535" strokeWidth="1.2">
        <circle cx="0" cy="-14" r="11" />
        <circle cx="13.3" cy="-4.3" r="11" />
        <circle cx="8.2" cy="11.3" r="11" />
        <circle cx="-8.2" cy="11.3" r="11" />
        <circle cx="-13.3" cy="-4.3" r="11" />
        <circle r="6" fill="#f1e2a2" />
      </g>
    </svg>
  );
}

export function OutfitsCurl() {
  return (
    <svg width="260" height="60" viewBox="0 0 260 60" fill="none" aria-hidden="true" style={{ display: "block", margin: "0 auto 20px" }}>
      <path d="M130 40 C108 20 86 52 64 34 S28 18 8 34" stroke="#5b4535" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M130 40 C152 20 174 52 196 34 S232 18 252 34" stroke="#5b4535" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M64 34 c-4 -14 10 -20 14 -10 M196 34 c4 -14 -10 -20 -14 -10" stroke="#5b4535" strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M96 30 c-2 -12 10 -18 18 -12 c-8 2 -14 6 -18 12z M164 30 c2 -12 -10 -18 -18 -12 c8 2 14 6 18 12z"
        fill="#9bb08a"
        stroke="#45603b"
        strokeWidth="1.1"
      />
      <g transform="translate(130 22)" fill="#e3a6b2" stroke="#5b4535" strokeWidth="1">
        <circle cx="0" cy="-7" r="5.5" />
        <circle cx="6.7" cy="-2.2" r="5.5" />
        <circle cx="4.1" cy="5.7" r="5.5" />
        <circle cx="-4.1" cy="5.7" r="5.5" />
        <circle cx="-6.7" cy="-2.2" r="5.5" />
        <circle r="2.8" fill="#f1e2a2" />
      </g>
    </svg>
  );
}

export function ShopVine({ style }: { style?: CSSProperties }) {
  return (
    <svg width="180" height="140" viewBox="0 0 180 140" fill="none" aria-hidden="true" style={style}>
      <path d="M170 130 C150 90 160 60 120 50 S60 40 50 10" stroke="#5b4535" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M120 50 c6 -16 24 -18 32 -6 c-12 0 -22 2 -32 6z" fill="#9bb08a" stroke="#45603b" strokeWidth="1.1" />
      <path d="M150 96 c-16 -4 -24 -18 -18 -28 c6 10 14 18 18 28z" fill="#9bb08a" stroke="#45603b" strokeWidth="1.1" />
      <g transform="translate(50 14)" fill="#e3a6b2" stroke="#5b4535" strokeWidth="1">
        <circle cx="0" cy="-6" r="5" />
        <circle cx="5.7" cy="-1.9" r="5" />
        <circle cx="3.5" cy="4.9" r="5" />
        <circle cx="-3.5" cy="4.9" r="5" />
        <circle cx="-5.7" cy="-1.9" r="5" />
        <circle r="2.5" fill="#f1e2a2" />
      </g>
    </svg>
  );
}

export function Dress({ fill = "#e3a6b2", height = 96, width = 64 }: { fill?: string; height?: number; width?: number }) {
  return (
    <svg width={width} height={height} viewBox="0 0 64 96" fill="none" aria-hidden="true">
      <path
        d="M32 6 c-5 0 -5 7 0 8 M32 14 L8 26 H56 Z"
        stroke="#5b4535"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22 26 C22 40 26 44 24 50 L10 90 H54 L40 50 C38 44 42 40 42 26"
        stroke="#5b4535"
        strokeWidth="1.4"
        strokeLinejoin="round"
        fill={fill}
      />
    </svg>
  );
}
