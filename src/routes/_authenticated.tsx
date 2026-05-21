import { createFileRoute, redirect, Outlet, Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Truck, LayoutDashboard, Package, Users, Building2, FileText, Shield, LogOut, UserCog, Percent, Mail, Wallet, PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
  },
  component: AuthedLayout,
});

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/loads", label: "Loads", icon: Package },
  { to: "/drivers", label: "Drivers", icon: Users },
  { to: "/carriers", label: "Carriers", icon: Truck },
  { to: "/shipments", label: "Shipments", icon: PackageCheck },
  { to: "/shippers", label: "Shippers", icon: Building2 },
  { to: "/invoices", label: "Invoices", icon: FileText },
  { to: "/expenses", label: "Company Expenses", icon: Wallet },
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

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <aside className="w-60 shrink-0 bg-sidebar border-r border-sidebar-border flex flex-col">
        <div className="px-5 py-5 flex items-center gap-2 border-b border-sidebar-border">
          <div className="h-9 w-9 rounded-md bg-primary/15 flex items-center justify-center">
            <Truck className="h-5 w-5 text-primary" />
          </div>
          <div>
            <div className="text-sm font-semibold">Stellarship</div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">TMS</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => {
            const active = path === to || path.startsWith(to + "/");
            return (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}

          {isSuperAdmin && (
            <>
              <div className="pt-4 pb-1 px-3 text-[10px] uppercase tracking-wider text-muted-foreground">
                Admin
              </div>
              <Link
                to="/admin/users"
                className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                  path.startsWith("/admin/users")
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
                }`}
              >
                <UserCog className="h-4 w-4" />
                Users
              </Link>
              <Link
                to="/admin/finance"
                className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                  path.startsWith("/admin/finance")
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
                }`}
              >
                <Percent className="h-4 w-4" />
                Accounts Settings
              </Link>
              <Link
                to="/admin/email-settings"
                className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                  path.startsWith("/admin/email-settings")
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
                }`}
              >
                <Mail className="h-4 w-4" />
                Email Settings
              </Link>
            </>
          )}
        </nav>

        <div className="p-3 border-t border-sidebar-border">
          <div className="px-3 py-2 text-xs">
            <div className="font-medium truncate">{user?.email}</div>
            <div className="flex items-center gap-1 mt-1 text-muted-foreground">
              <Shield className="h-3 w-3" />
              {role === "super_admin" ? "Super Admin" : "Dispatcher"}
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start mt-1"
            onClick={async () => { await signOut(); navigate({ to: "/login" }); }}
          >
            <LogOut className="h-4 w-4 mr-2" />
            Sign out
          </Button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 overflow-x-hidden">
        <Outlet />
      </main>
    </div>
  );
}
