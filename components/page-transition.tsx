"use client";

import { useRouter, usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// Interstitial beat: hold the screen for the duration of the rose line-draw animation plus a
// brief rest, then navigate. On pathname change we fade out over OUT_MS and unmount.
const IN_HOLD_MS = 1900;
const OUT_MS = 420;

type Phase = "idle" | "in" | "out";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  // Admin routes don't need the storefront's rose-sketch interstitial.
  if (pathname?.startsWith("/admin")) return <>{children}</>;

  return <PageTransitionInner router={router} pathname={pathname}>{children}</PageTransitionInner>;
}

function PageTransitionInner({
  children,
  router,
  pathname,
}: {
  children: React.ReactNode;
  router: ReturnType<typeof useRouter>;
  pathname: string | null;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [reducedMotion, setReducedMotion] = useState(false);
  const pendingHref = useRef<string | null>(null);
  const phaseRef = useRef<Phase>("idle");

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;

      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname) return;

      // Reduced motion: skip the interstitial entirely and let the anchor navigate natively.
      if (reducedMotion) return;

      // Swallow the event so Next's <Link> handler (registered via React's delegated event
      // system) never runs — otherwise it preventDefaults + router.pushes immediately and
      // our interstitial has no chance to show.
      e.preventDefault();
      e.stopPropagation();

      // If a transition is already running, don't start another one.
      if (phaseRef.current !== "idle") return;

      pendingHref.current = url.pathname + url.search + url.hash;
      setPhase("in");

      window.setTimeout(() => {
        const next = pendingHref.current;
        if (next) {
          pendingHref.current = null;
          router.push(next);
        }
      }, IN_HOLD_MS);
    }

    // Capture phase so we beat React's delegated listeners (which Next's <Link> uses).
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router, reducedMotion]);

  useEffect(() => {
    // When the route finally changes, start the fade-out and schedule unmount.
    if (phase !== "in") return;
    setPhase("out");
    const t = window.setTimeout(() => setPhase("idle"), OUT_MS);
    return () => clearTimeout(t);
  }, [pathname]);

  return (
    <>
      {phase !== "idle" && (
        <div className={`route-screen ${phase}`} aria-hidden="true">
          <div className="route-screen-center">
            <span className="blob blob-rose" aria-hidden="true" />
            <span className="blob blob-sage" aria-hidden="true" />
            <span className="blob blob-butter" aria-hidden="true" />
            <svg
              className="rose-sketch"
              viewBox="0 0 240 320"
              width="260"
              height="346"
              aria-hidden="true"
            >
              <defs>
                <filter
                  id="roseRough"
                  x="-6%"
                  y="-6%"
                  width="112%"
                  height="112%"
                >
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.9"
                    numOctaves="2"
                    seed="4"
                    result="noise"
                  />
                  <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" />
                </filter>
              </defs>
              <g
                stroke="currentColor"
                strokeWidth="1.6"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#roseRough)"
              >
                <path className="r r-stem" pathLength="1" d="M120 300 C118 268 123 238 120 212" />
                <path className="r r-leaf-l" pathLength="1" d="M118 258 C96 252 78 238 70 220 C84 228 104 244 118 258 Z" />
                <path className="r r-leaf-r" pathLength="1" d="M122 276 C146 270 164 256 172 236 C158 246 138 262 122 276 Z" />
                <path className="r r-cup" pathLength="1" d="M60 136 C46 94 84 58 118 62 C152 66 190 92 180 130 C198 172 160 206 116 200 C70 194 46 168 60 136 Z" />
                <path className="r r-p1" pathLength="1" d="M78 128 C82 100 103 90 122 100" />
                <path className="r r-p2" pathLength="1" d="M122 100 C148 92 168 114 170 142" />
                <path className="r r-p3" pathLength="1" d="M170 142 C170 168 148 182 126 178" />
                <path className="r r-p4" pathLength="1" d="M126 178 C104 176 82 160 82 134" />
                <path className="r r-swirl" pathLength="1" d="M100 128 C96 116 112 106 126 112 C138 120 132 138 116 138 C106 136 102 124 112 120" />
                <path className="r r-center" pathLength="1" d="M114 126 C110 124 108 130 112 132 C116 132 118 128 114 126" />
              </g>
            </svg>
          </div>
        </div>
      )}
      <div key={pathname} className="page-enter">
        {children}
      </div>
    </>
  );
}
