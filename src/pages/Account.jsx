import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";

export default function Account() {
  const { user } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { data: homes = [], isSuccess } = useQuery({
    queryKey: ["account-homes"],
    queryFn: api.households.list,
    enabled: Boolean(user),
  });
  const owned = homes.filter((h) => h.permission === "owner");

  async function remove(event) {
    event.preventDefault();
    if (busy || confirmation !== "DELETE" || !password || !isSuccess) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmation }),
      });
      const result = await response.json();
      if (!response.ok || !result.success)
        throw new Error(result.message || "Please try again.");
      for (const key of Object.keys(localStorage))
        if (key.startsWith("tend_active_timer")) localStorage.removeItem(key);
      window.location.replace("/delete-account?deleted=1");
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <main className="min-h-screen bg-[#FFF8F0] px-5 py-10 text-gray-800">
      <div className="mx-auto max-w-lg space-y-5">
        <Link className="underline" to={user ? "/settings" : "/"}>
          Back to Tend
        </Link>
        <h1 className="text-2xl font-bold">Delete your Tend account</h1>
        {!user &&
          new URLSearchParams(window.location.search).has("deleted") && (
            <p role="status">Account deleted. You have been signed out.</p>
          )}
        <p>
          Deleting your account removes your sign-in, profile, memberships,
          comments and personal templates. It deletes every household you own,
          including shared schedules and logs for all its members. Other
          households retain shared activities without your account link.
          Uploaded photos are queued for removal.
        </p>
        <p>
          To leave a household you joined while keeping your account, use Leave
          household in Settings.{" "}
          <Link to="/legal?section=privacy" className="underline">
            Data use and retention
          </Link>
        </p>
        {!user ? (
          <section className="space-y-4 rounded-xl bg-white p-5">
            <p>
              Sign in to review your households, download your records, and
              confirm deletion. If you cannot sign in, use password recovery.
            </p>
            <Link
              className="inline-block underline"
              to="/login?next=delete-account"
            >
              Sign in to delete your account
            </Link>
            <Link className="block underline" to="/forgot-password">
              Recover your password
            </Link>
          </section>
        ) : (
          <form onSubmit={remove} className="space-y-4 rounded-xl bg-white p-5">
            <p className="font-medium">{user.email}</p>
            {isSuccess ? (
              <p>
                {owned.length
                  ? "Households that will be deleted"
                  : "You do not own any households."}
              </p>
            ) : (
              <p>Checking your households…</p>
            )}
            {owned.map((h) => (
              <p key={h.id} className="font-semibold">
                {h.babyName || h.name || "My household"}
              </p>
            ))}
            <a href="/api/account/export" className="block underline" download>
              Download my records first (JSON)
            </a>
            <label className="block">
              Current password
              <input
                className="mt-1 block w-full border rounded-lg p-3"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label className="block">
              Type DELETE to confirm. This cannot be undone.
              <input
                className="mt-1 block w-full border rounded-lg p-3"
                autoComplete="off"
                required
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="text-red-700">
                {error}
              </p>
            )}
            <button
              className="w-full rounded-lg bg-red-700 p-3 font-semibold text-white disabled:opacity-50"
              disabled={
                !isSuccess || busy || !password || confirmation !== "DELETE"
              }
            >
              {busy ? "Deleting…" : "Permanently delete account"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
