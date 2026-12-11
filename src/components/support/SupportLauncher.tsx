"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { ChevronDown, X } from "lucide-react";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import { cn } from "@/lib/utils/cn";
import { getLauncherContext } from "./launcher-context";
import styles from "./concierge.module.css";

// Keep the bilingual guide library and conversation UI out of the initial page bundle.
const ConciergePanel = dynamic(() => import("./ConciergePanel"), {
  loading: () => <div role="status" className={styles.loading}><span aria-hidden="true" className="parsory-spinner mr-2 size-5 align-middle" />Opening Ask Parsory…</div>,
});

export function SupportLauncher() {
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [visited, setVisited] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [promptPath, setPromptPath] = useState("");
  const [tucked, setTucked] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const hidden = /^\/(support|access)(\/|$)/.test(path);
  const roadmap = path.startsWith("/roadmap");
  const context = getLauncherContext(path);

  useEffect(() => {
    if (hidden || dismissed || roadmap) return;
    const timer = window.setTimeout(() => setPromptPath(path), 6000);
    return () => window.clearTimeout(timer);
  }, [path, dismissed, hidden, roadmap]);

  // On phones the launcher steps aside while the visitor reads downward and
  // returns on any upward scroll or near the top, like the Safari toolbar.
  useEffect(() => {
    if (hidden) return;
    const phone = window.matchMedia("(max-width: 767px)");
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const delta = y - lastY;
      if (y > 160 && Math.abs(delta) < 8) return;
      lastY = y;
      setTucked(phone.matches && y > 160 && delta > 0);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const onBreakpoint = () => {
      if (!phone.matches) setTucked(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    phone.addEventListener("change", onBreakpoint);
    return () => {
      window.removeEventListener("scroll", onScroll);
      phone.removeEventListener("change", onBreakpoint);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [hidden]);

  // Mobile keyboards can shrink the visible viewport without moving fixed elements.
  useEffect(() => {
    const viewport = window.visualViewport;
    const element = root.current;
    if (!open || hidden || !viewport || !element) return;
    const align = () => {
      if (viewport.scale !== 1) return;
      const covered = Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height);
      element.style.setProperty("--keyboard-inset", `${covered}px`);
      element.style.setProperty("--visible-height", `${viewport.height}px`);
    };
    align();
    viewport.addEventListener("resize", align);
    viewport.addEventListener("scroll", align);
    return () => {
      viewport.removeEventListener("resize", align);
      viewport.removeEventListener("scroll", align);
      element.style.removeProperty("--keyboard-inset");
      element.style.removeProperty("--visible-height");
    };
  }, [open, hidden]);

  if (hidden) return null;

  const showPrompt = promptPath === path && !dismissed && !open;
  const closePanel = (restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true }));
  };

  return (
    <div ref={root} className={cn(styles.root, roadmap && styles.roadmap, tucked && !open && styles.tucked)}>
      {visited && <ConciergePanel open={open} pathname={path} ctx={context} onClose={closePanel} />}
      <div className={cn(styles.dock, open && styles.dockOpen)}>
        <button
          ref={launcher}
          type="button"
          onPointerEnter={() => void import("./ConciergePanel")}
          onFocus={() => void import("./ConciergePanel")}
          onClick={() => {
            if (open) return closePanel(true);
            setVisited(true);
            setDismissed(true);
            setOpen(true);
          }}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls={open ? "parsory-ask-dialog" : undefined}
          aria-label={open ? "Close Ask Parsory" : "Open Ask Parsory"}
          className={styles.launchButton}
        >
          <span className={styles.seal} aria-hidden="true">
            {open ? <ChevronDown size={18} /> : <ParsoryRibbonLogo size={23} />}
          </span>
          {showPrompt && <span className={styles.nudge} aria-hidden="true" />}
          {!open && (
            <span className={styles.launchText}>
              <span>Ask Parsory</span>
              {showPrompt && <span className={styles.prompt}>{context.prompt}</span>}
            </span>
          )}
        </button>
        {showPrompt && (
          <button type="button" className={styles.dismiss} aria-label="Dismiss prompt" onClick={() => setDismissed(true)}>
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
