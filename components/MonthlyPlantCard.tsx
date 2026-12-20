"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Droplets, Flame, Sparkles, Sprout } from "lucide-react";
import { PLANT_STAGES, type MonthlyPlantData } from "@/lib/plant";

function PlantFace({
  cx,
  cy,
  scale = 1,
  sleepy = false,
  excited = false,
  reducedMotion = false,
}: {
  cx: number;
  cy: number;
  scale?: number;
  sleepy?: boolean;
  excited?: boolean;
  reducedMotion?: boolean;
}) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      {/* Rosy cheeks */}
      <ellipse cx="-11" cy="3.5" rx="3.5" ry="2" fill="#fb7185" opacity={excited ? 0.7 : 0.45} />
      <ellipse cx="11" cy="3.5" rx="3.5" ry="2" fill="#fb7185" opacity={excited ? 0.7 : 0.45} />

      {/* Eyes */}
      {excited ? (
        <>
          {/* Happy ^ ^ squinting eyes on tap */}
          <path
            d="M-10 -1.5 Q-7 -5.5 -4 -1.5"
            stroke="#0f172a"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M4 -1.5 Q7 -5.5 10 -1.5"
            stroke="#0f172a"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : sleepy ? (
        <>
          {/* Cozy sleepy seed eyes */}
          <path
            d="M-9 -1 Q-6.5 1.8 -4 -1"
            stroke="#451a03"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M4 -1 Q6.5 1.8 9 -1"
            stroke="#451a03"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : (
        <motion.g
          style={{ originX: "0px", originY: "-2px" }}
          animate={reducedMotion ? undefined : { scaleY: [1, 1, 1, 0.12, 1, 1] }}
          transition={{ duration: 4.5, repeat: Infinity, times: [0, 0.86, 0.9, 0.93, 0.96, 1] }}
        >
          {/* Left eye with cute white shine */}
          <circle cx="-7" cy="-2" r="3" fill="#0f172a" />
          <circle cx="-8" cy="-3.2" r="1.1" fill="#ffffff" />
          {/* Right eye with cute white shine */}
          <circle cx="7" cy="-2" r="3" fill="#0f172a" />
          <circle cx="6" cy="-3.2" r="1.1" fill="#ffffff" />
        </motion.g>
      )}

      {/* Mouth */}
      {excited ? (
        <>
          {/* Big joyful open smile */}
          <path
            d="M-6 2.5 Q0 10.5 6 2.5 Z"
            fill="#0f172a"
            stroke="#0f172a"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M-3 6.2 Q0 8.5 3 6.2" fill="#fb7185" />
        </>
      ) : sleepy ? (
        <path
          d="M-2.5 3.5 Q0 5 2.5 3.5"
          stroke="#451a03"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <path
          d="M-5.5 2.5 Q0 7.8 5.5 2.5"
          stroke="#0f172a"
          strokeWidth="2.1"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </g>
  );
}

function PlantIllustration({
  stageIndex,
  pulseKey,
  excited,
  reducedMotion,
}: {
  stageIndex: number;
  pulseKey: number;
  excited: boolean;
  reducedMotion: boolean;
}) {
  return (
    <svg
      viewBox="0 0 220 172"
      className="h-44 w-full max-w-[240px] overflow-visible select-none"
      role="img"
      aria-label={`Smiling plant at stage ${stageIndex + 1}: ${PLANT_STAGES[stageIndex]?.name ?? "Plant"}`}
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
      <ellipse cx="110" cy="156" rx="64" ry="8" fill="#0f172a" opacity="0.09" />
      <path
        d="M52 138 Q110 126 168 138 Q160 158 110 160 Q60 158 52 138 Z"
        fill="url(#soilEarth)"
      />
      <ellipse cx="110" cy="138" rx="58" ry="11" fill="url(#soilTop)" />
      {/* Tiny grass tufts */}
      <path d="M68 136 L65 129 L71 135 Z" fill="#16a34a" />
      <path d="M150 135 L154 128 L147 134 Z" fill="#16a34a" />
      <ellipse cx="110" cy="139" rx="18" ry="4" fill="#78350f" opacity="0.35" />

      {/* Tap reaction sparkles + hearts */}
      <AnimatePresence>
        {pulseKey > 0 && !reducedMotion && (
          <motion.g
            key={pulseKey}
            initial={{ opacity: 1, y: 0, scale: 0.7 }}
            animate={{ opacity: 0, y: -32, scale: 1.15 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85, ease: "easeOut" }}
          >
            <circle cx="80" cy="90" r="3.5" fill="#38bdf8" />
            <circle cx="140" cy="86" r="4" fill="#34d399" />
            <circle cx="110" cy="64" r="3" fill="#fbbf24" />
            {/* Tiny floating heart */}
            <path
              d="M126 70 C126 67 122 65 120 68 C118 65 114 67 114 70 C114 74 120 77.5 120 77.5 C120 77.5 126 74 126 70 Z"
              fill="#fb7185"
            />
          </motion.g>
        )}
      </AnimatePresence>

      {/* Outer tap hop/wiggle wrapper */}
      <motion.g
        key={`hop-${pulseKey}`}
        style={{ originX: "110px", originY: "138px" }}
        animate={
          pulseKey > 0 && !reducedMotion
            ? {
                y: [0, -14, 0, -5, 0],
                rotate: [0, -9, 9, -4, 0],
                scaleX: [1, 0.92, 1.08, 0.98, 1],
                scaleY: [1, 1.12, 0.92, 1.03, 1],
              }
            : { y: 0, rotate: 0, scaleX: 1, scaleY: 1 }
        }
        transition={{ duration: 0.65, ease: "easeOut" }}
      >
        {/* PvZ-style rhythmic squash-and-stretch idle groove */}
        <motion.g
          key={`stage-${stageIndex}`}
          style={{ originX: "110px", originY: "138px" }}
          initial={reducedMotion ? false : { scale: 0.78, opacity: 0.4 }}
          animate={
            reducedMotion
              ? { scale: 1, opacity: 1 }
              : stageIndex === 0
                ? {
                    scaleX: [1, 1.05, 0.97, 1],
                    scaleY: [1, 0.95, 1.04, 1],
                    rotate: [-2, 2, -2],
                    opacity: 1,
                  }
                : {
                    scaleX: [1, 1.045, 0.96, 1],
                    scaleY: [1, 0.945, 1.045, 1],
                    rotate: [-3.5, 3.5, -3.5],
                    opacity: 1,
                  }
          }
          transition={{
            opacity: { duration: 0.25 },
            scaleX: { duration: 1.9, repeat: Infinity, ease: "easeInOut" },
            scaleY: { duration: 1.9, repeat: Infinity, ease: "easeInOut" },
            rotate: { duration: 2.8, repeat: Infinity, ease: "easeInOut" },
          }}
        >
          {/* Stage 0: Cozy Smiling Seed */}
          {stageIndex === 0 && (
            <g>
              <ellipse cx="110" cy="127" rx="16" ry="13" fill="#d97706" />
              <ellipse cx="106" cy="121" rx="6" ry="3.5" fill="#fbbf24" opacity="0.45" />
              <PlantFace
                cx={110}
                cy={127}
                scale={0.78}
                sleepy={!excited}
                excited={excited}
                reducedMotion={reducedMotion}
              />
            </g>
          )}

          {/* Stage 1: First Sprout Buddy */}
          {stageIndex === 1 && (
            <g>
              <path
                d="M110 138 Q109 120 110 105"
                stroke="#10b981"
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
              />
              {/* Side leaves */}
              <path
                d="M104 114 C86 112 82 95 99 97 C104 98 106 106 104 114 Z"
                fill="url(#leafLight)"
              />
              <path
                d="M116 114 C134 112 138 95 121 97 C116 98 114 106 116 114 Z"
                fill="url(#leafDark)"
              />
              {/* Cute round sprout head */}
              <circle cx="110" cy="100" r="15" fill="#34d399" />
              <circle cx="105" cy="94" r="5" fill="#a7f3d0" opacity="0.55" />
              <PlantFace
                cx={110}
                cy={101}
                scale={0.78}
                excited={excited}
                reducedMotion={reducedMotion}
              />
            </g>
          )}

          {/* Stage 2: Leafy Seedling Buddy */}
          {stageIndex === 2 && (
            <g>
              <path
                d="M110 138 Q107 112 110 86"
                stroke="#059669"
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
              />
              {/* Lower waving leaves */}
              <path d="M108 118 C86 117 80 100 99 101 C105 102 108 110 108 118 Z" fill="url(#leafDark)" />
              <path d="M112 115 C134 114 140 97 121 98 C115 99 112 107 112 115 Z" fill="url(#leafLight)" />
              {/* Top sprout tuft */}
              <path d="M110 66 C103 55 113 52 113 64 Z" fill="#6ee7b7" />
              <path d="M110 66 C118 55 124 61 114 67 Z" fill="#10b981" />
              {/* Cheerful head */}
              <circle cx="110" cy="82" r="19" fill="url(#leafLight)" />
              <circle cx="103" cy="74" r="6" fill="#a7f3d0" opacity="0.45" />
              <PlantFace
                cx={110}
                cy={83}
                scale={0.92}
                excited={excited}
                reducedMotion={reducedMotion}
              />
            </g>
          )}

          {/* Stage 3: Growing Sapling Buddy */}
          {stageIndex === 3 && (
            <g>
              <path
                d="M105 138 Q107 110 108 86 L112 86 Q113 110 115 138 Z"
                fill="url(#trunkGrad)"
              />
              <path d="M108 108 L93 95" stroke="#92400e" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M112 102 L127 90" stroke="#92400e" strokeWidth="3.5" strokeLinecap="round" />
              {/* Canopy puffs */}
              <circle cx="88" cy="88" r="16" fill="url(#leafDark)" />
              <circle cx="132" cy="86" r="16" fill="url(#leafDark)" />
              <circle cx="110" cy="68" r="24" fill="url(#leafLight)" />
              <circle cx="101" cy="58" r="7" fill="#a7f3d0" opacity="0.45" />
              <PlantFace
                cx={110}
                cy={71}
                scale={1}
                excited={excited}
                reducedMotion={reducedMotion}
              />
            </g>
          )}

          {/* Stage 4: Lush Smiling Tree */}
          {stageIndex === 4 && (
            <g>
              <path
                d="M102 138 Q106 108 107 78 L113 78 Q114 108 118 138 Z"
                fill="url(#trunkGrad)"
              />
              <path d="M107 102 L86 86" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
              <path d="M113 98 L134 83" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
              {/* Layered lush canopy */}
              <circle cx="80" cy="84" r="21" fill="url(#leafDark)" />
              <circle cx="140" cy="82" r="21" fill="url(#leafDark)" />
              <circle cx="94" cy="60" r="22" fill="url(#leafLight)" />
              <circle cx="126" cy="60" r="22" fill="url(#leafDark)" />
              <circle cx="110" cy="52" r="25" fill="url(#leafLight)" />
              <circle cx="110" cy="70" r="24" fill="#34d399" />
              <circle cx="101" cy="44" r="7" fill="#a7f3d0" opacity="0.5" />
              <PlantFace
                cx={110}
                cy={68}
                scale={1.08}
                excited={excited}
                reducedMotion={reducedMotion}
              />
            </g>
          )}

          {/* Stage 5: Blooming Forest Spirit */}
          {stageIndex === 5 && (
            <g>
              <path
                d="M100 138 Q105 104 106 72 L114 72 Q115 104 120 138 Z"
                fill="url(#trunkGrad)"
              />
              <path d="M107 100 L82 82" stroke="#78350f" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M113 96 L138 80" stroke="#78350f" strokeWidth="4.5" strokeLinecap="round" />
              {/* Full blooming canopy */}
              <circle cx="76" cy="82" r="23" fill="url(#leafDark)" />
              <circle cx="144" cy="80" r="23" fill="url(#leafDark)" />
              <circle cx="90" cy="56" r="24" fill="url(#leafLight)" />
              <circle cx="130" cy="56" r="24" fill="url(#leafDark)" />
              <circle cx="110" cy="44" r="26" fill="url(#leafLight)" />
              <circle cx="110" cy="68" r="26" fill="#34d399" />
              {/* Blossom crown & accents */}
              <circle cx="92" cy="40" r="5" fill="#fde68a" />
              <circle cx="128" cy="42" r="4.5" fill="#fbcfe8" />
              <circle cx="110" cy="28" r="5.5" fill="#fbcfe8" />
              <circle cx="76" cy="76" r="4.5" fill="#fde68a" />
              <circle cx="144" cy="74" r="5" fill="#fde68a" />
              <PlantFace
                cx={110}
                cy={66}
                scale={1.12}
                excited={excited}
                reducedMotion={reducedMotion}
              />
              {/* Floating fireflies */}
              {!reducedMotion && (
                <>
                  <motion.circle
                    cx="60"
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
      </motion.g>
    </svg>
  );
}

export default function MonthlyPlantCard({ plant }: { plant: MonthlyPlantData }) {
  const [previewStage, setPreviewStage] = useState<number | null>(null);
  const [pulseKey, setPulseKey] = useState(0);
  const [excited, setExcited] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reducedMotion = useReducedMotion() ?? false;

  const shownIndex = previewStage ?? plant.stage.index;
  const shownStage = PLANT_STAGES[shownIndex] ?? plant.stage;
  const isPreviewing = previewStage !== null && previewStage !== plant.stage.index;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function handleNurture() {
    setPulseKey((k) => k + 1);
    setExcited(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setExcited(false), 1100);
  }

  return (
    <section
      aria-label={`${plant.monthLabel} growing plant`}
      className="overflow-hidden rounded-3xl bg-white shadow-[var(--card-shadow)] ring-1 ring-slate-200/80"
    >
      {/* Terrarium header + animated Forest scene */}
      <div className="relative bg-gradient-to-b from-emerald-50/90 via-teal-50/40 to-amber-50/30 px-5 pb-4 pt-5 dark:from-emerald-950/50 dark:via-slate-900 dark:to-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sprout className="h-4 w-4 text-accent-600 dark:text-emerald-400" aria-hidden="true" />
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-700 dark:text-emerald-300">
              {plant.monthLabel} Plant
            </p>
          </div>
          {plant.currentStreak > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
              <Flame className="h-3 w-3" aria-hidden="true" />
              {plant.currentStreak}-day streak
            </span>
          ) : (
            <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200/70 dark:bg-slate-800 dark:text-slate-300">
              Tap plant to say hi
            </span>
          )}
        </div>

        {/* Clickable animated plant */}
        <button
          type="button"
          onClick={handleNurture}
          aria-label="Tap to make your plant jump and smile"
          className="mx-auto mt-1 flex w-full cursor-pointer flex-col items-center justify-center rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
        >
          <PlantIllustration
            stageIndex={shownIndex}
            pulseKey={pulseKey}
            excited={excited}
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
      <div className="px-5 py-4">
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
