"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { VineLeft, VineRight } from "@/components/ornaments";

const SPLASH_KEY = "dt:splash-seen";
const SPLASH_DURATION = 2400;

export function Splash() {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin") ?? false;

  const [mounted, setMounted] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (isAdmin) {
      setDone(true);
      return;
    }
    try {
      if (sessionStorage.getItem(SPLASH_KEY)) {
        setDone(true);
        return;
      }
    } catch {
      // sessionStorage unavailable — show splash anyway
    }

    setMounted(true);

    const exitTimer = setTimeout(() => setExiting(true), SPLASH_DURATION - 500);
    const doneTimer = setTimeout(() => {
      try {
        sessionStorage.setItem(SPLASH_KEY, "1");
      } catch {}
      setDone(true);
    }, SPLASH_DURATION);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [isAdmin]);

  if (done || isAdmin) return null;

  return (
    <div
      className={`splash${mounted ? " in" : ""}${exiting ? " out" : ""}`}
      aria-hidden="true"
    >
      <VineLeft style={{ position: "absolute", left: "clamp(-40px, -4vw, 0px)", top: "8vh" }} />
      <VineRight style={{ position: "absolute", right: "clamp(-40px, -4vw, 0px)", top: "8vh" }} />

      <div className="splash-stage">
        <p className="splash-eyebrow display">once upon a bangle…</p>
        <h1 className="splash-wordmark display">
          distrac<span className="dot">.</span>t
        </h1>
        <p className="splash-tag display">a little garden of vintage treasures</p>
        <div className="splash-rule" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
}
