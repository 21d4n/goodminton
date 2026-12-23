"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trophy, ArrowRight } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

function GoogleLogo() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.61H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.99-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1C6.23 6.87 8.88 4.76 12 4.76z"
      />
    </svg>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const { role, guestLeagueId, loading, configured, signInHostWithGoogle } =
    useAuth();
  const [chars, setChars] = useState(["", "", "", ""]);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [checkingCode, setCheckingCode] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const focusResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (loading) return;
    if (role === "host") {
      router.replace("/dashboard");
    }
  }, [loading, role, router]);

  // Safeguard: reset button if user closes OAuth popup and browser swallows reject event
  useEffect(() => {
    if (!signingIn) return;
    function handleWindowFocus() {
      if (focusResetTimer.current) clearTimeout(focusResetTimer.current);
      focusResetTimer.current = setTimeout(() => {
        setSigningIn(false);
      }, 1200);
    }
    window.addEventListener("focus", handleWindowFocus);
    return () => {
      window.removeEventListener("focus", handleWindowFocus);
      if (focusResetTimer.current) clearTimeout(focusResetTimer.current);
    };
  }, [signingIn]);

  function handleCharChange(idx: number, raw: string) {
    const clean = raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    if (!clean) {
      const next = [...chars];
      next[idx] = "";
      setChars(next);
      return;
    }

    if (clean.length > 1) {
      const next = ["", "", "", ""];
      for (let i = 0; i < 4; i++) next[i] = clean[i] ?? "";
      setChars(next);
      const focusIdx = Math.min(clean.length, 3);
      inputRefs.current[focusIdx]?.focus();
      setCodeError(null);
      return;
    }

    const next = [...chars];
    next[idx] = clean[0];
    setChars(next);
    setCodeError(null);
    if (idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  }

  function handleKeyDown(idx: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !chars[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  }

  async function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = chars.join("").trim().toUpperCase();
    if (code.length !== 4) {
      setCodeError("Kode undangan tidak valid");
      return;
    }

    setCodeError(null);
    setCheckingCode(true);
    try {
      const res = await fetch(
        `/api/guest/preview?code=${encodeURIComponent(code)}`
      );
      if (!res.ok) {
        setCodeError("Kode undangan tidak valid");
        return;
      }
      router.push(`/join/${code}`);
    } catch {
      setCodeError("Gagal memeriksa kode undangan. Coba lagi.");
    } finally {
      setCheckingCode(false);
    }
  }

  async function handleGoogleLogin() {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInHostWithGoogle();
      if (focusResetTimer.current) clearTimeout(focusResetTimer.current);
      router.push("/dashboard");
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request"
      ) {
        return;
      }
      if (code === "auth/unauthorized-domain") {
        setAuthError(
          "Domain ini belum diizinkan di Firebase Auth. Buka lewat localhost atau tambahkan domain ini di Firebase Console."
        );
        return;
      }
      setAuthError(
        err instanceof Error
          ? err.message
          : "Gagal masuk dengan Google. Coba lagi."
      );
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <main className="min-h-screen bg-black text-white flex flex-col justify-center px-4 py-8">
      <div className="w-full max-w-md mx-auto space-y-6">
        {/* Hero */}
        <header className="space-y-3 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#1A1A1C] border border-white/[0.10] text-[#5CD669]">
            <Trophy className="w-6 h-6" />
          </div>
          <h1 className="text-[26px] font-extrabold tracking-wide uppercase">
            GOODMINTON
          </h1>
        </header>

        {!configured && (
          <div className="rounded-[20px] bg-amber-500/10 border border-amber-500/30 p-4 text-xs text-amber-200 leading-relaxed">
            Firebase belum dikonfigurasi. Duplikat{" "}
            <code className="text-white">.env.example</code> ke{" "}
            <code className="text-white">.env.local</code> dan isi kredensial
            Firebase untuk mengaktifkan login dan database.
          </div>
        )}

        {role === "guest" && guestLeagueId && (
          <button
            type="button"
            onClick={() => router.push(`/league/${guestLeagueId}`)}
            className="w-full rounded-[20px] bg-[#1A1A1C] border border-[#5CD669]/35 px-4 py-3 flex items-center justify-between text-sm font-semibold text-[#5CD669] hover:bg-[#222224] transition cursor-pointer"
          >
            <span>Lanjut ke Liga Aktif</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}

        {/* Guest Join Card */}
        <section className="rounded-[24px] bg-[#1A1A1C] border border-white/[0.08] p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white">Gabung Liga</h2>
            <p className="text-xs text-zinc-400">
              Masukkan kode undangan dari Host.
            </p>
          </div>

          <form onSubmit={handleJoinSubmit} className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-2.5">
                {chars.map((ch, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="text"
                    autoCapitalize="characters"
                    maxLength={4}
                    value={ch}
                    aria-label={`Karakter kode ${idx + 1}`}
                    onChange={(e) => handleCharChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    className="w-14 h-14 rounded-2xl bg-[#121214] border border-white/[0.12] text-center text-2xl font-bold uppercase tabular-nums text-white focus:outline-none focus:border-[#5CD669] transition"
                  />
                ))}
              </div>
              {codeError && (
                <p className="text-center text-xs text-red-400">{codeError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={checkingCode}
              className="w-full h-11 rounded-full bg-white text-black font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-zinc-200 active:scale-[0.98] transition disabled:opacity-50 cursor-pointer"
            >
              <span>{checkingCode ? "Memeriksa..." : "Gabung Liga"}</span>
              {!checkingCode && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </section>

        {/* Host Login Card */}
        <section className="rounded-[24px] bg-[#1A1A1C] border border-white/[0.08] p-5 space-y-3">
          <h2 className="text-base font-bold text-white">
            Masuk untuk membuat liga
          </h2>
          <button
            type="button"
            disabled={signingIn || !configured}
            onClick={handleGoogleLogin}
            className="w-full h-11 rounded-full bg-[#242426] border border-white/[0.10] text-white font-semibold text-sm inline-flex items-center justify-center gap-2.5 hover:bg-[#2E2E30] active:scale-[0.98] transition disabled:opacity-50 cursor-pointer"
          >
            <GoogleLogo />
            <span>
              {signingIn ? "Menghubungkan..." : "Masuk dengan Google"}
            </span>
          </button>
          {authError && (
            <p className="text-xs text-red-400 leading-relaxed">{authError}</p>
          )}
        </section>
      </div>
    </main>
  );
}
