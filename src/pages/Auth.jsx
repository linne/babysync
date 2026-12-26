import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Baby, Mail, Lock, User, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";

export default function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { checkAppState } = useAuth();

  const searchParams = new URLSearchParams(location.search);
  const inviteToken = searchParams.get("invite");
  const prefillEmail = searchParams.get("email");
  const isRegisterPath = location.pathname === "/register";

  const [isLogin, setIsLogin] = useState(!isRegisterPath);
  const [showPassword, setShowPassword] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  useEffect(() => {
    if (!cooldown || !verifying) return;
    const timer = setTimeout(() => setCooldown(false), 60000);
    return () => clearTimeout(timer);
  }, [cooldown, verifying]);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [inviteInfo, setInviteInfo] = useState(null);
  const [formData, setFormData] = useState({
    email: prefillEmail || "",
    password: "",
    firstName: "",
    lastName: "",
  });

  useEffect(() => {
    if (inviteToken) {
      fetch(`/api/invite/${inviteToken}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) setInviteInfo(data);
        })
        .catch(() => {});
    }
  }, [inviteToken]);

  const handleSubmit = async (e, resend = false) => {
    e.preventDefault();
    if (loading || (resend && cooldown)) return;
    setLoading(true);

    try {
      const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
      const body = {
        ...formData,
        verificationCode: resend ? undefined : code || undefined,
      };
      if (inviteToken) Object.assign(body, { inviteToken });

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (response.status === 202 && data.verificationRequired) {
        setVerifying(true);
        setCode("");
        setCooldown(true);
        toast({ title: "Check your inbox", description: data.message });
        return;
      }
      if (!response.ok) {
        throw new Error(data.message || "Authentication failed");
      }

      toast({
        title: isLogin ? "Welcome back!" : "Account created!",
        description: inviteInfo
          ? "You joined the household."
          : isLogin
            ? "You have been logged in."
            : "Your account has been created successfully.",
      });

      await checkAppState();
      navigate(
        searchParams.get("next") === "delete-account"
          ? "/delete-account"
          : "/today",
      );
    } catch (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FFF8F0] via-white to-[#F5E6D8] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#8FAE8B] rounded-2xl mb-4">
            <Baby className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Tend</h1>
          <p className="text-gray-600 mt-2">
            {inviteInfo
              ? "Use the email address that received your invitation."
              : isLogin
                ? "Welcome back!"
                : "Create your account"}
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-6 space-y-6">
          {!isLogin && (
            <p className="text-sm text-gray-600">
              For adult caregivers. Review{" "}
              <a
                className="underline"
                href="/legal?section=privacy"
                target="_blank"
                rel="noreferrer"
              >
                data use and retention
              </a>{" "}
              before adding personal information. Use fictional details in the
              demo.
            </p>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                      id="firstName"
                      placeholder="John"
                      className="pl-10"
                      value={formData.firstName}
                      onChange={(e) =>
                        setFormData({ ...formData, firstName: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    placeholder="Doe"
                    value={formData.lastName}
                    onChange={(e) =>
                      setFormData({ ...formData, lastName: e.target.value })
                    }
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  id="email"
                  disabled={loading}
                  type="email"
                  placeholder="you@example.com"
                  className="pl-10"
                  required
                  value={formData.email}
                  onChange={(e) => {
                    setVerifying(false);
                    setCode("");
                    setFormData({ ...formData, email: e.target.value });
                  }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                {isLogin && (
                  <a
                    href="/forgot-password"
                    className="text-xs text-[#8FAE8B] hover:underline"
                  >
                    Forgot password?
                  </a>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  className="pl-10 pr-10"
                  required
                  minLength={isLogin ? 1 : 8}
                  value={formData.password}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {verifying && (
              <div className="space-y-2">
                <Label htmlFor="verification">Email verification code</Label>
                <p className="text-sm text-gray-600">
                  Enter the 8 digits sent to {formData.email}. Valid for 10
                  minutes.
                </p>
                <Input
                  id="verification"
                  required
                  minLength={8}
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  maxLength={8}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                />
                <button
                  type="button"
                  className="text-sm underline disabled:no-underline disabled:text-gray-600"
                  disabled={loading || cooldown}
                  onClick={(event) => handleSubmit(event, true)}
                >
                  {cooldown
                    ? "You can resend the code after a minute."
                    : "Resend code"}
                </button>
              </div>
            )}
            <Button
              type="submit"
              className="w-full h-12 text-base font-medium bg-[#8FAE8B] hover:bg-[#7A9A76]"
              disabled={loading || (verifying && code.length !== 8)}
            >
              {loading
                ? "Please wait..."
                : verifying
                  ? "Verify email"
                  : isLogin
                    ? "Sign In"
                    : "Create Account"}
            </Button>
          </form>

          <p className="text-center text-sm text-gray-600">
            {isLogin ? "Don't have an account? " : "Already have an account? "}
            <button
              type="button"
              className="text-[#8FAE8B] hover:underline font-medium"
              disabled={loading}
              onClick={() => {
                setIsLogin(!isLogin);
                setCode("");
                setVerifying(false);
              }}
            >
              {isLogin ? "Sign up" : "Sign in"}
            </button>
          </p>
        </div>

        <p className="text-center text-xs text-gray-500 mt-6">
          Before using Tend, read{" "}
          <a href="/legal?section=terms" className="underline">
            Using Tend
          </a>{" "}
          and{" "}
          <a href="/legal?section=privacy" className="underline">
            Data use
          </a>
        </p>
      </div>
    </div>
  );
}
