"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

export function RegStart() {
  const [reg, setReg] = useState("");
  const router = useRouter();

  function start(e: React.FormEvent) {
    e.preventDefault();
    const clean = reg.trim();
    router.push(clean ? `/quote?reg=${encodeURIComponent(clean)}` : "/quote");
  }

  return (
    <form onSubmit={start} className="surface-light rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
      <label htmlFor="start-reg" className="block text-lg font-bold text-foreground">
        Enter your reg to start
      </label>
      {/* <div className="mt-3 flex flex-col gap-3 sm:flex-row"> */}
      <div className="mt-3 flex flex-col gap-3 w">
        <input
          id="start-reg"
          value={reg}
          onChange={(e) => setReg(e.target.value.toUpperCase())}
          placeholder="AB12 CDE"
          maxLength={10}
          autoComplete="off"
          className="h-16 w-full min-w-0 rounded-lg border-2 border-input bg-background px-4 text-center font-display text-3xl uppercase tracking-widest text-foreground placeholder:text-muted-foreground/60 focus:border-primary-ink focus:outline-none focus:ring-2 focus:ring-primary/40 sm:flex-1"
        />
        <button
          type="submit"
          className="group inline-flex h-16 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-8 text-xl font-bold text-primary-foreground transition-all hover:brightness-110"
        >
          Get My Free Quote
          <ArrowRight className="h-6 w-6 transition-transform group-hover:translate-x-1" />
        </button>
      </div>
     <div className="mt-3 flex flex-col gap-1">
        <p className="text-base text-muted-foreground">Free quote. No obligation.</p>
        <p className="text-sm text-muted-foreground">✓ Vehicle data sourced from DVLA</p>
      </div>
    </form>
  );
}
