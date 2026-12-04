let lockCount = 0;

export function isScrollLocked(): boolean {
  return lockCount > 0;
}

export function lockScroll(): () => void {
  lockCount++;
  if (lockCount === 1 && typeof document !== "undefined") {
    document.body.style.overflow = "hidden";
    window.__ellikLenis?.stop();
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0 && typeof document !== "undefined") {
      document.body.style.overflow = "";
      window.__ellikLenis?.start();
    }
  };
}
