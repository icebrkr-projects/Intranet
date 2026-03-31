/* eslint-disable react-hooks/set-state-in-effect, react-hooks/static-components */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import type { ReactNode } from "react";
import type { NavItem } from "@/lib/navigation";
import { useAuth } from "@/hooks/useAuth";

type RoleShellProps = {
  roleLabel: string;
  productLabel: string;
  navItems: NavItem[];
  pageTitle?: string;
  pageSubtitle?: string;
  children: ReactNode;
};

const SHELL_CSS = `
  @keyframes shellSlideIn {
    from { transform: translateX(-100%); opacity: 0; }
    to   { transform: translateX(0);    opacity: 1; }
  }
  @keyframes shellFadeIn {
    from { opacity: 0; }
    to   { opacity: 1; }
  }
  @keyframes shellSlideOut {
    from { transform: translateX(0);    opacity: 1; }
    to   { transform: translateX(-100%); opacity: 0; }
  }
  @keyframes shellFadeOut {
    from { opacity: 1; }
    to   { opacity: 0; }
  }

  .shell-sidebar-desktop {
    display: flex;
  }
  .shell-sidebar-mobile-backdrop {
    display: none;
  }
  .shell-hamburger {
    display: none;
  }
  .shell-search-input {
    width: 220px;
  }
  .shell-avatar-name {
    display: inline;
  }

  /* Flex overflow fix — prevents children from blowing past container */
  .shell-main-pad {
    width: 0;
    overflow-x: hidden;
  }
  /* Ensure page content never overflows */
  .shell-main-pad > main {
    width: 100%;
    box-sizing: border-box;
    overflow: hidden;
  }

  /* Tablet */
  @media (max-width: 900px) {
    .shell-sidebar-desktop {
      display: none !important;
    }
    .shell-hamburger {
      display: flex !important;
    }
    .shell-search-input {
      width: 160px !important;
    }
  }

  /* Mobile */
  @media (max-width: 540px) {
    .shell-search-input {
      display: none !important;
    }
    .shell-avatar-name {
      display: none !important;
    }
    .shell-header-right-gap {
      gap: 8px !important;
    }
    .shell-main-pad {
      padding: 12px !important;
    }
    .shell-header-pad {
      padding: 10px 14px !important;
    }
  }
`;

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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerClosing, setDrawerClosing] = useState(false);

  function closeDrawer() {
    setDrawerClosing(true);
    setTimeout(() => {
      setDrawerOpen(false);
      setDrawerClosing(false);
    }, 220);
  }

  // Close drawer on route change
  useEffect(() => {
    closeDrawer();
  }, [pathname]);

  // Prevent body scroll when drawer open
  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [drawerOpen]);

  const activeNav = navItems.find(
    (item) =>
      pathname === item.href ||
      (item.href !== "/" && pathname.startsWith(item.href + "/")),
  );
  const derivedTitle = pageTitle ?? activeNav?.label ?? "Dashboard";
  const derivedSubtitle = pageSubtitle ?? roleLabel;

  const userName =
    user?.timetable?.student_info?.name ||
    user?.attendance?.student_info?.name ||
    "Admin";
  const userInitial = userName[0]?.toUpperCase() ?? "A";

  // ── Shared nav content (used in both desktop sidebar & mobile drawer)
  function NavContent({ onLinkClick }: { onLinkClick?: () => void }) {
    return (
      <>
        {/* Logo */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            marginBottom: "32px",
            padding: "0 4px",
          }}
        >
          <div
            style={{
              width: "42px",
              height: "42px",
              borderRadius: "12px",
              background: "linear-gradient(135deg,#0D7377 0%,#14A085 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              boxShadow: "0 6px 16px rgba(13,115,119,0.28)",
            }}
          >
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
              <rect x="4" y="4" width="6" height="14" rx="1.5" fill="white" />
              <rect x="12" y="4" width="6" height="6" rx="1.5" fill="white" opacity="0.8" />
              <rect x="12" y="12" width="6" height="6" rx="1.5" fill="white" opacity="0.6" />
            </svg>
          </div>
          <div>
            <p style={{ fontFamily: "'DM Sans','Segoe UI',sans-serif", fontWeight: 800, fontSize: "16px", color: "#111827", lineHeight: 1.2, margin: 0 }}>
              Icebrkr
            </p>
            <p style={{ fontFamily: "'DM Sans','Segoe UI',sans-serif", fontSize: "10px", color: "#9CA3AF", textTransform: "uppercase", letterSpacing: "0.08em", margin: 0 }}>
              {productLabel}
            </p>
          </div>
        </div>

        {/* Nav items */}
        <nav style={{ display: "flex", flexDirection: "column", gap: "2px", flex: 1 }}>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onLinkClick}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "11px",
                  padding: "10px 14px",
                  borderRadius: "12px",
                  fontSize: "13.5px",
                  fontFamily: "'DM Sans','Segoe UI',sans-serif",
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? "#0D7377" : "#6B7280",
                  background: isActive
                    ? "linear-gradient(135deg,rgba(13,115,119,0.10) 0%,rgba(20,160,133,0.07) 100%)"
                    : "transparent",
                  textDecoration: "none",
                  transition: "all 0.15s ease",
                  borderLeft: isActive ? "3px solid #0D7377" : "3px solid transparent",
                  marginBottom: "1px",
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    (e.currentTarget as HTMLAnchorElement).style.background = "#F9FAFB";
                    (e.currentTarget as HTMLAnchorElement).style.color = "#374151";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    (e.currentTarget as HTMLAnchorElement).style.background = "transparent";
                    (e.currentTarget as HTMLAnchorElement).style.color = "#6B7280";
                  }
                }}
              >
                <span style={{ width: "18px", height: "18px", display: "flex", alignItems: "center", justifyContent: "center", opacity: isActive ? 1 : 0.55, flexShrink: 0 }}>
                  {item.icon ?? (
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                  )}
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Bottom */}
        <div style={{ display: "flex", flexDirection: "column", gap: "2px", paddingTop: "12px", borderTop: "1px solid #F3F4F6" }}>
          <Link
            href="/settings"
            onClick={onLinkClick}
            style={{ display: "flex", alignItems: "center", gap: "11px", padding: "10px 14px", borderRadius: "12px", fontSize: "13.5px", fontFamily: "'DM Sans','Segoe UI',sans-serif", fontWeight: 500, color: "#6B7280", textDecoration: "none", borderLeft: "3px solid transparent", transition: "background 0.15s" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLAnchorElement).style.background = "#F9FAFB"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLAnchorElement).style.background = "transparent"; }}
          >
            <span style={{ width: 18, height: 18, display: "flex", alignItems: "center", justifyContent: "center", opacity: 0.55, flexShrink: 0 }}>
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.5" />
                <path d="M8 1v2M8 13v2M1 8h2M13 8h2M2.93 2.93l1.41 1.41M11.66 11.66l1.41 1.41M2.93 13.07l1.41-1.41M11.66 4.34l1.41-1.41" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </span>
            Settings
          </Link>

          <button
            onClick={() => { onLinkClick?.(); logout(); }}
            style={{ display: "flex", alignItems: "center", gap: "11px", padding: "10px 14px", borderRadius: "12px", fontSize: "13.5px", fontFamily: "'DM Sans','Segoe UI',sans-serif", fontWeight: 500, color: "#EF4444", background: "none", border: "none", cursor: "pointer", textAlign: "left", borderLeft: "3px solid transparent", width: "100%", transition: "background 0.15s" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "#FEF2F2"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}
          >
            <span style={{ width: 18, height: 18, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                <path d="M6 14H3a1 1 0 01-1-1V3a1 1 0 011-1h3M11 11l3-3-3-3M14 8H6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            Logout
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{SHELL_CSS}</style>

      <div style={{ minHeight: "100vh", display: "flex", backgroundColor: "#EEF2F6" }}>

        {/* ── Desktop Sidebar ──────────────────────────────────────── */}
        <aside
          className="shell-sidebar-desktop"
          style={{
            width: "220px",
            flexShrink: 0,
            backgroundColor: "#ffffff",
            padding: "24px 16px",
            boxShadow: "1px 0 0 0 #E5E7EB",
            flexDirection: "column",
            position: "sticky",
            top: 0,
            height: "100vh",
            overflowY: "auto",
          }}
        >
          <NavContent />
        </aside>

        {/* ── Mobile Drawer Backdrop ───────────────────────────────── */}
        {(drawerOpen || drawerClosing) && (
          <div
            onClick={closeDrawer}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 200,
              background: "rgba(17,24,39,0.45)",
              backdropFilter: "blur(3px)",
              animation: drawerClosing ? "shellFadeOut 0.22s ease forwards" : "shellFadeIn 0.22s ease forwards",
            }}
          />
        )}

        {/* ── Mobile Drawer ────────────────────────────────────────── */}
        {(drawerOpen || drawerClosing) && (
          <aside
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              bottom: 0,
              zIndex: 300,
              width: "260px",
              backgroundColor: "#ffffff",
              padding: "24px 16px",
              display: "flex",
              flexDirection: "column",
              boxShadow: "4px 0 24px rgba(0,0,0,0.12)",
              overflowY: "auto",
              animation: drawerClosing
                ? "shellSlideOut 0.22s ease forwards"
                : "shellSlideIn 0.24s cubic-bezier(0.34,1.2,0.64,1) forwards",
            }}
          >
            {/* Close button */}
            <button
              onClick={closeDrawer}
              style={{
                position: "absolute",
                top: "14px",
                right: "14px",
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                border: "none",
                background: "#F3F4F6",
                color: "#6B7280",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                fontSize: "18px",
                fontWeight: 600,
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "#E5E7EB"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "#F3F4F6"; }}
            >
              ×
            </button>
            <NavContent onLinkClick={closeDrawer} />
          </aside>
        )}

        {/* ── Right Panel ──────────────────────────────────────────── */}
        <div
          className="shell-main-pad"
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            minWidth: 0,
            width: 0,           /* ← flex overflow fix */
            padding: "20px 24px",
            overflow: "visible",
          }}
        >
          {/* ── Top Navbar ─────────────────────────────────────────── */}
          <header
            className="shell-header-pad"
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "14px",
              padding: "12px 20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
              flexShrink: 0,
              gap: "12px",
            }}
          >
            {/* Left: Hamburger (mobile) + Title */}
            <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
              {/* Hamburger */}
              <button
                className="shell-hamburger"
                onClick={() => setDrawerOpen(true)}
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#F3F4F6",
                  display: "none",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  color: "#374151",
                  flexShrink: 0,
                  transition: "background 0.15s",
                }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "#E5E7EB"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "#F3F4F6"; }}
                aria-label="Open menu"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M2 4.5h14M2 9h14M2 13.5h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>

              <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                <h1 style={{ fontFamily: "'DM Sans','Segoe UI',sans-serif", fontWeight: 700, fontSize: "17px", color: "#111827", margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {derivedTitle}
                </h1>
                <span style={{ fontSize: "11px", fontFamily: "'DM Sans','Segoe UI',sans-serif", fontWeight: 600, color: "#0D7377", backgroundColor: "#E6F4F4", padding: "3px 10px", borderRadius: "20px", letterSpacing: "0.04em", textTransform: "uppercase", whiteSpace: "nowrap", flexShrink: 0 }}>
                  {derivedSubtitle}
                </span>
              </div>
            </div>

            {/* Right: Search + icons + avatar */}
            <div className="shell-header-right-gap" style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
              {/* Search */}
              <div style={{ position: "relative" }}>
                <svg width="14" height="14" viewBox="0 0 15 15" fill="none" style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", color: "#9CA3AF", pointerEvents: "none" }}>
                  <circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M10 10l3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
                <input
                  type="text"
                  placeholder="Search events..."
                  className="shell-search-input"
                  style={{ paddingLeft: "32px", paddingRight: "14px", paddingTop: "7px", paddingBottom: "7px", border: "1px solid #E5E7EB", borderRadius: "50px", fontSize: "13px", fontFamily: "'DM Sans','Segoe UI',sans-serif", color: "#374151", backgroundColor: "#F9FAFB", outline: "none", transition: "border 0.15s, box-shadow 0.15s" }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = "#0D7377"; e.currentTarget.style.boxShadow = "0 0 0 3px rgba(13,115,119,0.1)"; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = "#E5E7EB"; e.currentTarget.style.boxShadow = "none"; }}
                />
              </div>

              {/* Bell */}
              <button style={{ width: "34px", height: "34px", borderRadius: "50%", border: "none", backgroundColor: "#F3F4F6", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#6B7280", flexShrink: 0 }}>
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                  <path d="M8 1a5 5 0 00-5 5v3l-1.5 2h13L13 9V6a5 5 0 00-5-5z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                  <path d="M6.5 13a1.5 1.5 0 003 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
              </button>

              {/* Help */}
              <button style={{ width: "34px", height: "34px", borderRadius: "50%", border: "none", backgroundColor: "#F3F4F6", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#6B7280", flexShrink: 0 }}>
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                  <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M6 6.5C6 5.4 6.9 4.5 8 4.5s2 .9 2 2c0 1.5-2 1.5-2 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  <circle cx="8" cy="11.5" r="0.6" fill="currentColor" />
                </svg>
              </button>

              {/* Avatar + Name */}
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                <div style={{ width: "34px", height: "34px", borderRadius: "50%", background: "linear-gradient(135deg,#0D7377 0%,#14A085 100%)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: "13px", fontWeight: 700, boxShadow: "0 2px 8px rgba(13,115,119,0.25)", flexShrink: 0 }}>
                  {userInitial}
                </div>
                <span className="shell-avatar-name" style={{ fontSize: "13px", fontFamily: "'DM Sans','Segoe UI',sans-serif", color: "#374151", fontWeight: 600, whiteSpace: "nowrap" }}>
                  {userName.split(" ")[0]}
                </span>
              </div>
            </div>
          </header>

          {/* Page content */}
          <main style={{ marginTop: "20px", flex: 1, minHeight: 0, width: "100%", overflow: "visible" }}>
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
