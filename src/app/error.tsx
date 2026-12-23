"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-[24px] bg-[#1A1A1C] border border-white/[0.08] p-6 text-center space-y-4">
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-white">Terjadi Kesalahan</h1>
          <p className="text-sm text-zinc-400">
            Aplikasi mengalami gangguan sementara. Silakan coba muat ulang.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="flex-1 rounded-full bg-white text-black font-semibold text-sm py-2.5 hover:bg-zinc-200 transition cursor-pointer"
          >
            Coba Lagi
          </button>
          <Link
            href="/"
            className="flex-1 rounded-full bg-[#242426] border border-white/[0.08] text-white font-semibold text-sm py-2.5 hover:bg-[#2E2E30] transition text-center"
          >
            Beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
