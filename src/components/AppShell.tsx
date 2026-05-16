import { NavLink, Outlet, Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Mic, List, Users, FileDown, Settings, Shield } from "lucide-react";
import freeriderLogo from "@/assets/freerider-logo.png";

const NAV = [
  { to: "/app", label: "Hjem", icon: Mic, end: true },
  { to: "/app/ture", label: "Ture", icon: List },
  { to: "/app/kunder", label: "Kunder", icon: Users },
  { to: "/app/eksport", label: "Eksport", icon: FileDown },
  { to: "/app/indstillinger", label: "Indstillinger", icon: Settings },
];

export default function AppShell() {
  const { user, loading } = useAuth();
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!user) { setNeedsOnboarding(null); setIsAdmin(false); return; }
    supabase.from("profiles").select("onboarding_completed").eq("id", user.id).maybeSingle().then(({ data }) => {
      setNeedsOnboarding(!data?.onboarding_completed);
    });
    supabase.rpc("has_role", { _user_id: user.id, _role: "admin" }).then(({ data }) => {
      setIsAdmin(Boolean(data));
    });
  }, [user]);

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (needsOnboarding === null) return null;
  if (needsOnboarding) return <Navigate to="/onboarding" replace />;

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col w-60 border-r border-border bg-background px-5 py-8 sticky top-0 h-screen">
        <NavLink to="/" className="mb-10 px-2 inline-block">
          <img src={freeriderLogo} alt="Freerider" className="h-24 w-auto" />
        </NavLink>
        <nav className="flex flex-col gap-1">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${
                  isActive ? "bg-foreground text-background" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`
              }
            >
              <n.icon size={18} strokeWidth={2} />
              <span className="text-sm">{n.label}</span>
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink
              to="/admin"
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              <Shield size={18} strokeWidth={2} />
              <span className="text-sm">Admin</span>
            </NavLink>
          )}
        </nav>
      </aside>

      <main
        className="flex-1 md:pb-8"
        style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}
      >
        <div
          className="max-w-3xl mx-auto px-4 sm:px-5 md:px-8 pt-5 md:pt-10 pb-6 md:pb-10"
          style={{
            paddingLeft: "max(1rem, env(safe-area-inset-left))",
            paddingRight: "max(1rem, env(safe-area-inset-right))",
          }}
        >
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border z-40"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className={isAdmin ? "grid grid-cols-6" : "grid grid-cols-5"}>
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-3 transition-colors ${
                  isActive ? "text-foreground" : "text-muted-foreground"
                }`
              }
            >
              <n.icon size={20} strokeWidth={2} />
              <span className="text-[10px] font-medium">{n.label}</span>
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-3 transition-colors ${
                  isActive ? "text-foreground" : "text-muted-foreground"
                }`
              }
            >
              <Shield size={20} strokeWidth={2} />
              <span className="text-[10px] font-medium">Admin</span>
            </NavLink>
          )}
        </div>
      </nav>
    </div>
  );
}
