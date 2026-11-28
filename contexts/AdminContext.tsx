"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { STAFF, BUILTIN_ROLE_NAMES, BUILTIN_ROLES_REF, BUILTIN_ROLE_DEFAULT_PERMISSIONS, grantablePermissionKeys, type CustomRole, type PermissionLevel } from "@/lib/data";

export type AdminRole = "owner" | "frontdesk" | "operator";
export type { CustomRole };

export type AddCustomRoleResult =
  | { ok: true }
  | { ok: false; error: "name-required" | "duplicate" | "no-permissions" };

export type UpdateCustomRoleResult = AddCustomRoleResult;

/** A built-in role's current, editable state — its BUILTIN_ROLES_REF entry
 * layered with whatever the office has overridden. Same shape as a
 * CustomRole so the roles table and the /roles/[id] screen can treat every
 * role uniformly regardless of where it came from. */
export interface BuiltinRoleState {
  slug: string;
  name: string;
  description: string;
  active: boolean;
  permissions: Record<string, PermissionLevel>;
}

interface UserProfile {
  name: string;
  initials: string;
  username: string;
  branch: string;
  branchAr: string;
  roleLabel: string;
  roleLabelAr: string;
  operatorId: string; // national ID used as Tajeer operatorId
}

interface AdminContextValue {
  isDark: boolean;
  toggleDark: () => void;
  dir: "rtl" | "ltr";
  toggleDir: () => void;
  role: AdminRole;
  setRole: (r: AdminRole) => void;
  isLoggedIn: boolean;
  currentUser: UserProfile | null;
  login: (username: string) => void;
  logout: () => void;
  sidebarOpen: boolean;
  setSidebarOpen: (v: boolean) => void;
  /** Desktop-only rail collapse (icon-only vs full width) — separate from
   * sidebarOpen, which is the mobile overlay's show/hide. Persisted across
   * sessions since it's a layout preference, not per-session UI state. */
  sidebarCollapsed: boolean;
  toggleSidebarCollapsed: () => void;
  /** Custom roles defined for this office (tenant) — shared across the Staff
   * & Roles panel and the staff detail page's role picker. */
  customRoles: CustomRole[];
  addCustomRole: (name: string, permissions: Record<string, PermissionLevel>, options?: { description?: string; active?: boolean }) => AddCustomRoleResult;
  updateCustomRole: (id: string, name: string, permissions: Record<string, PermissionLevel>, options?: { description?: string; active?: boolean }) => UpdateCustomRoleResult;
  deleteCustomRole: (id: string) => void;
  /** Flips just the active flag from the roles table's inline toggle —
   * skips the name/permissions validation a full save goes through, since
   * neither of those is changing. */
  setCustomRoleActive: (id: string, active: boolean) => void;
  /** Slugs (from BUILTIN_ROLES_REF) removed from the roles list. Built-in
   * roles have fixed, non-editable permissions, but every one of them except
   * "owner" can still be deleted — Owner is the one role the office can
   * never be left without. */
  hiddenBuiltinRoleSlugs: string[];
  deleteBuiltinRole: (slug: string) => void;
  /** Every built-in role except Owner is now editable the same way a custom
   * role is (name, description, active, per-module permissions) — Owner
   * stays fixed everywhere it's read from, not just hidden in the UI. */
  getBuiltinRoleState: (slug: string) => BuiltinRoleState | undefined;
  updateBuiltinRole: (slug: string, patch: { name?: string; description?: string; active?: boolean; permissions?: Record<string, PermissionLevel> }) => void;
}

const ROLE_LABEL: Record<string, { en: string; ar: string }> = {
  "Owner": { en: "Owner & Administrator", ar: "مالك ومدير النظام" },
  "Manager": { en: "Branch Manager", ar: "مدير فرع" },
  "Front Desk": { en: "Front Desk", ar: "موظف استقبال" },
  "Accountant": { en: "Accountant", ar: "محاسب" },
  "Operator": { en: "Handover Operator", ar: "موظف تشغيل" },
};

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase();
}

function profileFromUsername(username: string): UserProfile | null {
  const staff = STAFF.find((s) => s.username === username);
  if (!staff) return null;
  const label = ROLE_LABEL[staff.role] ?? { en: staff.role, ar: staff.role };
  return {
    name: staff.name,
    initials: initialsOf(staff.name),
    username: staff.username,
    branch: staff.branch,
    branchAr: staff.branch,
    roleLabel: label.en,
    roleLabelAr: label.ar,
    operatorId: staff.idNumber ?? "1028558326",
  };
}

const AdminContext = createContext<AdminContextValue>({
  isDark: false,
  toggleDark: () => {},
  dir: "rtl",
  toggleDir: () => {},
  role: "owner",
  setRole: () => {},
  isLoggedIn: false,
  currentUser: null,
  login: () => {},
  logout: () => {},
  sidebarOpen: false,
  setSidebarOpen: () => {},
  sidebarCollapsed: false,
  toggleSidebarCollapsed: () => {},
  customRoles: [],
  addCustomRole: () => ({ ok: false, error: "name-required" }),
  updateCustomRole: () => ({ ok: false, error: "name-required" }),
  deleteCustomRole: () => {},
  setCustomRoleActive: () => {},
  hiddenBuiltinRoleSlugs: [],
  deleteBuiltinRole: () => {},
  getBuiltinRoleState: () => undefined,
  updateBuiltinRole: () => {},
});

export function AdminProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState(true);
  const [dir, setDir] = useState<"rtl" | "ltr">("rtl");
  const [role, setRole] = useState<AdminRole>("owner");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [customRoles, setCustomRoles] = useState<CustomRole[]>([]);
  const [hiddenBuiltinRoleSlugs, setHiddenBuiltinRoleSlugs] = useState<string[]>([]);
  const [builtinRoleOverrides, setBuiltinRoleOverrides] = useState<
    Record<string, { name?: string; description?: string; active?: boolean; permissions?: Record<string, PermissionLevel> }>
  >({});

  // Creates a role scoped to this office session. Rejects a missing name, a
  // name already used by a built-in or another custom role (case-insensitive
  // — same rule the office's staff usernames already follow), and silently
  // drops any requested permission the creator isn't themselves entitled to
  // grant, so a role can never escalate past its creator's own access.
  function addCustomRole(name: string, permissions: Record<string, PermissionLevel>, options?: { description?: string; active?: boolean }): AddCustomRoleResult {
    const trimmed = name.trim();
    if (!trimmed) return { ok: false, error: "name-required" };

    const normalized = trimmed.toLowerCase();
    const isDuplicate =
      BUILTIN_ROLE_NAMES.some((n) => n.toLowerCase() === normalized) ||
      customRoles.some((r) => r.name.trim().toLowerCase() === normalized);
    if (isDuplicate) return { ok: false, error: "duplicate" };

    const allowed = grantablePermissionKeys(role);
    const safePermissions = Object.fromEntries(
      Object.entries(permissions).filter(([key, level]) => allowed.includes(key) && level !== "no-access")
    );
    if (Object.keys(safePermissions).length === 0) return { ok: false, error: "no-permissions" };

    setCustomRoles((prev) => [...prev, {
      id: `role-${Date.now()}`,
      name: trimmed,
      description: options?.description?.trim() || undefined,
      active: options?.active ?? true,
      permissions: safePermissions,
    }]);
    return { ok: true };
  }

  // Same validation as addCustomRole, but excludes the role's own current
  // name from the duplicate check so saving with an unchanged name doesn't
  // false-positive against itself.
  function updateCustomRole(id: string, name: string, permissions: Record<string, PermissionLevel>, options?: { description?: string; active?: boolean }): UpdateCustomRoleResult {
    const trimmed = name.trim();
    if (!trimmed) return { ok: false, error: "name-required" };

    const normalized = trimmed.toLowerCase();
    const isDuplicate =
      BUILTIN_ROLE_NAMES.some((n) => n.toLowerCase() === normalized) ||
      customRoles.some((r) => r.id !== id && r.name.trim().toLowerCase() === normalized);
    if (isDuplicate) return { ok: false, error: "duplicate" };

    const allowed = grantablePermissionKeys(role);
    const safePermissions = Object.fromEntries(
      Object.entries(permissions).filter(([key, level]) => allowed.includes(key) && level !== "no-access")
    );
    if (Object.keys(safePermissions).length === 0) return { ok: false, error: "no-permissions" };

    setCustomRoles((prev) => prev.map((r) => r.id === id ? {
      ...r,
      name: trimmed,
      description: options?.description?.trim() || undefined,
      active: options?.active ?? r.active,
      permissions: safePermissions,
    } : r));
    return { ok: true };
  }

  function deleteCustomRole(id: string) {
    setCustomRoles((prev) => prev.filter((r) => r.id !== id));
  }

  function setCustomRoleActive(id: string, active: boolean) {
    setCustomRoles((prev) => prev.map((r) => r.id === id ? { ...r, active } : r));
  }

  // Owner is guarded here too, not just in the UI that hides its delete
  // button — this is the actual invariant, the button is just a courtesy.
  function deleteBuiltinRole(slug: string) {
    if (slug === "owner" || slug === "manager") return; // Owner and Manager always keep every permission
    setHiddenBuiltinRoleSlugs((prev) => prev.includes(slug) ? prev : [...prev, slug]);
  }

  // Owner's name, description, and permissions stay exactly what
  // BUILTIN_ROLES_REF/BUILTIN_ROLE_DEFAULT_PERMISSIONS say — the office must
  // always have one role nobody can strip or misconfigure. Every other
  // built-in role reads its override layered over those same defaults.
  function getBuiltinRoleState(slug: string): BuiltinRoleState | undefined {
    const ref = BUILTIN_ROLES_REF.find((r) => r.slug === slug);
    if (!ref) return undefined;
    const override = builtinRoleOverrides[slug];
    const ar = dir === "rtl";
    return {
      slug,
      name: override?.name ?? (ar ? ref.roleAr : ref.role),
      description: override?.description ?? (ar ? ref.permsAr : ref.permsEn).join(" · "),
      active: override?.active ?? true,
      permissions: override?.permissions ?? BUILTIN_ROLE_DEFAULT_PERMISSIONS[slug] ?? {},
    };
  }

  function updateBuiltinRole(slug: string, patch: { name?: string; description?: string; active?: boolean; permissions?: Record<string, PermissionLevel> }) {
    if (slug === "owner" || slug === "manager") return; // Owner and Manager always keep every permission
    setBuiltinRoleOverrides((prev) => ({ ...prev, [slug]: { ...prev[slug], ...patch } }));
  }

  // Load session from sessionStorage on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const logged = sessionStorage.getItem("mk_logged") === "true";
      const savedRole = sessionStorage.getItem("mk_role") as AdminRole;
      const username = sessionStorage.getItem("mk_username") || "";
      const savedDark = sessionStorage.getItem("mk_dark_mode");

      if (savedDark !== null) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- the session lives in sessionStorage / localStorage: restored after hydration so the server markup matches
        setIsDark(savedDark === "true");
      }

      // Language choice survives navigation/refresh for the session (same storage as dark mode)
      const savedDir = sessionStorage.getItem("mk_dir");
      if (savedDir === "rtl" || savedDir === "ltr") setDir(savedDir);

      const savedCollapsed = localStorage.getItem("mk_sidebar_collapsed");
      if (savedCollapsed !== null) {
        setSidebarCollapsed(savedCollapsed === "true");
      }

      if (logged) {
        setIsLoggedIn(true);
        if (savedRole) setRole(savedRole);
        setCurrentUser(profileFromUsername(username));
      }
    }
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    if (isDark) {
      html.setAttribute("data-theme", "dark");
    } else {
      html.removeAttribute("data-theme");
    }
  }, [isDark]);


  useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = dir === "rtl" ? "ar" : "en";
  }, [dir]);

  // Signs in a known STAFF username — role is derived from that member's
  // record (Owner and Manager → "owner" — both have every permission, Operator → "operator", everyone else → "frontdesk"), not passed in.
  const login = (username: string) => {
    const staff = STAFF.find((s) => s.username === username);
    const selectedRole: AdminRole = staff?.role === "Owner" || staff?.role === "Manager" ? "owner" : staff?.role === "Operator" ? "operator" : "frontdesk";

    setIsLoggedIn(true);
    setRole(selectedRole);
    setCurrentUser(profileFromUsername(username));
    sessionStorage.setItem("mk_logged", "true");
    sessionStorage.setItem("mk_role", selectedRole);
    sessionStorage.setItem("mk_username", username);
  };

  const logout = () => {
    setIsLoggedIn(false);
    setCurrentUser(null);
    sessionStorage.removeItem("mk_logged");
    sessionStorage.removeItem("mk_role");
    sessionStorage.removeItem("mk_username");
  };

  return (
    <AdminContext.Provider
      value={{
        isDark,
        toggleDark: () => setIsDark((p) => {
          const next = !p;
          if (typeof window !== "undefined") {
            sessionStorage.setItem("mk_dark_mode", String(next));
          }
          return next;
        }),
        dir,
        // `direction` (and every logical-property flip it triggers) can't be
        // CSS-transitioned — browsers apply a mirrored layout instantly, no
        // interpolation. So "smooth" here is the standard workaround: a
        // quick opacity crossfade around the flip, not an attempt to
        // animate the mirroring itself. Skipped for prefers-reduced-motion,
        // where the flip should just be instant.
        toggleDir: () => {
          const html = document.documentElement;
          const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          const flip = () => {
            const next = document.documentElement.dir === "rtl" ? "ltr" : "rtl";
            try { sessionStorage.setItem("mk_dir", next); } catch { /* storage unavailable */ }
            setDir(next);
          };
          if (reduced) {
            flip();
            return;
          }
          html.style.transition = "opacity 450ms ease-in-out";
          html.style.opacity = "0";
          window.setTimeout(() => {
            flip();
            requestAnimationFrame(() => {
              html.style.opacity = "1";
              window.setTimeout(() => {
                html.style.transition = "";
              }, 450);
            });
          }, 450);
        },
        role,
        setRole: (r) => {
          setRole(r);
          sessionStorage.setItem("mk_role", r);
        },
        isLoggedIn,
        currentUser,
        login,
        logout,
        sidebarOpen,
        setSidebarOpen,
        sidebarCollapsed,
        toggleSidebarCollapsed: () => setSidebarCollapsed((p) => {
          const next = !p;
          if (typeof window !== "undefined") {
            localStorage.setItem("mk_sidebar_collapsed", String(next));
          }
          return next;
        }),
        customRoles,
        addCustomRole,
        updateCustomRole,
        deleteCustomRole,
        setCustomRoleActive,
        hiddenBuiltinRoleSlugs,
        deleteBuiltinRole,
        getBuiltinRoleState,
        updateBuiltinRole,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  return useContext(AdminContext);
}
