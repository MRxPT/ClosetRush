"use client";

/**
 * AdminShell — Reusable management panel layout.
 *
 * Used by: /admin, /warehouse, /logistics
 *
 * Provides:
 *   - Dark sidebar with grouped navigation
 *   - Responsive mobile drawer + backdrop
 *   - Top header with page title and mobile menu toggle
 *   - Isolated .mgmt-shell design token scope
 *   - No storefront CSS interference
 *
 * Props:
 *   activeTab      string   — currently active tab identifier
 *   onTabChange    fn       — called with tab name when nav item clicked
 *   navGroups      array    — [ { label, items: [{ name, icon, href? }] } ]
 *   pageTitle      string   — displayed in top header
 *   user           object   — { name, role }
 *   onLogout       fn       — logout handler
 *   role           string   — "admin" | "warehouse" | "logistics"
 *   children       ReactNode— tab content
 */

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Menu, X, Home, LogOut } from "lucide-react";
import "../../admin/admin.css";

const ROLE_LABELS = {
  admin:      "Admin",
  warehouse:  "Warehouse",
  logistics:  "Logistics",
};

export default function AdminShell({
  activeTab,
  onTabChange,
  navGroups = [],
  pageTitle = "Dashboard",
  user,
  onLogout,
  role = "admin",
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  /* Close sidebar on ESC */
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") setSidebarOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleTabChange = (name) => {
    onTabChange?.(name);
    setSidebarOpen(false);
  };

  const avatarLetter = user?.name?.charAt(0)?.toUpperCase() || "A";

  return (
    <div className="mgmt-shell admin-theme">

      {/* ── Mobile backdrop ───────────────────────────────── */}
      <div
        className={`mgmt-backdrop${sidebarOpen ? " open" : ""}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      {/* ── Sidebar ───────────────────────────────────────── */}
      <aside
        className={`mgmt-sidebar${sidebarOpen ? " open" : ""}`}
        aria-label="Management navigation"
      >
        {/* Header */}
        <div className="mgmt-sidebar-header">
          <Link href="/" className="mgmt-brand" onClick={() => setSidebarOpen(false)}>
            <img src="/logo.png" alt="ClosetRush" className="mgmt-brand-logo" />
            <span className="mgmt-brand-name">ClosetRush</span>
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span className="mgmt-sidebar-badge">{ROLE_LABELS[role] || role}</span>
            <button
              type="button"
              className="mgmt-menu-btn"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close menu"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* User */}
        {user && (
          <div className="mgmt-sidebar-user">
            <div className="mgmt-avatar" aria-hidden="true">{avatarLetter}</div>
            <div style={{ overflow: "hidden", minWidth: 0 }}>
              <div className="mgmt-user-name">{user.name}</div>
              <div className="mgmt-user-role">{user.role}</div>
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav className="mgmt-nav" aria-label="Primary navigation">
          {navGroups.map((group) => (
            <div key={group.label} className="mgmt-nav-group">
              {group.label && (
                <span className="mgmt-nav-group-label">{group.label}</span>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.name;

                if (item.href) {
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      className={`mgmt-nav-item${isActive ? " active" : ""}`}
                      onClick={() => setSidebarOpen(false)}
                    >
                      {Icon && <Icon size={15} className="mgmt-nav-icon" aria-hidden="true" />}
                      <span>{item.name}</span>
                    </Link>
                  );
                }

                return (
                  <button
                    key={item.name}
                    type="button"
                    className={`mgmt-nav-item${isActive ? " active" : ""}`}
                    onClick={() => handleTabChange(item.name)}
                    aria-current={isActive ? "page" : undefined}
                  >
                    {Icon && <Icon size={15} className="mgmt-nav-icon" aria-hidden="true" />}
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="mgmt-sidebar-footer">
          <Link
            href="/"
            className="mgmt-nav-item"
            onClick={() => setSidebarOpen(false)}
          >
            <Home size={15} className="mgmt-nav-icon" aria-hidden="true" />
            <span>Storefront</span>
          </Link>
          {onLogout && (
            <button
              type="button"
              className="mgmt-nav-item"
              onClick={onLogout}
              style={{ color: "rgba(239,68,68,0.85)" }}
            >
              <LogOut size={15} className="mgmt-nav-icon" aria-hidden="true" />
              <span>Log Out</span>
            </button>
          )}
        </div>
      </aside>

      {/* ── Main area ─────────────────────────────────────── */}
      <div className="mgmt-main">

        {/* Top bar */}
        <header className="mgmt-topbar">
          <button
            type="button"
            className="mgmt-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
            aria-expanded={sidebarOpen}
          >
            <Menu size={18} />
          </button>
          <h1 className="mgmt-topbar-title">{pageTitle}</h1>
          {user && (
            <div
              className="mgmt-avatar"
              style={{ width: 30, height: 30, fontSize: "0.75rem", borderRadius: 6, flexShrink: 0 }}
              title={user.name}
              aria-hidden="true"
            >
              {avatarLetter}
            </div>
          )}
        </header>

        {/* Content */}
        <main className="mgmt-content" id="mgmt-content-area">
          {children}
        </main>
      </div>
    </div>
  );
}
