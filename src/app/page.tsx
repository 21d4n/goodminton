"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trophy, ArrowRight, LogIn, BookOpen } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BWF_RULES_URL } from "@/lib/constants";

export default function LandingPage() {
  const router = useRouter();
  const { role, guestLeagueId, loading, configured, signInHostWithGoogle } = useAuth();
  const [chars, setChars] = useState(["", "", "", ""]);
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (loading) return;
    if (role === "host") {
      router.replace("/dashboard");
    } else if (role === "guest" && guestLeagueId) {
      router.replace(`/league/${guestLeagueId}`);
    }
  }, [loading, role, guestLeagueId, router]);

  function handleCharChange(idx: number, raw: string) {
    const clean = raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    if (!clean) {
      const next = [...chars];
      next[idx] = "";
      setChars(next);
      return;
    }

    // Handle paste of full 4-char code
    if (clean.length > 1) {
      const next = ["", "", "", ""];
      for (let i = 0; i < 4; i++) next[i] = clean[i] ?? "";
      setChars(next);
      const focusIdx = Math.min(clean.length, 3);
      inputRefs.current[focusIdx]?.focus();
      setError(null);
      return;
    }

    const next = [...chars];
    next[idx] = clean[0];
    setChars(next);
    setError(null);
    if (idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  }

  function handleKeyDown(idx: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !chars[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  }

  function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = chars.join("").trim().toUpperCase();
    if (code.length !== 4) {
      setError("Masukkan 4 karakter kode undangan.");
      return;
    }
    router.push(`/join/${code}`);
  }

  async function handleGoogleLogin() {
    setError(null);
    setSigningIn(true);
    try {
      await signInHostWithGoogle();
      router.push("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal masuk dengan Google. Coba lagi."
      );
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <main className="min-h-screen bg-black text-white flex flex-col justify-between px-4 py-8">
      <div className="w-full max-w-md mx-auto space-y-6">
        {/* Hero */}
        <header className="pt-4 space-y-3 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#1A1A1C] border border-white/[0.10] text-[#5CD669]">
            <Trophy className="w-6 h-6" />
          </div>
          <h1 className="text-[26px] font-extrabold tracking-wide uppercase">
            GOODMINTON
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Kelola liga badminton sirkel, skor real-time, dan klasemen otomatis.
          </p>
        </header>

        {!configured && (
          <div className="rounded-[20px] bg-amber-500/10 border border-amber-500/30 p-4 text-xs text-amber-200 leading-relaxed">
            Firebase belum dikonfigurasi. Duplikat <code className="text-white">.env.example</code> ke{" "}
            <code className="text-white">.env.local</code> dan isi kredensial Firebase untuk mengaktifkan login & database.
          </div>
        )}

        {/* Guest Join Card */}
        <section className="rounded-[24px] bg-[#1A1A1C] border border-white/[0.08] p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white">Gabung sebagai Guest</h2>
            <p className="text-xs text-zinc-400">
              Tanpa akun. Masukkan 4 karakter kode undangan dari Host.
            </p>
          </div>

          <form onSubmit={handleJoinSubmit} className="space-y-4">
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

            <button
              type="submit"
              className="w-full h-11 rounded-full bg-white text-black font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-zinc-200 active:scale-[0.98] transition cursor-pointer"
            >
              <span>Gabung Liga</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </section>

        {/* Host Login Card */}
        <section className="rounded-[24px] bg-[#1A1A1C] border border-white/[0.08] p-5 space-y-3">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white">Masuk sebagai Host</h2>
            <p className="text-xs text-zinc-400">
              Buat liga, atur peserta, generate jadwal, dan kelola hasil pertandingan.
            </p>
          </div>
          <button
            type="button"
            disabled={signingIn || !configured}
            onClick={handleGoogleLogin}
            className="w-full h-11 rounded-full bg-[#242426] border border-white/[0.10] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#2E2E30] active:scale-[0.98] transition disabled:opacity-50 cursor-pointer"
          >
            <LogIn className="w-4 h-4 text-[#5CD669]" />
            <span>{signingIn ? "Menghubungkan..." : "Masuk dengan Google"}</span>
          </button>
        </section>

        {error && (
          <p className="text-center text-xs text-red-400 px-2">{error}</p>
        )}
      </div>

      <footer className="w-full max-w-md mx-auto pt-8 text-center">
        <a
          href={BWF_RULES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5CD669] hover:opacity-80 transition"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Aturan Resmi Badminton BWF</span>
        </a>
      </footer>
    </main>
  );
}
