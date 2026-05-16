import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  Users, Clock, Route, MapPin, Banknote, Star, BarChart3, TrendingUp,
  CreditCard, KeyRound, Trash2, UserMinus, ShieldCheck, FilePlus,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const COLORS = {
  coral: "#f0c8a0",
  green: "#4ade80",
  blue: "#60a5fa",
  amber: "#fbbf24",
  red: "#f87171",
  card: "#1a1a1a",
  border: "rgba(255,255,255,0.08)",
  muted: "rgba(255,255,255,0.5)",
};

const cardStyle: React.CSSProperties = {
  background: COLORS.card,
  border: `0.5px solid ${COLORS.border}`,
  borderRadius: 12,
};

type Stats = {
  totalUsers: number; usersDeltaMonth: number;
  activeTrials: number;
  totalTrips: number; tripsDeltaMonth: number;
  totalKm: number;
  mrr: number; mrrDeltaMonth: number;
  payingUsers: number; payingDeltaMonth: number;
  revenueYtd: number; revenueYtdDeltaPct: number | null;
  ytdMonthRange: string;
  avgTripsPerUserMonth: number;
  growth: { week: string; count: number; ts: number }[];
  planDist: { name: string; value: number; color: string }[];
  topUsers: { user_id: string; navn: string | null; email: string | null; trip_count: number; km: number; beloeb: number; plan: string; avgTripsPerMonth: number }[];
};

type ActionRow = { id: string; action: string; admin_id: string; target_user_id: string | null; created_at: string };

const ACTION_ICON: Record<string, any> = {
  set_plan: ShieldCheck,
  suspend: UserMinus,
  delete_user: Trash2,
  reset_password: KeyRound,
  add_admin: ShieldCheck,
  remove_admin: UserMinus,
  manual_payment_added: FilePlus,
};
const ACTION_LABEL: Record<string, string> = {
  set_plan: "Plan ændret",
  suspend: "Suspension ændret",
  delete_user: "Bruger slettet",
  reset_password: "Password reset sendt",
  add_admin: "Admin tilføjet",
  remove_admin: "Admin fjernet",
  manual_payment_added: "Manuel betaling tilføjet",
};

function relTime(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "lige nu";
  if (diff < 3600) return `${Math.floor(diff / 60)} min siden`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} timer siden`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} dage siden`;
  return `${Math.floor(diff / 86400 / 7)} uger siden`;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [actions, setActions] = useState<ActionRow[]>([]);
  const [userMap, setUserMap] = useState<Map<string, any>>(new Map());
  const [loading, setLoading] = useState(true);
  const [growthRange, setGrowthRange] = useState<"4" | "12" | "26">("12");

  useEffect(() => {
    (async () => {
      const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString();
      const twoMonthsAgo = new Date(Date.now() - 60 * 86400000).toISOString();
      const nowIso = new Date().toISOString();
      const now = new Date();
      const yearStart = new Date(now.getFullYear(), 0, 1).toISOString().slice(0, 10);
      const lastYearStart = new Date(now.getFullYear() - 1, 0, 1).toISOString().slice(0, 10);
      const lastYearSamePeriodEnd = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()).toISOString().slice(0, 10);

      const [
        { data: profiles },
        { data: tripRows },
        { count: usersThisMonth },
        { count: usersPrevMonth },
        { count: activeTrials },
        { data: actionRows },
        { data: paymentsYtd },
        { data: paymentsLastYear },
      ] = await Promise.all([
        supabase.from("profiles").select("id, navn, email, plan, created_at"),
        supabase.from("trips").select("user_id, km, beløb, dato, created_at"),
        supabase.from("profiles").select("*", { count: "exact", head: true }).gte("created_at", monthAgo),
        supabase.from("profiles").select("*", { count: "exact", head: true }).gte("created_at", twoMonthsAgo).lt("created_at", monthAgo),
        supabase.from("profiles").select("*", { count: "exact", head: true }).gt("trial_ends_at", nowIso),
        supabase.from("admin_actions").select("*").order("created_at", { ascending: false }).limit(10),
        supabase.from("manual_payments").select("amount_dkk, payment_date").gte("payment_date", yearStart),
        supabase.from("manual_payments").select("amount_dkk, payment_date").gte("payment_date", lastYearStart).lte("payment_date", lastYearSamePeriodEnd),
      ]);

      const totalUsers = profiles?.length ?? 0;
      const totalTrips = tripRows?.length ?? 0;
      const totalKm = (tripRows ?? []).reduce((s, t: any) => s + Number(t.km || 0), 0);

      const tripsThisMonth = (tripRows ?? []).filter((t: any) => (t.created_at ?? t.dato) >= monthAgo).length;

      // MRR & paying users (estimate: 79 kr/pro user/month — billing cycle not tracked)
      const PRO_PRICE = 79;
      const payingUsers = (profiles ?? []).filter((p: any) => p.plan === "pro").length;
      const payingThisMonth = (profiles ?? []).filter((p: any) => p.plan === "pro" && p.created_at >= monthAgo).length;
      const payingPrevMonth = (profiles ?? []).filter((p: any) => p.plan === "pro" && p.created_at >= twoMonthsAgo && p.created_at < monthAgo).length;
      const mrr = payingUsers * PRO_PRICE;
      const mrrDeltaMonth = (payingThisMonth - payingPrevMonth) * PRO_PRICE;
      const payingDeltaMonth = payingThisMonth - payingPrevMonth;

      // Revenue YTD from manual_payments
      const revenueYtd = (paymentsYtd ?? []).reduce((s, p: any) => s + Number(p.amount_dkk || 0), 0);
      const revenueLastYearSamePeriod = (paymentsLastYear ?? []).reduce((s, p: any) => s + Number(p.amount_dkk || 0), 0);
      const revenueYtdDeltaPct = revenueLastYearSamePeriod > 0
        ? ((revenueYtd - revenueLastYearSamePeriod) / revenueLastYearSamePeriod) * 100
        : null;
      const monthNames = ["januar","februar","marts","april","maj","juni","juli","august","september","oktober","november","december"];
      const ytdMonthRange = `januar – ${monthNames[now.getMonth()]} ${now.getFullYear()}`;

      let avgTripsPerUserMonth = 0;
      if (totalUsers && tripRows?.length) {
        const earliest = tripRows.reduce(
          (min: number, t: any) => Math.min(min, new Date(t.dato || t.created_at).getTime()),
          Date.now(),
        );
        const months = Math.max(1, (Date.now() - earliest) / (1000 * 60 * 60 * 24 * 30.44));
        avgTripsPerUserMonth = totalTrips / totalUsers / months;
      }

      // Plan distribution
      const planCounts: Record<string, number> = { trial: 0, free: 0, pro: 0, cancelled: 0 };
      (profiles ?? []).forEach((p: any) => {
        const k = p.plan || "free";
        planCounts[k] = (planCounts[k] || 0) + 1;
      });
      const planDist = [
        { name: "Trial", value: planCounts.trial, color: COLORS.amber },
        { name: "Gratis", value: planCounts.free, color: COLORS.blue },
        { name: "Pro", value: planCounts.pro, color: COLORS.green },
        { name: "Opsagt", value: planCounts.cancelled, color: COLORS.red },
      ].filter((p) => p.value > 0);

      // Growth (last N weeks)
      const weeksN = Number(growthRange);
      const weeks: { week: string; count: number; ts: number }[] = [];
      const monday = new Date();
      monday.setHours(0, 0, 0, 0);
      monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
      for (let i = weeksN - 1; i >= 0; i--) {
        const d = new Date(monday);
        d.setDate(d.getDate() - i * 7);
        weeks.push({ week: `${d.getDate()}/${d.getMonth() + 1}`, count: 0, ts: d.getTime() });
      }
      (profiles ?? []).forEach((p: any) => {
        const t = new Date(p.created_at).getTime();
        for (let i = weeks.length - 1; i >= 0; i--) {
          if (t >= weeks[i].ts) {
            if (t < weeks[i].ts + 7 * 86400000) weeks[i].count++;
            break;
          }
        }
      });

      // Top 5 users — also compute per-user avg trips/month
      const userAgg = new Map<string, { count: number; km: number; beloeb: number; firstTs: number }>();
      (tripRows ?? []).forEach((t: any) => {
        const ts = new Date(t.dato || t.created_at).getTime();
        const cur = userAgg.get(t.user_id) ?? { count: 0, km: 0, beloeb: 0, firstTs: ts };
        cur.count++;
        cur.km += Number(t.km || 0);
        cur.beloeb += Number(t.beløb || 0);
        cur.firstTs = Math.min(cur.firstTs, ts);
        userAgg.set(t.user_id, cur);
      });
      const pmap = new Map((profiles ?? []).map((p: any) => [p.id, p]));
      const topUsers = Array.from(userAgg.entries())
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 5)
        .map(([user_id, agg]) => {
          const p: any = pmap.get(user_id);
          const months = Math.max(1, (Date.now() - agg.firstTs) / (1000 * 60 * 60 * 24 * 30.44));
          return {
            user_id,
            navn: p?.navn ?? null,
            email: p?.email ?? null,
            plan: p?.plan ?? "free",
            trip_count: agg.count,
            km: agg.km,
            beloeb: agg.beloeb,
            avgTripsPerMonth: agg.count / months,
          };
        });

      setStats({
        totalUsers,
        usersDeltaMonth: (usersThisMonth ?? 0) - (usersPrevMonth ?? 0),
        activeTrials: activeTrials ?? 0,
        totalTrips,
        tripsDeltaMonth: tripsThisMonth,
        totalKm,
        mrr,
        mrrDeltaMonth,
        payingUsers,
        payingDeltaMonth,
        revenueYtd,
        revenueYtdDeltaPct,
        ytdMonthRange,
        avgTripsPerUserMonth,
        growth: weeks,
        planDist,
        topUsers,
      });
      setActions(actionRows ?? []);
      setUserMap(pmap);
      setLoading(false);
    })();
  }, [growthRange]);

  if (loading || !stats) return <div style={{ color: COLORS.muted }}>Indlæser…</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm" style={{ color: COLORS.muted }}>Overblik over alle brugere og ture</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard
          label="Brugere i alt" value={stats.totalUsers.toLocaleString("da-DK")}
          delta={stats.usersDeltaMonth} deltaSuffix="siden sidste måned"
          icon={Users} accent={COLORS.blue} onClick={() => navigate("/admin/customers")}
        />
        <StatCard
          label="Aktive trials" value={stats.activeTrials.toLocaleString("da-DK")}
          icon={Clock} accent={COLORS.amber} onClick={() => navigate("/admin/customers")}
        />
        <StatCard
          label="Ture i alt" value={stats.totalTrips.toLocaleString("da-DK")}
          delta={stats.tripsDeltaMonth} deltaSuffix="seneste 30 dage"
          icon={Route} accent={COLORS.coral} onClick={() => navigate("/admin/trips")}
        />
        <StatCard
          label="Km kørt i alt" value={Math.round(stats.totalKm).toLocaleString("da-DK")}
          icon={MapPin} accent={COLORS.green} onClick={() => navigate("/admin/trips")}
        />
        <StatCard
          label="MRR"
          value={`${stats.mrr.toLocaleString("da-DK")} kr`}
          delta={stats.mrrDeltaMonth} deltaSuffix="vs. sidste måned"
          subtitle="månedlig tilbagevendende omsætning"
          icon={Banknote} accent={COLORS.green} onClick={() => navigate("/admin/payments")}
        />
        <StatCard
          label="Omsætning ÅTD"
          value={`${Math.round(stats.revenueYtd).toLocaleString("da-DK")} kr`}
          delta={stats.revenueYtdDeltaPct == null ? undefined : Math.round(stats.revenueYtdDeltaPct)}
          deltaSuffix="% vs. samme periode sidste år"
          deltaFallback={stats.revenueYtdDeltaPct == null ? "Første år" : undefined}
          subtitle={`ekskl. moms · ${stats.ytdMonthRange}`}
          icon={TrendingUp} accent={COLORS.green} onClick={() => navigate("/admin/payments")}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 p-5" style={cardStyle}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium">Brugervækst</h2>
            <Select value={growthRange} onValueChange={(v: any) => setGrowthRange(v)}>
              <SelectTrigger
                className="h-7 w-[120px] text-xs border-0"
                style={{ background: "#222", color: "rgba(255,255,255,0.8)" }}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="4">4 uger</SelectItem>
                <SelectItem value="12">12 uger</SelectItem>
                <SelectItem value="26">6 måneder</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.growth} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="week" stroke="rgba(255,255,255,0.4)" fontSize={11} />
                <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: "#1a1a1a",
                    border: "0.5px solid rgba(255,255,255,0.12)",
                    borderRadius: 8,
                    fontSize: 12,
                    color: "white",
                  }}
                  cursor={{ stroke: "rgba(255,255,255,0.1)" }}
                />
                <Line type="monotone" dataKey="count" stroke={COLORS.coral} strokeWidth={2} dot={{ r: 3, fill: COLORS.coral }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-2 p-5" style={cardStyle}>
          <h2 className="text-sm font-medium mb-4">Brugerfordeling</h2>
          <div className="h-48 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.planDist}
                  cx="50%" cy="50%"
                  innerRadius={50} outerRadius={75}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="none"
                >
                  {stats.planDist.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "#1a1a1a", border: "0.5px solid rgba(255,255,255,0.12)",
                    borderRadius: 8, fontSize: 12, color: "white",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <div className="text-2xl font-semibold">{stats.totalUsers}</div>
              <div className="text-[10px] uppercase tracking-wider" style={{ color: COLORS.muted }}>brugere</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 justify-center mt-4">
            {stats.planDist.map((d) => (
              <div key={d.name} className="flex items-center gap-1.5 text-xs">
                <span className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                <span style={{ color: "rgba(255,255,255,0.7)" }}>{d.name}</span>
                <span className="tabular-nums">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 p-5" style={cardStyle}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium">Top 5 mest aktive brugere</h2>
          </div>
          <div className="space-y-1">
            {stats.topUsers.length === 0 ? (
              <div className="text-sm" style={{ color: COLORS.muted }}>Ingen ture endnu.</div>
            ) : stats.topUsers.map((u) => {
              const planColor = u.plan === "pro" ? COLORS.green : u.plan === "trial" ? COLORS.amber : "rgba(255,255,255,0.15)";
              const initials = (u.navn || u.email || "?").split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();
              return (
                <button
                  key={u.user_id}
                  onClick={() => navigate(`/admin/customers/${u.user_id}`)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors hover:bg-white/[0.04]"
                  style={{ borderLeft: `2px solid ${planColor}` }}
                >
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium"
                    style={{ background: "#222", color: "rgba(255,255,255,0.8)" }}
                  >
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm truncate">{u.navn || u.email || u.user_id.slice(0, 8)}</div>
                    <div className="text-xs truncate" style={{ color: COLORS.muted }}>{u.email}</div>
                  </div>
                  <div className="text-right text-xs tabular-nums hidden sm:block" style={{ color: COLORS.muted }}>
                    <div>{u.trip_count} ture</div>
                    <div>{Math.round(u.km).toLocaleString("da-DK")} km</div>
                  </div>
                  <div className="text-right text-xs tabular-nums hidden md:block w-20" style={{ color: COLORS.muted }}>
                    <div>{u.avgTripsPerMonth.toFixed(1)}</div>
                    <div className="text-[10px]">ture/md</div>
                  </div>
                  <div className="text-right text-sm tabular-nums w-20">
                    {Math.round(u.beloeb).toLocaleString("da-DK")} kr
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-2 p-5" style={cardStyle}>
          <h2 className="text-sm font-medium mb-4">Seneste aktivitet</h2>
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {actions.length === 0 ? (
              <div className="text-sm" style={{ color: COLORS.muted }}>Ingen aktivitet endnu.</div>
            ) : actions.map((a) => {
              const Icon = ACTION_ICON[a.action] || ListItemDot;
              const target = a.target_user_id ? userMap.get(a.target_user_id) : null;
              return (
                <div key={a.id} className="flex items-start gap-3 px-2 py-2 rounded-lg hover:bg-white/[0.04] transition-colors">
                  <div
                    className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
                    style={{ background: "#222", color: COLORS.coral }}
                  >
                    <Icon size={13} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs">{ACTION_LABEL[a.action] ?? a.action}</div>
                    <div className="text-xs truncate" style={{ color: COLORS.muted }}>
                      {target?.email || target?.navn || "—"} · {relTime(a.created_at)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label, value, delta, deltaSuffix, deltaFallback, subtitle, icon: Icon, accent, onClick,
}: {
  label: string; value: string; delta?: number; deltaSuffix?: string; deltaFallback?: string;
  subtitle?: string; icon: any; accent: string; onClick?: () => void;
}) {
  const positive = (delta ?? 0) >= 0;
  return (
    <button
      onClick={onClick}
      className="text-left p-5 transition-colors hover:bg-white/[0.02]"
      style={cardStyle}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="text-[11px] uppercase tracking-wider" style={{ color: COLORS.muted }}>
          {label}
        </div>
        <div
          className="w-7 h-7 rounded-md flex items-center justify-center"
          style={{ background: `${accent}1a`, color: accent }}
        >
          <Icon size={14} />
        </div>
      </div>
      <div className="text-[28px] font-semibold leading-none tabular-nums">{value}</div>
      {delta != null ? (
        <div className="text-xs mt-2 tabular-nums" style={{ color: positive ? COLORS.green : COLORS.red }}>
          {positive ? "↑" : "↓"} {Math.abs(delta).toLocaleString("da-DK")} {deltaSuffix}
        </div>
      ) : deltaFallback ? (
        <div className="text-xs mt-2" style={{ color: COLORS.muted }}>{deltaFallback}</div>
      ) : null}
      {subtitle && (
        <div className="text-[10px] mt-1" style={{ color: COLORS.muted }}>{subtitle}</div>
      )}
    </button>
  );
}

function ListItemDot({ size = 12 }: { size?: number }) {
  return <span style={{ width: size, height: size, borderRadius: "50%", background: "currentColor", display: "inline-block" }} />;
}
