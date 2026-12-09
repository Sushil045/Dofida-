"use client";

import { usePathname } from "next/navigation";
import styles from "./blueprint.module.css";

const pages = [
  { label: "Home", href: "/" },
  { label: "Services", href: "/services" },
  { label: "Work", href: "/work" },
  { label: "About", href: "/about" },
  { label: "Pricing", href: "/pricing" },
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
