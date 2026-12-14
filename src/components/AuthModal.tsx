"use client";

import { useState, type FormEvent } from "react";
import { api, ClientApiError } from "@/lib/api-client";
import { useAuth } from "@/components/AuthContext";
import { useToast } from "@/components/Toast";
import { Modal } from "@/components/Modal";
import { Button, Input, Select } from "@/components/ui/primitives";
import type { PublicUser } from "@/components/types";

export function AuthModal() {
  const { authOpen, setAuthOpen, authMode, setAuthMode, setUser } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"viewer" | "streamer">("viewer");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const data =
        authMode === "register"
          ? await api.post<{ user: PublicUser }>("/api/auth/register", {
              email,
              password,
              username,
              displayName: displayName || username,
              role,
            })
          : await api.post<{ user: PublicUser }>("/api/auth/login", { email, password });
      setUser(data.user);
      setAuthOpen(false);
      toast(authMode === "register" ? "Welcome to Streamly!" : "Signed in.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={authOpen} onClose={() => setAuthOpen(false)} title={authMode === "register" ? "Create your Streamly account" : "Welcome back"}>
      <form onSubmit={submit} className="flex flex-col gap-3.5" noValidate>
        {authMode === "register" ? (
          <>
            <Input label="Username" name="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. nova_fan" required autoComplete="username" />
            <Input label="Display name" name="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Nova Fan" autoComplete="name" />
            <Select label="Account type" name="role" value={role} onChange={(e) => setRole(e.target.value as "viewer" | "streamer")}>
              <option value="viewer">Viewer — watch, chat, follow</option>
              <option value="streamer">Streamer — create a channel & go live</option>
            </Select>
          </>
        ) : null}
        <Input label="Email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.test" required autoComplete="email" />
        <Input label="Password" name="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required autoComplete={authMode === "register" ? "new-password" : "current-password"} hint={authMode === "register" ? "At least 8 characters." : undefined} />
        {error ? (
          <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" loading={busy} className="w-full">
          {authMode === "register" ? "Sign up" : "Log in"}
        </Button>
        <p className="text-center text-sm text-ink3">
          {authMode === "register" ? (
            <>
              Already have an account?{" "}
              <button type="button" className="font-medium text-accent hover:underline" onClick={() => setAuthMode("login")}>
                Log in
              </button>
            </>
          ) : (
            <>
              New to Streamly?{" "}
              <button type="button" className="font-medium text-accent hover:underline" onClick={() => setAuthMode("register")}>
                Create an account
              </button>
            </>
          )}
        </p>
        <p className="text-center text-xs text-ink3">Demo accounts are listed in the README (seeded).</p>
      </form>
    </Modal>
  );
}
