"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Droplets, Flame, Sparkles, Sprout } from "lucide-react";
import { PLANT_STAGES, type MonthlyPlantData } from "@/lib/plant";

function PlantIllustration({
  stageIndex,
  pulseKey,
  reducedMotion,
}: {
  stageIndex: number;
  pulseKey: number;
  reducedMotion: boolean;
}) {
  const swayTransition = reducedMotion
    ? undefined
    : {
        duration: 4.2,
        repeat: Infinity,
        ease: "easeInOut" as const,
      };

  return (
    <svg
      viewBox="0 0 220 170"
      className="h-40 w-full max-w-[230px] overflow-visible select-none"
      role="img"
      aria-label={`Plant at stage ${stageIndex + 1}: ${PLANT_STAGES[stageIndex]?.name ?? "Plant"}`}
    >
      <defs>
        <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="soilTop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#86efac" />
          <stop offset="100%" stopColor="#22c55e" />
        </linearGradient>
        <linearGradient id="soilEarth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#92400e" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <linearGradient id="trunkGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#78350f" />
          <stop offset="55%" stopColor="#92400e" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="leafLight" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="leafDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>

      {/* Warm sun aura */}
      <motion.circle
        cx="178"
        cy="30"
        r="28"
        fill="url(#sunGlow)"
        animate={reducedMotion ? undefined : { scale: [1, 1.12, 1], opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      />
      <circle cx="178" cy="30" r="10" fill="#fbbf24" opacity="0.9" />

      {/* Soft drifting cloud */}
      <motion.g
        opacity="0.55"
        animate={reducedMotion ? undefined : { x: [0, 8, 0] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      >
        <ellipse cx="46" cy="34" rx="16" ry="7" fill="#ffffff" />
        <ellipse cx="56" cy="31" rx="11" ry="6" fill="#ffffff" />
      </motion.g>

      {/* Forest-style floating island / soil mound */}
      <ellipse cx="110" cy="154" rx="64" ry="8" fill="#0f172a" opacity="0.09" />
      <path
        d="M52 136 Q110 124 168 136 Q160 156 110 158 Q60 156 52 136 Z"
        fill="url(#soilEarth)"
      />
      <ellipse cx="110" cy="136" rx="58" ry="11" fill="url(#soilTop)" />
      {/* Tiny grass tufts */}
      <path d="M68 134 L65 127 L71 133 Z" fill="#16a34a" />
      <path d="M150 133 L154 126 L147 132 Z" fill="#16a34a" />
      <ellipse cx="110" cy="137" rx="18" ry="4" fill="#78350f" opacity="0.35" />

      {/* Interactive nurture sparkle droplets */}
      <AnimatePresence>
        {pulseKey > 0 && !reducedMotion && (
          <motion.g
            key={pulseKey}
            initial={{ opacity: 1, y: 0 }}
            animate={{ opacity: 0, y: -26 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: "easeOut" }}
          >
            <circle cx="84" cy="96" r="3" fill="#38bdf8" />
            <circle cx="136" cy="90" r="3.5" fill="#34d399" />
            <circle cx="110" cy="72" r="2.5" fill="#fbbf24" />
          </motion.g>
        )}
      </AnimatePresence>

      {/* Animated plant body — anchored at soil center (110, 136) */}
      <motion.g
        key={`${stageIndex}-${pulseKey}`}
        style={{ originX: "110px", originY: "136px" }}
        initial={reducedMotion ? false : { scale: 0.82, opacity: 0.4 }}
        animate={
          reducedMotion
            ? { scale: 1, opacity: 1 }
            : {
                scale: [0.94, 1.04, 1],
                opacity: 1,
                rotate: stageIndex === 0 ? 0 : [-1.4, 1.4, -1.4],
              }
        }
        transition={{
          scale: { duration: 0.45, ease: "easeOut" },
          opacity: { duration: 0.3 },
          rotate: swayTransition,
        }}
      >
        {/* Stage 0: Dormant Seed */}
        {stageIndex === 0 && (
          <g>
            <ellipse cx="110" cy="132" rx="8" ry="6" fill="#b45309" />
            <path d="M107 128 Q110 124 113 128" stroke="#fde68a" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          </g>
        )}

        {/* Stage 1: First Sprout */}
        {stageIndex === 1 && (
          <g>
            <path
              d="M110 136 Q109 118 110 105"
              stroke="#10b981"
              strokeWidth="4.5"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M110 112 C96 110 91 96 105 97 C109 98 110 105 110 112 Z"
              fill="url(#leafLight)"
            />
            <path
              d="M110 108 C124 106 129 92 115 93 C111 94 110 101 110 108 Z"
              fill="url(#leafDark)"
            />
          </g>
        )}

        {/* Stage 2: Leafy Seedling */}
        {stageIndex === 2 && (
          <g>
            <path
              d="M110 136 Q108 108 110 80"
              stroke="#059669"
              strokeWidth="5.5"
              strokeLinecap="round"
              fill="none"
            />
            {/* Lower leaves */}
            <path d="M109 116 C90 115 84 99 101 100 C106 101 109 109 109 116 Z" fill="url(#leafDark)" />
            <path d="M110 112 C129 111 135 95 118 96 C113 97 110 105 110 112 Z" fill="url(#leafLight)" />
            {/* Upper leaves */}
            <path d="M110 93 C93 90 89 74 105 76 C109 78 110 86 110 93 Z" fill="url(#leafLight)" />
            <path d="M110 89 C127 86 131 70 115 72 C111 74 110 82 110 89 Z" fill="url(#leafDark)" />
            {/* Top bud */}
            <circle cx="110" cy="76" r="4.5" fill="#6ee7b7" />
          </g>
        )}

        {/* Stage 3: Growing Sapling */}
        {stageIndex === 3 && (
          <g>
            {/* Trunk + side branch */}
            <path
              d="M106 136 Q107 108 108 82 L112 82 Q113 108 114 136 Z"
              fill="url(#trunkGrad)"
            />
            <path d="M109 104 L95 92" stroke="#92400e" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M111 98 L125 87" stroke="#92400e" strokeWidth="3.5" strokeLinecap="round" />
            {/* Canopy puffs */}
            <circle cx="92" cy="86" r="16" fill="url(#leafDark)" />
            <circle cx="128" cy="84" r="16" fill="url(#leafDark)" />
            <circle cx="110" cy="70" r="22" fill="url(#leafLight)" />
            <circle cx="101" cy="78" r="15" fill="#34d399" opacity="0.85" />
          </g>
        )}

        {/* Stage 4: Lush Tree */}
        {stageIndex === 4 && (
          <g>
            {/* Sturdy Forest-style trunk */}
            <path
              d="M103 136 Q106 105 107 74 L113 74 Q114 105 117 136 Z"
              fill="url(#trunkGrad)"
            />
            <path d="M108 98 L88 83" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
            <path d="M112 94 L132 80" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
            {/* Layered lush canopy */}
            <circle cx="82" cy="82" r="21" fill="url(#leafDark)" />
            <circle cx="138" cy="80" r="21" fill="url(#leafDark)" />
            <circle cx="96" cy="60" r="23" fill="url(#leafLight)" />
            <circle cx="124" cy="60" r="22" fill="url(#leafDark)" />
            <circle cx="110" cy="48" r="24" fill="url(#leafLight)" />
            <circle cx="110" cy="74" r="22" fill="#10b981" />
            {/* Sunlit highlights */}
            <circle cx="103" cy="42" r="7" fill="#6ee7b7" opacity="0.55" />
            <circle cx="88" cy="74" r="6" fill="#6ee7b7" opacity="0.4" />
          </g>
        )}

        {/* Stage 5: Blooming Forest Tree */}
        {stageIndex === 5 && (
          <g>
            {/* Trunk */}
            <path
              d="M101 136 Q105 102 106 68 L114 68 Q115 102 119 136 Z"
              fill="url(#trunkGrad)"
            />
            <path d="M107 96 L84 80" stroke="#78350f" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M113 92 L136 78" stroke="#78350f" strokeWidth="4.5" strokeLinecap="round" />
            {/* Full blooming canopy */}
            <circle cx="78" cy="80" r="23" fill="url(#leafDark)" />
            <circle cx="142" cy="78" r="23" fill="url(#leafDark)" />
            <circle cx="92" cy="56" r="25" fill="url(#leafLight)" />
            <circle cx="128" cy="56" r="25" fill="url(#leafDark)" />
            <circle cx="110" cy="42" r="27" fill="url(#leafLight)" />
            <circle cx="110" cy="72" r="25" fill="#10b981" />
            {/* Golden & blossom accents */}
            <circle cx="92" cy="46" r="4.5" fill="#fde68a" />
            <circle cx="126" cy="50" r="4" fill="#fbcfe8" />
            <circle cx="110" cy="30" r="4.5" fill="#fbcfe8" />
            <circle cx="80" cy="76" r="4" fill="#fde68a" />
            <circle cx="140" cy="72" r="4.5" fill="#fde68a" />
            <circle cx="114" cy="64" r="4" fill="#fbcfe8" />
            {/* Floating fireflies */}
            {!reducedMotion && (
              <>
                <motion.circle
                  cx="62"
                  cy="52"
                  r="2.5"
                  fill="#fde047"
                  animate={{ y: [-4, 5, -4], opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 3.1, repeat: Infinity, ease: "easeInOut" }}
                />
                <motion.circle
                  cx="162"
                  cy="58"
                  r="2.5"
                  fill="#fde047"
                  animate={{ y: [4, -6, 4], opacity: [0.35, 1, 0.35] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                />
              </>
            )}
          </g>
        )}
      </motion.g>
    </svg>
  );
}

export default function MonthlyPlantCard({ plant }: { plant: MonthlyPlantData }) {
  const [previewStage, setPreviewStage] = useState<number | null>(null);
  const [pulseKey, setPulseKey] = useState(0);
  const reducedMotion = useReducedMotion() ?? false;

  const shownIndex = previewStage ?? plant.stage.index;
  const shownStage = PLANT_STAGES[shownIndex] ?? plant.stage;
  const isPreviewing = previewStage !== null && previewStage !== plant.stage.index;

  function handleNurture() {
    setPulseKey((k) => k + 1);
  }

  return (
    <section
      aria-label={`${plant.monthLabel} growing plant`}
      className="mt-3.5 overflow-hidden rounded-3xl bg-white shadow-[var(--card-shadow)] ring-1 ring-slate-200/80"
    >
      {/* Terrarium header + animated Forest scene */}
      <div className="relative bg-gradient-to-b from-emerald-50/90 via-teal-50/40 to-amber-50/30 px-4 pb-3 pt-4 dark:from-emerald-950/50 dark:via-slate-900 dark:to-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sprout className="h-4 w-4 text-accent-600 dark:text-emerald-400" aria-hidden="true" />
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-700 dark:text-emerald-300">
              {plant.monthLabel} Grove
            </p>
          </div>
          {plant.currentStreak > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
              <Flame className="h-3 w-3" aria-hidden="true" />
              {plant.currentStreak}-day streak
            </span>
          ) : (
            <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200/70 dark:bg-slate-800 dark:text-slate-300">
              Stage {shownIndex + 1} / {PLANT_STAGES.length}
            </span>
          )}
        </div>

        {/* Clickable animated plant */}
        <button
          type="button"
          onClick={handleNurture}
          aria-label="Tap to nurture your plant"
          className="mx-auto mt-1 flex w-full flex-col items-center justify-center rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
        >
          <PlantIllustration
            stageIndex={shownIndex}
            pulseKey={pulseKey}
            reducedMotion={reducedMotion}
          />
        </button>

        {/* Stage title & interactive stage selector */}
        <div className="mt-1 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-display text-base font-semibold text-slate-900">
              <span>{shownStage.name}</span>
              {isPreviewing && (
                <span className="rounded-full bg-slate-900/10 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/15 dark:text-slate-300">
                  Preview
                </span>
              )}
            </p>
            <p className="text-xs text-slate-500">{shownStage.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={handleNurture}
            aria-label="Water plant animation"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/90 text-sky-600 shadow-xs ring-1 ring-slate-200/80 transition hover:bg-sky-50 active:scale-90 dark:bg-slate-800 dark:text-sky-400"
          >
            <Droplets className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Stage preview dots (peek at how the plant grows) */}
        <div className="mt-3 flex items-center gap-1.5" role="group" aria-label="Growth stages">
          {PLANT_STAGES.map((s) => {
            const reached = s.index <= plant.stage.index;
            const selected = s.index === shownIndex;
            return (
              <button
                key={s.index}
                type="button"
                onClick={() =>
                  setPreviewStage(s.index === plant.stage.index ? null : s.index)
                }
                aria-label={`Stage ${s.index + 1}: ${s.name}${reached ? " (unlocked)" : " (preview)"}`}
                aria-pressed={selected}
                className={`h-2 flex-1 rounded-full transition-all ${
                  selected
                    ? "bg-accent-600 ring-2 ring-accent-500/30"
                    : reached
                      ? "bg-emerald-400/80 hover:bg-emerald-500"
                      : "bg-slate-200/90 hover:bg-slate-300 dark:bg-slate-700"
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Streak dots & next stage progress */}
      <div className="px-4 py-3.5">
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
          <span>
            {plant.nextStage ? (
              <>
                <span className="font-semibold text-slate-800">
                  {plant.activationsToNext}{" "}
                  {plant.activationsToNext === 1 ? "check-in" : "check-ins"}
                </span>{" "}
                to {plant.nextStage.name}
              </>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-accent-700 dark:text-emerald-400">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Max bloom reached this month!
              </span>
            )}
          </span>
          <span className="tabular-nums">
            {plant.activeDays} active {plant.activeDays === 1 ? "day" : "days"}
          </span>
        </div>

        {/* 7-day activity streak strip */}
        <div className="mt-3 grid grid-cols-7 gap-1.5" aria-label="Last 7 days activity">
          {plant.recentDays.map((day) => (
            <div key={day.date} className="flex flex-col items-center gap-1">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition ${
                  day.active
                    ? "bg-accent-600 text-white shadow-xs shadow-accent-600/25"
                    : day.isToday
                      ? "bg-accent-50 text-accent-700 ring-2 ring-accent-400/60 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "bg-slate-100 text-slate-400"
                }`}
                title={`${day.date}: ${day.active ? "Active" : "No logs"}`}
              >
                {day.active ? "🌱" : day.label}
              </span>
              <span
                className={`text-[10px] font-medium ${
                  day.isToday ? "font-bold text-accent-700 dark:text-emerald-400" : "text-slate-400"
                }`}
              >
                {day.isToday ? "Today" : day.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
