"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "../site/Icon";

export function SideNav({ label, items }: { label: string; items: { href: string; label: string; icon: IconName }[] }) {
  const path = usePathname();
  return <nav aria-label={label}>{items.map((i) => <Link key={i.href} className="nv" href={i.href} aria-current={path === i.href ? "page" : undefined}><Icon name={i.icon} size={22} />{i.label}</Link>)}</nav>;
}
