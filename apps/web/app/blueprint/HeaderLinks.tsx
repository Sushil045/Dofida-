"use client";

import { usePathname } from "next/navigation";
import styles from "./blueprint.module.css";

const pages = [
  { label: "Services", href: "/blueprint/services" },
  { label: "Work", href: "/blueprint/work" },
  { label: "About", href: "/blueprint/about" },
  { label: "Pricing", href: "/blueprint/pricing" },
];

export default function HeaderLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return <>{pages.map(page => (
    <a key={page.href} className={styles.pageLink} href={page.href}
      aria-current={pathname === page.href ? "page" : undefined} onClick={onNavigate}>
      {page.label}
    </a>
  ))}</>;
}
