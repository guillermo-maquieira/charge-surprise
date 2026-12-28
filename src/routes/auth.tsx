import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const target = search["redirect"];
    return typeof target === "string" && target.startsWith("/") && !target.startsWith("//")
      ? { redirect: target }
      : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in — Unexpected Charge Tracker" },
      { name: "description", content: "Sign in to track your charges and catch the unexpected ones." },
      { property: "og:title", content: "Sign in — Unexpected Charge Tracker" },
      { property: "og:description", content: "Sign in to track your charges and catch the unexpected ones." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "sign-in" | "sign-up" | "forgot";

const COPY: Record<Mode, { title: string; action: string }> = {
  "sign-in": { title: "Sign in", action: "Sign in" },
  "sign-up": { title: "Create your account", action: "Create account" },
  forgot: { title: "Reset your password", action: "Send reset link" },
};

function AuthPage() {
  const router = useRouter();
  const search = Route.useSearch();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const enterApp = () => {
    if (search.redirect) router.history.push(search.redirect);
    else void router.navigate({ to: "/dashboard" });
  };

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) enterApp();
    });
    // Only on first load: after that, the form handles navigation itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "sign-in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        enterApp();
      } else if (mode === "sign-up") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (data.session) enterApp();
        else setNotice("Check your email and open the confirmation link, then sign in.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setNotice("If that email has an account, a reset link is on its way.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const switchTo = (next: Mode) => {
    setMode(next);
    setNotice(null);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <Link to="/" className="flex items-center gap-2 font-display text-lg font-semibold">
          <img src="/favicon.svg" alt="" className="size-7" />
          Unexpected Charge Tracker
        </Link>
        <form onSubmit={submit} className="mt-6 grid gap-4 rounded-lg border bg-card p-6 shadow-sheet">
          <h1 className="font-display text-2xl font-semibold">{COPY[mode].title}</h1>
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          {mode !== "forgot" ? (
            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                required
                {...(mode === "sign-up" ? { minLength: 6 } : {})}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
          ) : null}
          {notice ? (
            <p role="status" className="rounded-md bg-accent p-3 text-sm text-accent-foreground">
              {notice}
            </p>
          ) : null}
          <Button type="submit" disabled={busy}>
            {busy ? "Please wait…" : COPY[mode].action}
          </Button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            {mode === "sign-in" ? (
              <>
                <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => switchTo("sign-up")}>
                  Create an account
                </button>
                <button type="button" className="text-muted-foreground underline-offset-4 hover:underline" onClick={() => switchTo("forgot")}>
                  Forgot password?
                </button>
              </>
            ) : (
              <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => switchTo("sign-in")}>
                Back to sign in
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
