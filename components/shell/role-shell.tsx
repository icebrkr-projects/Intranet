"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { NavItem } from "@/lib/navigation";
import { useAuth } from "@/hooks/useAuth";

type RoleShellProps = {
  roleLabel: string;
  productLabel: string;
  navItems: NavItem[];
  pageTitle?: string; // e.g. "Weekly Schedule", "Edit Profile", "Dashboard"
  pageSubtitle?: string; // e.g. "Semester 2", "Student Network"
  children: ReactNode;
};

export function RoleShell({
  roleLabel,
  productLabel,
  navItems,
  pageTitle,
  pageSubtitle,
  children,
}: RoleShellProps) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const { user } = useAuth();

  // Derive title from active nav item if not explicitly provided
  const activeNav = navItems.find(
    (item) =>
      pathname === item.href ||
      (item.href !== "/" && pathname.startsWith(item.href + "/")),
  );
  const derivedTitle = pageTitle ?? activeNav?.label ?? "Dashboard";
  const derivedSubtitle = pageSubtitle ?? roleLabel;

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: "#EEF2F6" }}>
      {/* ─── Sidebar ─────────────────────────────────────────────── */}
      <aside
        className="flex flex-col justify-between shrink-0"
        style={{
          width: "220px",
          backgroundColor: "#ffffff",
          padding: "28px 20px",
          boxShadow: "1px 0 0 0 #E5E7EB",
        }}
      >
        {/* Logo block */}
        <div>
          <div className="flex items-center gap-3 mb-10">
            <div
              style={{
                width: "42px",
                height: "42px",
                borderRadius: "10px",
                background: "linear-gradient(135deg, #0D7377 0%, #14A085 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {/* Simple geometric "IB" logo mark */}
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                <rect x="4" y="4" width="6" height="14" rx="1.5" fill="white" />
                <rect
                  x="12"
                  y="4"
                  width="6"
                  height="6"
                  rx="1.5"
                  fill="white"
                  opacity="0.8"
                />
                <rect
                  x="12"
                  y="12"
                  width="6"
                  height="6"
                  rx="1.5"
                  fill="white"
                  opacity="0.6"
                />
              </svg>
            </div>
            <div>
              <p
                style={{
                  fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
                  fontWeight: 700,
                  fontSize: "15px",
                  color: "#111827",
                  lineHeight: 1.2,
                }}
              >
                Icebrkr
              </p>
              <p
                style={{
                  fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
                  fontSize: "11px",
                  color: "#9CA3AF",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                {productLabel}
              </p>
            </div>
          </div>

          {/* Nav items */}
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => {
              // Use exact match only — prevents /student matching /student/profile etc.
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    padding: "9px 14px",
                    borderRadius: "10px",
                    fontSize: "14px",
                    fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
                    fontWeight: isActive ? 600 : 400,
                    color: isActive ? "#0D7377" : "#6B7280",
                    backgroundColor: isActive ? "#E6F4F4" : "transparent",
                    textDecoration: "none",
                    transition: "all 0.15s ease",
                    borderLeft: isActive
                      ? "3px solid #0D7377"
                      : "3px solid transparent",
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      (
                        e.currentTarget as HTMLAnchorElement
                      ).style.backgroundColor = "#F9FAFB";
                      (e.currentTarget as HTMLAnchorElement).style.color =
                        "#374151";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      (
                        e.currentTarget as HTMLAnchorElement
                      ).style.backgroundColor = "transparent";
                      (e.currentTarget as HTMLAnchorElement).style.color =
                        "#6B7280";
                    }
                  }}
                >
                  {/* Icon placeholder — replace with actual icons */}
                  <span
                    style={{
                      width: "18px",
                      height: "18px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: isActive ? 1 : 0.6,
                    }}
                  >
                    {item.icon ?? (
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        fill="none"
                      >
                        <circle
                          cx="8"
                          cy="8"
                          r="6"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                      </svg>
                    )}
                  </span>
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom actions */}
        <div className="flex flex-col gap-1">
          <Link
            href="/settings"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "9px 14px",
              borderRadius: "10px",
              fontSize: "14px",
              fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
              color: "#6B7280",
              textDecoration: "none",
              transition: "background 0.15s ease",
              borderLeft: "3px solid transparent",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLAnchorElement).style.backgroundColor =
                "#F9FAFB";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLAnchorElement).style.backgroundColor =
                "transparent";
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <circle
                cx="8"
                cy="8"
                r="2.5"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M8 1v2M8 13v2M1 8h2M13 8h2M2.93 2.93l1.41 1.41M11.66 11.66l1.41 1.41M2.93 13.07l1.41-1.41M11.66 4.34l1.41-1.41"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            Settings
          </Link>

          <button
            onClick={logout}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "9px 14px",
              borderRadius: "10px",
              fontSize: "14px",
              fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
              color: "#EF4444",
              background: "none",
              border: "none",
              cursor: "pointer",
              textAlign: "left",
              transition: "background 0.15s ease",
              borderLeft: "3px solid transparent",
              width: "100%",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                "#FEF2F2";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                "transparent";
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M6 14H3a1 1 0 01-1-1V3a1 1 0 011-1h3M11 11l3-3-3-3M14 8H6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Logout
          </button>
        </div>
      </aside>

      {/* ─── Right panel ─────────────────────────────────────────── */}
      <div
        className="flex flex-col flex-1 min-w-0"
        style={{ padding: "20px 24px" }}
      >
        {/* Top Navbar */}
        <header
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "14px",
            padding: "14px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 1px 3px rgba(0,0,0,0.07)",
            flexShrink: 0,
          }}
        >
          {/* Left: Title + badge */}
          <div className="flex items-center gap-3">
            <h1
              style={{
                fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
                fontWeight: 700,
                fontSize: "17px",
                color: "#111827",
                margin: 0,
              }}
            >
              {derivedTitle}
            </h1>
            <span
              style={{
                fontSize: "11px",
                fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
                fontWeight: 600,
                color: "#0D7377",
                backgroundColor: "#E6F4F4",
                padding: "3px 10px",
                borderRadius: "20px",
                letterSpacing: "0.04em",
                textTransform: "uppercase",
              }}
            >
              {derivedSubtitle}
            </span>
          </div>

          {/* Right: Search + icons + avatar */}
          <div className="flex items-center gap-3">
            {/* Search */}
            <div style={{ position: "relative" }}>
              <svg
                width="15"
                height="15"
                viewBox="0 0 15 15"
                fill="none"
                style={{
                  position: "absolute",
                  left: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#9CA3AF",
                  pointerEvents: "none",
                }}
              >
                <circle
                  cx="6.5"
                  cy="6.5"
                  r="4.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
                <path
                  d="M10 10l3 3"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
              <input
                type="text"
                placeholder="Search events..."
                style={{
                  paddingLeft: "34px",
                  paddingRight: "16px",
                  paddingTop: "8px",
                  paddingBottom: "8px",
                  border: "1px solid #E5E7EB",
                  borderRadius: "50px",
                  fontSize: "13px",
                  fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
                  color: "#374151",
                  backgroundColor: "#F9FAFB",
                  outline: "none",
                  width: "220px",
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = "#0D7377";
                  e.currentTarget.style.boxShadow =
                    "0 0 0 3px rgba(13,115,119,0.1)";
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = "#E5E7EB";
                  e.currentTarget.style.boxShadow = "none";
                }}
              />
            </div>

            {/* Bell icon */}
            <button
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                border: "none",
                backgroundColor: "#F3F4F6",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                color: "#6B7280",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path
                  d="M8 1a5 5 0 00-5 5v3l-1.5 2h13L13 9V6a5 5 0 00-5-5z"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <path
                  d="M6.5 13a1.5 1.5 0 003 0"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            {/* Help icon */}
            <button
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                border: "none",
                backgroundColor: "#F3F4F6",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                color: "#6B7280",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <circle
                  cx="8"
                  cy="8"
                  r="6.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
                <path
                  d="M6 6.5C6 5.4 6.9 4.5 8 4.5s2 .9 2 2c0 1.5-2 1.5-2 3"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <circle cx="8" cy="11.5" r="0.6" fill="currentColor" />
              </svg>
            </button>

            {/* Avatar + Name */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              {/* Avatar */}
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  background:
                    "linear-gradient(135deg, #0D7377 0%, #14A085 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "white",
                  fontSize: "14px",
                  fontWeight: 600,
                }}
              >
                {user?.timetable?.student_info?.name?.[0] || "U"}
              </div>

              {/* Name */}
              <span
                style={{
                  fontSize: "13px",
                  fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
                  color: "#374151",
                  fontWeight: 500,
                }}
              >
                {user?.timetable?.student_info?.name || "Student"}
              </span>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main style={{ marginTop: "20px", flex: 1, minHeight: 0 }}>
          {children}
        </main>
      </div>
    </div>
  );
}
