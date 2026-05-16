import { useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Capacitor } from "@capacitor/core";
import { GenericOAuth2 } from "@capacitor-community/generic-oauth2";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import freeriderLogo from "@/assets/freerider-logo.png";

export default function Auth({ initialMode = "login" }: { initialMode?: "login" | "signup" }) {
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  if (loading) return null;
  if (user) return <Navigate to="/app" replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/app` },
        });
        if (error) throw error;
        toast.success("Velkommen!", { description: "Tjek din mail hvis du skal bekræfte." });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err: any) {
      toast.error("Hov", { description: err.message ?? "Noget gik galt" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <img src={freeriderLogo} alt="Freerider" className="h-12 sm:h-14 w-auto mx-auto mb-4" />
          <p className="text-muted-foreground text-lg">Tal din kørebog ind. Vi gør resten.</p>
        </div>

        <div className="bg-surface rounded-3xl p-8 shadow-soft border border-border">
          <h2 className="text-2xl mb-6">
            {mode === "login" ? "Velkommen tilbage" : "Opret din konto"}
          </h2>

          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Adgangskode</Label>
              <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 rounded-xl" />
            </div>
            <Button type="submit" disabled={busy} className="w-full h-12 rounded-full text-base">
              {busy ? "Et øjeblik…" : mode === "login" ? "Log ind" : "Opret konto"}
            </Button>
          </form>

          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground uppercase tracking-wider">eller</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                if (Capacitor.isNativePlatform()) {
                  const response: any = await GenericOAuth2.authenticate({
                    authorizationBaseUrl: "https://accounts.google.com/o/oauth2/auth",
                    accessTokenEndpoint: "https://oauth2.googleapis.com/token",
                    scope: "email profile openid",
                    responseType: "code",
                    appId: "815029976805-7vgqaum2sr2h8m0s9kn8q57d9aa3de8j.apps.googleusercontent.com",
                    iosOptions: {
                      appId: "815029976805-rhckljngot97gobob4ig3h8jtjlqn83c.apps.googleusercontent.com",
                      responseType: "code",
                      redirectUrl: "nu.freerider.app://",
                    },
                    pkceEnabled: true,
                  });
                  const idToken = response?.["id_token"] ?? response?.idToken ?? response?.access_token_response?.id_token;
                  if (!idToken) throw new Error("Intet id_token modtaget fra Google");
                  const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token: idToken });
                  if (error) throw error;
                } else {
                  const result = await lovable.auth.signInWithOAuth("google", {
                    redirect_uri: `${window.location.origin}/app`,
                  });
                  if (result.error) throw result.error;
                }
              } catch (err: any) {
                toast.error("Hov", { description: err.message ?? "Kunne ikke logge ind med Google" });
                setBusy(false);
              }
            }}
            className="w-full h-12 rounded-full text-base gap-2"
          >
            <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
            Fortsæt med Google
          </Button>

          <button
            onClick={() => setMode(mode === "login" ? "signup" : "login")}
            className="w-full text-center mt-6 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            {mode === "login" ? "Ny her? Opret konto" : "Har du allerede en konto? Log ind"}
          </button>
        </div>
      </div>
    </div>
  );
}
