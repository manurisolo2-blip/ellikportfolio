"use client";

import React, { useEffect } from "react";
import Lenis from "lenis";
import { MotionConfig, cancelFrame, frame } from "framer-motion";
import { isScrollLocked } from "@/lib/scrollLock";

declare global {
  interface Window {
    __ellikLenis?: Lenis;
  }
}

interface SmoothScrollProps {
  children: React.ReactNode;
}

export function SmoothScroll({ children }: SmoothScrollProps) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const lenis = new Lenis({
      lerp: 0.082,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.25,
      smoothWheel: true,
      syncTouch: false,
      anchors: true,
    });

    window.__ellikLenis = lenis;
    if (isScrollLocked()) {
      lenis.stop();
    }

    let isRunning = false;

    const update = (data: { timestamp: number }) => {
      lenis.raf(data.timestamp);
    };

    const startLoop = () => {
      if (!isRunning) {
        isRunning = true;
        frame.update(update, true);
      }
    };

    const stopLoop = () => {
      if (isRunning) {
        isRunning = false;
        cancelFrame(update);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    if (!document.hidden) {
      startLoop();
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      stopLoop();
      if (window.__ellikLenis === lenis) {
        delete window.__ellikLenis;
      }
      lenis.destroy();
    };
  }, []);

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
