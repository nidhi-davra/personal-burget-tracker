"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";

const RECAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "6LcsHbkrAAAAAI2QwG5svx_hyJYNfDvQSYpJUdiX";

declare global {
  interface Window {
    grecaptcha?: any;
  }
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Load reCAPTCHA v2 checkbox script and render widget
  const widgetIdRef = useRef<number | null>(null);
  useEffect(() => {
    const renderWidget = () => {
      if (!window.grecaptcha || widgetIdRef.current !== null) return;
      const container = document.getElementById("recaptcha-container");
      if (!container) return;
      widgetIdRef.current = window.grecaptcha.render(container, {
        sitekey: RECAPTCHA_SITE_KEY,
        theme: "light",
        size: "normal",
      });
    };

    if (document.getElementById("recaptcha-script")) {
      if (window.grecaptcha) renderWidget();
      return;
    }
    const script = document.createElement("script");
    script.id = "recaptcha-script";
    script.src = "https://www.google.com/recaptcha/api.js?onload=__recaptchaOnLoad&render=explicit";
    (window as any).__recaptchaOnLoad = renderWidget;
    script.async = true;
    script.defer = true;
    document.body.appendChild(script);
    return () => {
      script.remove();
      (window as any).__recaptchaOnLoad = undefined;
    };
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true);
      setError(null);
      setSuccess(null);

      try {
        // Ensure checkbox is solved
        const token = window.grecaptcha?.getResponse(widgetIdRef.current ?? undefined);
        if (!token) {
          throw new Error("Please complete the reCAPTCHA");
        }
        const verify = await fetch("/api/verify-recaptcha", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const result = await verify.json();
        if (!verify.ok || !result?.ok) {
          throw new Error(result?.error || "reCAPTCHA failed");
        }

        await signInWithEmailAndPassword(auth, email.trim(), password);
        setSuccess("Logged in successfully.");
        router.replace("/");
        // reset after successful verification/login
        if (window.grecaptcha && widgetIdRef.current !== null) {
          window.grecaptcha.reset(widgetIdRef.current);
        }
      } catch (err: any) {
        setError(err?.message || "Login failed");
      } finally {
        setLoading(false);
      }
    },
    [email, password]
  );

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 border border-black/[.08] dark:border-white/[.145] rounded-2xl p-6"
      >
        <h1 className="text-xl font-semibold">Login</h1>

        <div className="space-y-2">
          <label className="block text-sm">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-black/[.08] dark:border-white/[.145] bg-transparent"
            required
          />
        </div>

        <div className="space-y-2">
          <label className="block text-sm">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-black/[.08] dark:border-white/[.145] bg-transparent"
            required
          />
        </div>

        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
        {success && <p className="text-sm text-green-600">{success}</p>}

        <div id="recaptcha-container" className="flex justify-center" />

        <button
          type="submit"
          disabled={loading}
          className="w-full h-10 rounded-md bg-foreground text-background disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Login"}
        </button>

        <p className="text-xs text-black/60 dark:text-white/60">
          This site is protected by reCAPTCHA and the Google Privacy Policy and Terms of Service apply.
        </p>
      </form>
    </div>
  );
}


