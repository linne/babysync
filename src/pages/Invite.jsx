import React, { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Baby } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";

export default function InvitePage() {
  const { token } = useParams();
  const { user, logout } = useAuth();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const info = useQuery({
    queryKey: ["invite", token],
    retry: false,
    queryFn: async () => {
      const response = await fetch("/api/invite/" + encodeURIComponent(token));
      if (!response.ok)
        throw new Error(
          "This invitation has expired or has already been used.",
        );
      return response.json();
    },
  });
  async function accept() {
    setSaving(true);
    try {
      const res = await fetch(
        "/api/invite/" + encodeURIComponent(token) + "/accept",
        { method: "POST" },
      );
      if (!res.ok) throw new Error((await res.json()).message);
      window.location.replace("/today");
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  }
  const query = "?invite=" + encodeURIComponent(token);
  return (
    <main className="min-h-screen flex items-center justify-center bg-[#FFF8F0] px-5">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-lg space-y-5">
        <Baby className="w-10 h-10 text-[#50744d]" />
        <h1 className="text-2xl font-bold">Join a Tend household</h1>
        {info.isLoading ? (
          <p>Checking invitation…</p>
        ) : info.isError ? (
          <p role="alert">
            {info.error.message}{" "}
            <Link to="/" className="underline">
              Go home
            </Link>
          </p>
        ) : (
          <>
            <p>
              Use the email address that received this invitation. Your role
              will be {info.data.role}.
            </p>
            {user ? (
              <>
                <p>Signed in as {user.email}</p>
                <Button disabled={saving} onClick={accept}>
                  Accept invitation
                </Button>
                <button className="block underline" onClick={logout}>
                  Sign out and reopen the invitation
                </button>
              </>
            ) : (
              <div className="flex gap-4 items-center">
                <Link
                  to={"/register" + query}
                  className="bg-[#456444] text-white px-4 py-2 rounded-lg"
                >
                  Create account
                </Link>
                <Link to={"/login" + query} className="underline">
                  Sign in
                </Link>
              </div>
            )}
            {error && (
              <p role="alert" className="text-red-700">
                {error}
              </p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
