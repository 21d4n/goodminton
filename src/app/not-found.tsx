import Link from "next/link";
import { Trophy } from "lucide-react";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-[24px] bg-[#1A1A1C] border border-white/[0.08] p-6 text-center space-y-4">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#242426] text-[#5CD669]">
          <Trophy className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-white">Halaman Tidak Ditemukan</h1>
          <p className="text-sm text-zinc-400">
            Tautan liga atau halaman yang Anda buka tidak tersedia.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-full bg-white text-black font-semibold text-sm px-6 py-2.5 hover:bg-zinc-200 transition"
        >
          Kembali ke Beranda
        </Link>
      </div>
    </main>
  );
}
