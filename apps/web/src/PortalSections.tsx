"use client";

import { useEffect, useId, type ReactNode } from "react";
import styles from "./portal-workspace.module.css";

const sections = ["Overview", "Review", "Request meeting", "Payment"] as const;
export type PortalSection = typeof sections[number];

export function PortalSections({ section, onChange, cues, children }: {
  section: PortalSection;
  onChange: (section: PortalSection) => void;
  cues?: Partial<Record<PortalSection, string>>;
  children: Record<PortalSection, ReactNode>;
}) {
  const id = useId();
  // Keys 1-4 switch sections, unless the person is typing.
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      const next = sections[Number(event.key) - 1];
      if (next) onChange(next);
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [onChange]);
  return <>
    <nav className={styles.navigation} aria-label="Project sections">
      {sections.map((name, index) => <button key={name} type="button"
        aria-current={section === name ? "true" : undefined} aria-keyshortcuts={String(index + 1)} title={`${name} · press ${index + 1}`}
        aria-controls={id} onClick={() => onChange(name)}>
        <span>{name}</span>{cues?.[name] && <small>{cues[name]}</small>}
      </button>)}
    </nav>
    <div id={id} className={styles.content} key={section}>{children[section]}</div>
  </>;
}
