"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Check, ChevronLeft, Copy, RotateCcw, Sparkles } from "lucide-react";
import { useLeagueData } from "@/hooks/useLeagueData";
import { SegmentedControl } from "@/components/ui/Primitives";
import { computeStandings } from "@/lib/engine/standings";
import {
  generateLeaguePrompt,
  type PromptTemplateType,
} from "@/lib/prompts";

export default function LeaguePromptsPage() {
  const params = useParams<{ leagueId: string }>();
  const router = useRouter();
  const leagueId = params.leagueId;
  const { league, participants, matches, isHost, loading, error } =
    useLeagueData(leagueId);

  const [template, setTemplate] = useState<PromptTemplateType>("poster");
  const [promptText, setPromptText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const standings = useMemo(
    () => computeStandings(participants, matches),
    [participants, matches]
  );

  function handleGenerate() {
    if (!league) return;
    const generated = generateLeaguePrompt(template, {
      league,
      participants,
      matches,
      standings,
    });
    setPromptText(generated);
    setCopied(false);
  }

  async function handleCopy() {
    if (!promptText) return;
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback not needed
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-black text-white p-4">
        <div className="max-w-2xl mx-auto pt-6 space-y-4 animate-pulse">
          <div className="h-10 w-1/2 rounded-full bg-white/[0.08]" />
          <div className="h-48 rounded-[20px] bg-[#1A1A1C]" />
        </div>
      </main>
    );
  }

  if (error || !league || !isHost) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-[24px] bg-[#1A1A1C] p-6 text-center space-y-4">
          <p className="text-sm text-red-400">
            Fitur AI Prompt Generator hanya dapat diakses oleh Host liga.
          </p>
          <button
            type="button"
            onClick={() => router.replace(`/league/${leagueId}`)}
            className="rounded-full bg-white text-black font-semibold text-sm px-6 py-2.5 cursor-pointer"
          >
            Kembali ke Liga
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black text-white pb-16">
      <div className="max-w-2xl mx-auto px-4 pt-4 space-y-5">
        <header className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Kembali"
            onClick={() => router.push(`/league/${leagueId}`)}
            className="w-10 h-10 rounded-full bg-[#18181A] border border-white/[0.12] flex items-center justify-center text-white hover:bg-[#242426] active:scale-95 transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-white">AI Prompt Generator</h1>
            <p className="text-xs text-zinc-400">{league.name}</p>
          </div>
        </header>

        <section className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-medium text-zinc-400">Pilih Template</p>
            <SegmentedControl
              value={template}
              onChange={(next) => {
                setTemplate(next);
                setCopied(false);
              }}
              options={[
                { value: "poster", label: "Poster Liga" },
                { value: "schedule", label: "Visual Jadwal" },
                { value: "standings", label: "Klasemen" },
              ]}
            />
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            className="w-full h-11 rounded-full bg-white text-black font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-zinc-200 active:scale-[0.98] transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Buat Prompt dari Data Liga</span>
          </button>
        </section>

        {promptText !== null && (
          <section className="space-y-3">
            <textarea
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              rows={14}
              aria-label="Editor Prompt"
              className="w-full rounded-[20px] bg-[#1A1A1C] border border-white/[0.10] p-4 text-sm text-zinc-100 leading-relaxed focus:outline-none focus:border-[#5CD669]"
            />

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleGenerate}
                className="flex-1 h-11 rounded-full bg-[#242426] border border-white/[0.08] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#2E2E30] transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className={`flex-1 h-11 rounded-full font-semibold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                  copied
                    ? "bg-[#5CD669] text-black"
                    : "bg-white text-black hover:bg-zinc-200"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Prompt Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Salin Prompt</span>
                  </>
                )}
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
