import { useEffect, useRef, useState } from "react";
import {
  Ruler,
  Wallet,
  UserSearch,
  CalendarCheck2,
  MessagesSquare,
  Banknote,
  Star,
  ArrowRight,
} from "lucide-react";

// ---------------------------------------------------------------------------
// DecorLK — How It Works
// Concept: a "blueprint corridor" — a single drafting line runs down the
// page like a dimension line on a floor plan, with each stage of the real
// product flow (quiz → estimate → designer match → meeting → chat → payment
// → review) hung off it like a room off a hallway. Numbers are load-bearing
// here because the order is the actual sequence a client moves through.
// Light theme: white base, single vivid orange as the working accent.
// ---------------------------------------------------------------------------

const STEPS = [
  {
    n: "01",
    icon: Ruler,
    tag: "Tell us the room",
    title: "Answer a 2-minute style quiz",
    body: "List your rooms and square footage, pick a finish level and a budget range. No account needed — we save it to your profile automatically if you're logged in.",
    meta: "Room type · sqft · finish · budget range",
  },
  {
    n: "02",
    icon: Wallet,
    tag: "Instant numbers",
    title: "Get a line-item budget estimate",
    body: "We price out materials, labor days and a style multiplier on the spot, add applicable government tax, and show the full breakdown — then let you download it as a PDF to keep.",
    meta: "Materials + labor + tax = total estimate",
  },
  {
    n: "03",
    icon: UserSearch,
    tag: "Matched, not assigned",
    title: "See designers ranked by fit",
    body: "Every active designer is scored against your quiz — budget range, style tags, rating, years of experience and completed projects — so the match percentage means something.",
    meta: "Budget fit · style tags · rating · experience",
  },
  {
    n: "04",
    icon: CalendarCheck2,
    tag: "Lock a slot",
    title: "Book a consultation",
    body: "Pick an online or in-person meeting between 9 AM and 6 PM. The slot is checked against both your calendar and theirs, so double-bookings can't happen.",
    meta: "9:00–18:00 · online or on-site",
  },
  {
    n: "05",
    icon: MessagesSquare,
    tag: "Stay in sync",
    title: "Chat with your designer live",
    body: "Once you're paired, a direct message thread opens between you and your designer — real-time, no email back-and-forth, with the full history saved.",
    meta: "Real-time messaging, saved history",
  },
  {
    n: "06",
    icon: Banknote,
    tag: "Pay in stages",
    title: "Track the build and pay as it moves",
    body: "Your designer marks the project not started → started → completed and sets a final cost. You pay a deposit up front and the remainder when the work is done.",
    meta: "Deposit now · balance on completion",
  },
  {
    n: "07",
    icon: Star,
    tag: "Close the loop",
    title: "Leave a verified review",
    body: "Only clients who've been through the process can post — your review is tagged to the real project and designer, and helps score recommendations for the next person.",
    meta: "Verified · tied to your project",
  },
];

function useReveal() {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          obs.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, shown];
}

function Step({ step, index }) {
  const [ref, shown] = useReveal();
  const Icon = step.icon;
  const isLast = index === STEPS.length - 1;

  return (
    <div ref={ref} className="relative flex gap-5 sm:gap-8">
      {/* rail */}
      <div className="flex flex-col items-center">
        <div
          className={`flex h-11 w-11 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-full border-2 bg-white shadow-sm transition-all duration-500 ${
            shown
              ? "border-[#E85D25] scale-100 opacity-100"
              : "border-[#F0DFC8] scale-90 opacity-0"
          }`}
        >
          <Icon className="h-5 w-5 sm:h-6 sm:w-6 text-[#E85D25]" strokeWidth={1.75} />
        </div>
        {!isLast && (
          <div className="relative mt-1 w-px flex-1 bg-[#F0DFC8]">
            <div
              className={`absolute left-1/2 top-0 -translate-x-1/2 w-px bg-[#E85D25]/50 transition-all duration-700 ${
                shown ? "h-full" : "h-0"
              }`}
            />
            {/* tick mark like a dimension line */}
            <div className="absolute left-1/2 top-1/3 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border-r border-t border-[#F0DFC8]" />
          </div>
        )}
      </div>

      {/* content card */}
      <div
        className={`mb-10 sm:mb-14 flex-1 rounded-sm border border-[#d4a058] bg-[#e7dbc9] p-5 sm:p-7 shadow-[0_1px_2px_0_rgba(43,24,16,0.06)] transition-all duration-500 ${
          shown ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-mono-tech text-xs tracking-[0.2em] text-[#E85D25]">
            STEP {step.n}
          </span>
          <span className="hidden sm:inline font-mono-tech text-[11px] tracking-wide text-[#9C8A76]">
            {step.tag}
          </span>
        </div>
        <h3 className="mt-2 font-display text-xl sm:text-2xl font-semibold leading-snug text-[#2B1810]">
          {step.title}
        </h3>
        <p className="mt-2 text-[15px] leading-relaxed text-[#5C4633]">
          {step.body}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[#F0DFC8] pt-3">
          <span className="font-mono-tech text-[11px] text-[#B5502A]">
            {step.meta}
          </span>
          {step.action && (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2B1810] underline decoration-[#E85D25] decoration-2 underline-offset-4 hover:text-[#E85D25] transition-colors"
            >
              <step.action.icon className="h-3.5 w-3.5" />
              {step.action.label}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function HowItWorks() {
  return (
    <div className="bg-white">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Space+Mono:wght@400;700&display=swap');
        .font-display { font-family: 'Fraunces', ui-serif, serif; }
        .font-mono-tech { font-family: 'Space Mono', ui-monospace, monospace; }
      `}</style>

      {/* HERO */}
      <section className="relative overflow-hidden pt-28 pb-20 sm:pt-36 sm:pb-28">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              "radial-gradient(#F3B78A 0.8px, transparent 0.8px)",
            backgroundSize: "22px 22px",
          }}
        />
        <div
          className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full opacity-25 blur-3xl"
          style={{ background: "#F3B78A" }}
        />
        <div className="relative mx-auto max-w-3xl px-6 text-center">
          <span className="font-mono-tech text-xs tracking-[0.3em] text-[#E85D25]">
            HOW DECORLK WORKS
          </span>
          <h1 className="mt-5 font-display text-4xl sm:text-5xl font-semibold leading-[1.15] text-[#2B1810]">
            Every room starts as a set of numbers
            <br className="hidden sm:block" /> before it becomes a room.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-[15px] sm:text-base leading-relaxed text-[#6B5A47]">
            Seven stages, start to finish — from a two-minute quiz to a
            verified review — with a real designer matched to your budget at
            every step, not just a form in a queue.
          </p>
          <a
            href="/quiz"
            className="mt-8 inline-flex items-center gap-2 rounded-sm bg-[#E85D25] px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 hover:bg-[#D6501B]"
          >
            Start the style quiz
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </section>

      {/* CORRIDOR / STEPS */}
      <section className="relative mx-auto max-w-2xl px-6 pb-24">
        {STEPS.map((step, i) => (
          <Step key={step.n} step={step} index={i} />
        ))}
      </section>

      {/* FOOTER CTA */}
      <section className="border-t border-[#F0DFC8] bg-[#FFF8F0] py-16">
        <div className="mx-auto max-w-2xl px-6 text-center">
          <p className="font-mono-tech text-xs tracking-[0.25em] text-[#E85D25]">
            END OF LINE
          </p>
          <h2 className="mt-4 font-display text-2xl sm:text-3xl font-semibold text-[#2B1810]">
            Your estimate is two minutes away.
          </h2>
          <a
            href="/quiz"
            className="mt-7 inline-flex items-center gap-2 rounded-sm border border-[#E85D25] px-6 py-3 text-sm font-semibold text-[#E85D25] transition-colors hover:bg-[#E85D25] hover:text-white"
          >
            Get my budget estimate
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </section>
    </div>
  );
}