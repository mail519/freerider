import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { LayoutDashboard, Users, Route, CreditCard, ListChecks, Settings, LogOut, Map, Menu, ArrowLeft } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import freeriderLogo from "@/assets/freerider-logo.png";

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/customers", label: "Brugere", icon: Users },
  { to: "/admin/trips", label: "Ture", icon: Route },
  { to: "/admin/payments", label: "Betalinger", icon: CreditCard },
  { to: "/admin/roadmap", label: "Roadmap", icon: Map },
  { to: "/admin/audit", label: "Audit log", icon: ListChecks },
  { to: "/admin/settings", label: "Indstillinger", icon: Settings },
];

export default function AdminLayout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isDashboard = location.pathname === "/admin" || location.pathname === "/admin/";
  const [mobileOpen, setMobileOpen] = useState(false);

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };

  return (
    <div
      className="min-h-screen flex font-sans"
      style={{ background: isDashboard ? "#0f0f0f" : "#f7f7f8", color: isDashboard ? "#fff" : "#0f0f0f", fontFamily: "Inter, ui-sans-serif, system-ui" }}
    >
      <aside
        className="hidden md:flex flex-col w-60 sticky top-0 h-screen"
        style={{ background: "#111111", borderRight: "0.5px solid rgba(255,255,255,0.06)" }}
      >
        <div className="px-5 py-6">
          <Link to="/app" className="flex items-center gap-2 group">
            <img src={freeriderLogo} alt="Freerider" className="h-6 w-auto" style={{ filter: "invert(1)" }} />
            <span
              className="text-[10px] font-semibold uppercase tracking-[0.18em] group-hover:text-white transition-colors"
              style={{ color: "rgba(255,255,255,0.5)" }}
            >
              Admin
            </span>
          </Link>
        </div>
        <nav className="flex flex-col gap-0.5 px-3 flex-1">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  isActive ? "text-white" : "hover:text-white"
                }`
              }
              style={({ isActive }: any) =>
                isActive
                  ? { background: "#1a1a1a", boxShadow: "inset 2px 0 0 #f0c8a0" }
                  : { color: "rgba(255,255,255,0.6)" }
              }
            >
              <n.icon size={16} />
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div
          className="p-3 mx-3 mb-3 rounded-lg"
          style={{ background: "#161616", border: "0.5px solid rgba(255,255,255,0.06)" }}
        >
          <div className="text-xs truncate mb-2" style={{ color: "rgba(255,255,255,0.7)" }}>
            {user?.email}
          </div>
          <button
            onClick={signOut}
            className="flex items-center gap-2 text-xs hover:text-white transition-colors"
            style={{ color: "rgba(255,255,255,0.5)" }}
          >
            <LogOut size={12} /> Log ud
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div
        className="md:hidden fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-4 h-14"
        style={{
          background: isDashboard ? "#111111" : "#ffffff",
          borderBottom: isDashboard ? "0.5px solid rgba(255,255,255,0.06)" : "0.5px solid rgba(0,0,0,0.08)",
          color: isDashboard ? "#fff" : "#0f0f0f",
          paddingTop: "env(safe-area-inset-top)",
          height: "calc(3.5rem + env(safe-area-inset-top))",
        }}
      >
        <Link to="/app" className="flex items-center gap-2 text-sm opacity-70 hover:opacity-100">
          <ArrowLeft size={16} /> App
        </Link>
        <span className="flex items-center gap-2">
          <img src={freeriderLogo} alt="Freerider" className="h-5 w-auto" style={{ filter: isDashboard ? "invert(1)" : "none" }} />
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] opacity-70">Admin</span>
        </span>
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <button className="p-2 -mr-2" aria-label="Menu">
              <Menu size={20} />
            </button>
          </SheetTrigger>
          <SheetContent side="right" className="w-72 p-0" style={{ background: "#111111", color: "#fff", border: "none" }}>
            <div className="px-5 py-6 flex items-center gap-2">
              <img src={freeriderLogo} alt="Freerider" className="h-6 w-auto" style={{ filter: "invert(1)" }} />
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: "rgba(255,255,255,0.5)" }}>
                Admin
              </div>
            </div>
            <nav className="flex flex-col gap-0.5 px-3">
              {NAV.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `relative flex items-center gap-3 px-3 py-3 rounded-lg text-sm transition-colors ${
                      isActive ? "text-white" : "hover:text-white"
                    }`
                  }
                  style={({ isActive }: any) =>
                    isActive
                      ? { background: "#1a1a1a", boxShadow: "inset 2px 0 0 #f0c8a0" }
                      : { color: "rgba(255,255,255,0.6)" }
                  }
                >
                  <n.icon size={16} />
                  <span>{n.label}</span>
                </NavLink>
              ))}
            </nav>
            <div
              className="p-3 mx-3 mt-4 rounded-lg"
              style={{ background: "#161616", border: "0.5px solid rgba(255,255,255,0.06)" }}
            >
              <div className="text-xs truncate mb-2" style={{ color: "rgba(255,255,255,0.7)" }}>
                {user?.email}
              </div>
              <button
                onClick={signOut}
                className="flex items-center gap-2 text-xs hover:text-white transition-colors"
                style={{ color: "rgba(255,255,255,0.5)" }}
              >
                <LogOut size={12} /> Log ud
              </button>
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <main className="flex-1 overflow-auto md:!pt-0" style={{ paddingTop: "calc(3.5rem + env(safe-area-inset-top))" }}>
        <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-6 md:py-8">
          <Outlet />
        </div>
      </main>

      <style>{`
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.15); }
      `}</style>
    </div>
  );
}
