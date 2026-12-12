"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export function AuthForm({ mode, nextPath }: { mode: "login" | "register"; nextPath: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const register = mode === "register";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = new FormData(event.currentTarget);
    const payload = {
      email: String(form.get("email") || ""),
      password: String(form.get("password") || ""),
      displayName: String(form.get("displayName") || ""),
    };
    const response = await fetch(register ? "/api/auth/register" : "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(typeof data.error === "string" ? data.error : "The gate did not open.");
      return;
    }
    router.push(nextPath);
    router.refresh();
  }

  return (
    <form className="panel auth-card" onSubmit={onSubmit}>
      <p className="eyebrow">{register ? "A new soul" : "Welcome back"}</p>
      <h1>{register ? "Join the Tree" : "Enter"}</h1>
      <p className="lede">
        {register
          ? "An account keeps your chronicles, characters, and the Face that remembers them."
          : "Your chronicles are waiting where you left them."}
      </p>
      {register ? (
        <label className="field">
          <span>Name</span>
          <input name="displayName" autoComplete="nickname" required minLength={2} maxLength={40} placeholder="How the Tree should address you" />
        </label>
      ) : null}
      <label className="field">
        <span>Email</span>
        <input name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
      </label>
      <label className="field">
        <span>Password</span>
        <input
          name="password"
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          required
          minLength={register ? 8 : 1}
          placeholder={register ? "At least 8 characters" : "Your password"}
        />
      </label>
      {error ? <p className="form-error">{error}</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Opening…" : register ? "Create account" : "Enter"}
      </button>
      <p className="fine">
        {register ? (
          <>
            Already sworn in? <Link href={`/login?next=${encodeURIComponent(nextPath)}`}>Enter</Link>
          </>
        ) : (
          <>
            New here? <Link href="/register">Join</Link>
          </>
        )}
      </p>
    </form>
  );
}
