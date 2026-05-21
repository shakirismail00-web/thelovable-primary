import { createFileRoute, redirect, Outlet, Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Truck, LayoutDashboard, Package, Users, Building2, FileText, LogOut, UserCog, Percent, Mail, Wallet, PackageCheck, Settings as SettingsIcon } from "lucide-react";
import { StellarshipMark } from "@/components/brand/StellarshipLogo";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
  },
  component: AuthedLayout,
});

const mainNav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/loads", label: "Loads", icon: Package },
  { to: "/drivers", label: "Drivers", icon: Users },
  { to: "/carriers", label: "Carriers", icon: Truck },
  { to: "/shipments", label: "Shipments", icon: PackageCheck },
  { to: "/shippers", label: "Shippers", icon: Building2 },
  { to: "/invoices", label: "Invoices", icon: FileText },
  { to: "/expenses", label: "Company Expenses", icon: Wallet },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
] as const;

const adminNav = [
  { to: "/admin/users", label: "Users", icon: UserCog },
  { to: "/admin/finance", label: "Account Settings", icon: Percent },
  { to: "/admin/email-settings", label: "Email Settings", icon: Mail },
] as const;

function AuthedLayout() {
  const { user, role, isSuperAdmin, signOut, loading } = useAuth();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Truck className="h-6 w-6 text-primary animate-pulse" />
      </div>
    );
  }

  const isActive = (to: string) => path === to || path.startsWith(to + "/");
  const initial = (user?.email ?? "?").charAt(0).toUpperCase();
  const roleLabel = role === "super_admin" ? "Super Admin" : "Dispatcher";

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <aside className="app-sidebar relative w-[232px] shrink-0 flex flex-col">
        {/* Brand */}
        <div className="px-5 pt-5 pb-4 flex items-center gap-3">
          <StellarshipMark size={28} />
          <div className="leading-tight">
            <div className="text-[13px] font-semibold tracking-[0.16em] text-foreground" style={{ fontFamily: "'Exo 2', system-ui, sans-serif" }}>
              STELLARSHIP
            </div>
            <div className="text-[9px] uppercase tracking-[0.32em] text-primary/80" style={{ fontFamily: "'Exo 2', system-ui, sans-serif" }}>
              Logistics
            </div>
          </div>
        </div>

        <div className="nav-divider" />

        {/* Nav */}
        <nav className="flex-1 px-3 pb-3 overflow-y-auto">
          <div className="nav-section-label">Main</div>
          <div className="space-y-0.5">
            {mainNav.map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} className={`nav-row ${isActive(to) ? "is-active" : ""}`}>
                <Icon />
                <span className="truncate">{label}</span>
              </Link>
            ))}
          </div>

          {isSuperAdmin && (
            <>
              <div className="nav-section-label">Admin</div>
              <div className="space-y-0.5">
                {adminNav.map(({ to, label, icon: Icon }) => (
                  <Link key={to} to={to} className={`nav-row ${isActive(to) ? "is-active" : ""}`}>
                    <Icon />
                    <span className="truncate">{label}</span>
                  </Link>
                ))}
              </div>
            </>
          )}
        </nav>

        {/* Footer */}
        <div className="px-3 pb-4 pt-2">
          <div className="nav-divider !mt-0 !mb-3" />
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/30 to-primary/5 ring-1 ring-primary/25 flex items-center justify-center text-[12px] font-semibold text-primary">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium text-foreground truncate">{user?.email}</div>
              <div className="text-[10px] text-muted-foreground/80">{roleLabel}</div>
            </div>
          </div>
          <button
            onClick={async () => { await signOut(); navigate({ to: "/login" }); }}
            className="nav-row w-full mt-1 text-[12px] hover:!text-destructive"
          >
            <LogOut />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 overflow-x-hidden">
        <Outlet />
      </main>
    </div>
  );
}
