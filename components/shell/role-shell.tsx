"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import type { NavItem } from "@/lib/navigation";

type RoleShellProps = {
  roleLabel: string;
  productLabel: string;
  navItems: NavItem[];
  children: ReactNode;
};

export function RoleShell({
  roleLabel,
  productLabel,
  navItems,
  children,
}: RoleShellProps) {
  const pathname = usePathname();

  return (
    <div className="app-shell py-6 sm:py-8">
      <div className="app-container grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="app-sidebar flex min-h-[calc(100vh-64px)] flex-col p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500 text-sm font-bold tracking-[0.18em] text-white">
              IB
            </div>
            <div>
              <p className="text-xl font-semibold tracking-tight text-brand-700">
                Icebrkr
              </p>
              <p className="text-sm text-app-muted">{productLabel}</p>
            </div>
          </div>

          <nav className="mt-8 space-y-2">
            {navItems.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== `/${roleLabel.toLowerCase()}` &&
                  pathname.startsWith(item.href));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nav-pill ${isActive ? "is-active" : ""}`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      isActive ? "bg-brand-500" : "bg-brand-300"
                    }`}
                  />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <section className="space-y-6">{children}</section>
      </div>
    </div>
  );
}
