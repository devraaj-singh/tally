"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Fish, Flame, Sparkles, Utensils } from "lucide-react";
import { BOWL_STAGES, type MonthlyFishBowlData } from "@/lib/fishbowl";

function FishBowlScene({
  stageIndex,
  feedKey,
  excited,
  reducedMotion,
}: {
  stageIndex: number;
  feedKey: number;
  excited: boolean;
  reducedMotion: boolean;
}) {
  const fishScale = stageIndex >= 5 ? 1.24 : stageIndex >= 2 ? 1.08 : 0.92;
  const tangScale = stageIndex >= 5 ? 1.15 : 0.95;
  const eelScale = stageIndex >= 5 ? 1.12 : 1;
  const tortoiseScale = stageIndex >= 5 ? 1.15 : 1;

  return (
    <svg
      viewBox="0 0 260 200"
      className="h-48 w-full max-w-[270px] overflow-visible select-none"
      role="img"
      aria-label={`Animated fish bowl at stage ${stageIndex + 1}: ${BOWL_STAGES[stageIndex]?.name ?? "Fish Bowl"}`}
    >
      <defs>
        <linearGradient id="bowlWater" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
          <stop offset="55%" stopColor="#0ea5e9" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#0369a1" stopOpacity="0.82" />
        </linearGradient>
        <linearGradient id="bowlGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
          <stop offset="45%" stopColor="#e0f2fe" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="goldfishGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="55%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
        <linearGradient id="eelBody" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1e3a5f" />
          <stop offset="50%" stopColor="#0f766e" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
        <linearGradient id="shellGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4ade80" />
          <stop offset="60%" stopColor="#15803d" />
          <stop offset="100%" stopColor="#14532d" />
        </linearGradient>
        <clipPath id="bowlWaterClip">
          <ellipse cx="130" cy="112" rx="86" ry="70" />
        </clipPath>
      </defs>

      {/* Soft table shadow under bowl */}
      <ellipse cx="130" cy="186" rx="64" ry="8" fill="#0f172a" opacity="0.12" />

      {/* Back glass rim */}
      <ellipse
        cx="130"
        cy="34"
        rx="48"
        ry="10"
        fill="#e0f2fe"
        fillOpacity="0.45"
        stroke="#bae6fd"
        strokeWidth="2.5"
      />

      {/* Bowl interior clipped to rounded globe */}
      <g clipPath="url(#bowlWaterClip)">
        {/* Water fill */}
        <rect x="38" y="54" width="184" height="134" fill="url(#bowlWater)" />

        {/* Animated water surface wave */}
        <motion.path
          d="M36 58 Q82 51 130 58 T224 58 L224 72 L36 72 Z"
          fill="#7dd3fc"
          opacity="0.55"
          animate={reducedMotion ? undefined : { x: [-8, 8, -8] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Sandy floor + colorful pebbles */}
        <ellipse cx="130" cy="176" rx="88" ry="18" fill="#fde68a" />
        <ellipse cx="130" cy="178" rx="84" ry="15" fill="#f59e0b" opacity="0.35" />
        <ellipse cx="86" cy="172" rx="8" ry="4" fill="#94a3b8" />
        <ellipse cx="104" cy="175" rx="6" ry="3.5" fill="#cbd5e1" />
        <ellipse cx="156" cy="174" rx="9" ry="4.5" fill="#64748b" />
        <ellipse cx="174" cy="170" rx="6" ry="3" fill="#fb7185" opacity="0.8" />

        {/* Swaying underwater seaweed */}
        <motion.path
          d="M72 174 Q64 150 73 130 Q79 114 70 100"
          stroke="#10b981"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
          opacity="0.85"
          animate={reducedMotion ? undefined : { skewX: [-4, 4, -4] }}
          transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.path
          d="M186 174 Q194 152 184 134 Q178 120 188 106"
          stroke="#059669"
          strokeWidth="5.5"
          strokeLinecap="round"
          fill="none"
          opacity="0.8"
          animate={reducedMotion ? undefined : { skewX: [4, -4, 4] }}
          transition={{ duration: 4.1, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Stage 5: Extra vibrant coral */}
        {stageIndex >= 5 && (
          <g opacity="0.9">
            <path
              d="M92 172 Q88 158 82 152 M92 172 Q94 158 98 150 M92 164 Q85 160 80 162"
              stroke="#fb7185"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M168 171 Q172 157 177 151 M168 171 Q165 159 160 153"
              stroke="#f472b6"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        )}

        {/* Ambient rising bubbles */}
        {!reducedMotion && (
          <>
            <motion.circle
              cx="84"
              cy="158"
              r="3"
              fill="#ffffff"
              opacity="0.65"
              animate={{ y: [0, -92], opacity: [0, 0.75, 0] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: "easeOut" }}
            />
            <motion.circle
              cx="166"
              cy="160"
              r="2.5"
              fill={stageIndex >= 5 ? "#fde047" : "#ffffff"}
              opacity="0.7"
              animate={{ y: [0, -98], opacity: [0, 0.85, 0] }}
              transition={{ duration: 4.2, repeat: Infinity, delay: 1.2, ease: "easeOut" }}
            />
            <motion.circle
              cx="130"
              cy="162"
              r="2"
              fill="#ffffff"
              opacity="0.6"
              animate={{ y: [0, -88], opacity: [0, 0.7, 0] }}
              transition={{ duration: 3.1, repeat: Infinity, delay: 2.1, ease: "easeOut" }}
            />
          </>
        )}

        {/* Tap-to-feed falling food flakes */}
        <AnimatePresence>
          {feedKey > 0 && !reducedMotion && (
            <motion.g
              key={feedKey}
              initial={{ opacity: 1, y: 0 }}
              animate={{ opacity: 0, y: 65 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.1, ease: "easeIn" }}
            >
              <circle cx="112" cy="60" r="2.6" fill="#fde047" />
              <circle cx="128" cy="57" r="3" fill="#fb923c" />
              <circle cx="144" cy="62" r="2.4" fill="#fde047" />
              <circle cx="120" cy="66" r="2" fill="#facc15" />
            </motion.g>
          )}
        </AnimatePresence>

        {/* STAGE 1+: Cheerful Goldfish */}
        {stageIndex >= 1 && (
          <motion.g
            animate={
              reducedMotion
                ? { x: 120, y: 92 }
                : {
                    x: [88, 166, 88],
                    y: excited ? [88, 72, 86, 76, 88] : [92, 84, 96, 88, 92],
                  }
            }
            transition={{
              x: { duration: excited ? 3.2 : 7.2, repeat: Infinity, ease: "easeInOut" },
              y: { duration: excited ? 1.1 : 3.4, repeat: Infinity, ease: "easeInOut" },
            }}
          >
            <g transform={`scale(${fishScale})`}>
              {/* Tail fin */}
              <motion.path
                d="M-14 0 L-24 -8 L-21 0 L-24 8 Z"
                fill="#fb923c"
                animate={reducedMotion ? undefined : { rotate: [-10, 10, -10] }}
                transition={{ duration: 0.55, repeat: Infinity, ease: "easeInOut" }}
              />
              {/* Dorsal fin */}
              <path d="M-4 -9 Q2 -16 7 -8 Z" fill="#f97316" />
              {/* Body */}
              <ellipse cx="0" cy="0" rx="15" ry="10" fill="url(#goldfishGrad)" />
              {/* Cute cheek + eye + smile */}
              <circle cx="7" cy="-2" r="2.8" fill="#ffffff" />
              <circle cx="7.8" cy="-2" r="1.5" fill="#0f172a" />
              <path
                d="M6 3 Q10 6 12.5 2.5"
                stroke="#7c2d12"
                strokeWidth="1.4"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          </motion.g>
        )}

        {/* STAGE 2+: Playful Blue Tang */}
        {stageIndex >= 2 && (
          <motion.g
            animate={
              reducedMotion
                ? { x: 150, y: 122 }
                : {
                    x: [168, 92, 168],
                    y: excited ? [120, 106, 122] : [124, 116, 128, 120, 124],
                  }
            }
            transition={{
              x: { duration: excited ? 3.5 : 8.4, repeat: Infinity, ease: "easeInOut" },
              y: { duration: excited ? 1.2 : 3.8, repeat: Infinity, ease: "easeInOut" },
            }}
          >
            {/* Facing left */}
            <g transform={`scale(${-tangScale}, ${tangScale})`}>
              {/* Yellow tail */}
              <path d="M-12 0 L-20 -7 L-18 0 L-20 7 Z" fill="#fde047" />
              {/* Body */}
              <ellipse cx="0" cy="0" rx="13" ry="8.5" fill="#2563eb" />
              {/* Royal stripe */}
              <path d="M-7 -6 Q1 -1 7 -6" stroke="#0f172a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
              {/* Yellow pectoral fin */}
              <path d="M-1 2 L-7 6 L-3 7 Z" fill="#facc15" />
              {/* Eye & smile */}
              <circle cx="6.5" cy="-1.5" r="2.3" fill="#ffffff" />
              <circle cx="7.2" cy="-1.5" r="1.2" fill="#0f172a" />
              <path d="M6 2.5 Q9 4.5 11 2" stroke="#eff6ff" strokeWidth="1.2" strokeLinecap="round" fill="none" />
            </g>
          </motion.g>
        )}

        {/* STAGE 3+: Glowing Electric Eel */}
        {stageIndex >= 3 && (
          <motion.g
            animate={
              reducedMotion
                ? { x: 126, y: 112 }
                : {
                    x: [86, 152, 86],
                    y: excited ? [108, 96, 112, 100, 108] : [112, 106, 116, 110, 112],
                  }
            }
            transition={{
              x: { duration: excited ? 2.8 : 6.5, repeat: Infinity, ease: "easeInOut" },
              y: { duration: excited ? 0.9 : 2.6, repeat: Infinity, ease: "easeInOut" },
            }}
          >
            <g transform={`scale(${eelScale})`}>
              {/* Sinuous undulating eel body */}
              <motion.path
                d="M-34 3 Q-24 -7 -14 2 T8 1 T26 -1"
                stroke="url(#eelBody)"
                strokeWidth="9.5"
                strokeLinecap="round"
                fill="none"
                animate={
                  reducedMotion
                    ? undefined
                    : {
                        d: [
                          "M-34 3 Q-24 -7 -14 2 T8 1 T26 -1",
                          "M-34 -2 Q-24 8 -14 -2 T8 3 T26 -1",
                          "M-34 3 Q-24 -7 -14 2 T8 1 T26 -1",
                        ],
                      }
                }
                transition={{ duration: excited ? 0.55 : 1.35, repeat: Infinity, ease: "easeInOut" }}
              />
              {/* Electric yellow belly stripe */}
              <motion.path
                d="M-28 4 Q-18 -3 -8 4 T14 3"
                stroke="#fde047"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
                opacity="0.95"
                animate={
                  reducedMotion
                    ? undefined
                    : { opacity: excited ? [1, 0.4, 1] : [0.6, 1, 0.6] }
                }
                transition={{ duration: excited ? 0.25 : 1.1, repeat: Infinity }}
              />
              {/* Eel head, bright eye, and grin */}
              <ellipse cx="25" cy="-1" rx="8.5" ry="6" fill="#0891b2" />
              <circle cx="28" cy="-2.5" r="2.2" fill="#fef08a" />
              <circle cx="28.6" cy="-2.5" r="1.1" fill="#0f172a" />
              <path
                d="M25 1.5 Q29 4 32 1.2"
                stroke="#ecfeff"
                strokeWidth="1.2"
                strokeLinecap="round"
                fill="none"
              />
              {/* Crackling electric sparks */}
              {!reducedMotion && (
                <motion.g
                  stroke="#fef08a"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                  animate={{
                    opacity: excited ? [0, 1, 0.2, 1, 0] : [0, 0, 1, 0, 0],
                    scale: excited ? [0.9, 1.2, 0.95] : [0.95, 1.05, 0.95],
                  }}
                  transition={{
                    duration: excited ? 0.55 : 2.4,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                >
                  <path d="M-8 -9 L-3 -14 L-5 -10 L1 -15" />
                  <path d="M12 -10 L16 -16 L14 -11 L20 -15" />
                  <path d="M-18 11 L-13 15 L-15 11 L-10 14" />
                </motion.g>
              )}
            </g>
          </motion.g>
        )}

        {/* STAGE 4+: Happy Swimming Tortoise */}
        {stageIndex >= 4 && (
          <motion.g
            animate={
              reducedMotion
                ? { x: 126, y: 150 }
                : {
                    x: [94, 158, 94],
                    y: excited ? [146, 134, 146] : [150, 144, 152, 146, 150],
                  }
            }
            transition={{
              x: { duration: excited ? 4.8 : 11.5, repeat: Infinity, ease: "easeInOut" },
              y: { duration: excited ? 1.1 : 4.2, repeat: Infinity, ease: "easeInOut" },
            }}
          >
            <g transform={`scale(${tortoiseScale})`}>
              {/* Back flipper */}
              <motion.ellipse
                cx="-12"
                cy="7"
                rx="6"
                ry="3.2"
                fill="#86efac"
                stroke="#15803d"
                strokeWidth="1"
                animate={reducedMotion ? undefined : { rotate: [-14, 12, -14] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
              />
              {/* Front flipper */}
              <motion.ellipse
                cx="8"
                cy="8"
                rx="7"
                ry="3.4"
                fill="#86efac"
                stroke="#15803d"
                strokeWidth="1"
                animate={reducedMotion ? undefined : { rotate: [16, -16, 16] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
              />
              {/* Cute head & neck */}
              <ellipse cx="19" cy="-1" rx="7.5" ry="6" fill="#86efac" stroke="#15803d" strokeWidth="1" />
              <circle cx="21.5" cy="-2.5" r="1.9" fill="#0f172a" />
              <circle cx="21" cy="-3.1" r="0.65" fill="#ffffff" />
              <path
                d="M19.5 1.2 Q22.5 3.6 25 1"
                stroke="#14532d"
                strokeWidth="1.2"
                strokeLinecap="round"
                fill="none"
              />
              {/* Patterned green tortoise shell */}
              <path
                d="M-16 4 C-16 -12 14 -12 14 4 Z"
                fill="url(#shellGrad)"
                stroke="#14532d"
                strokeWidth="1.4"
              />
              {/* Shell rim & scute pattern */}
              <path d="M-17 4 L15 4" stroke="#bbf7d0" strokeWidth="2.5" strokeLinecap="round" />
              <path
                d="M-8 -5 L0 -8 L8 -5 L5 2 L-5 2 Z"
                fill="none"
                stroke="#86efac"
                strokeWidth="1.1"
                opacity="0.75"
              />
            </g>
          </motion.g>
        )}
      </g>

      {/* Outer glass globe outline & specular reflections */}
      <ellipse
        cx="130"
        cy="112"
        rx="87"
        ry="71"
        fill="url(#bowlGlass)"
        stroke="#bae6fd"
        strokeWidth="3"
      />
      {/* Front curved glass lip */}
      <path
        d="M82 34 Q130 46 178 34"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.85"
      />
      {/* Curved glass highlight */}
      <path
        d="M66 80 Q58 106 68 134"
        fill="none"
        stroke="#ffffff"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}

export default function FishBowlCard({ bowl }: { bowl: MonthlyFishBowlData }) {
  const [previewStage, setPreviewStage] = useState<number | null>(null);
  const [feedKey, setFeedKey] = useState(0);
  const [excited, setExcited] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reducedMotion = useReducedMotion() ?? false;

  const shownIndex = previewStage ?? bowl.stage.index;
  const shownStage = BOWL_STAGES[shownIndex] ?? bowl.stage;
  const isPreviewing = previewStage !== null && previewStage !== bowl.stage.index;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function handleFeed() {
    setFeedKey((k) => k + 1);
    setExcited(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setExcited(false), 1400);
  }

  return (
    <section
      aria-label={`${bowl.monthLabel} fish bowl`}
      className="overflow-hidden rounded-3xl bg-white shadow-[var(--card-shadow)] ring-1 ring-slate-200/80"
    >
      {/* Aquarium header + animated Fish Bowl */}
      <div className="relative bg-gradient-to-b from-sky-50 via-cyan-50/50 to-white px-5 pb-4 pt-5 dark:from-sky-950/50 dark:via-slate-900 dark:to-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Fish className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300">
              {bowl.monthLabel} Fish Bowl
            </p>
          </div>
          {bowl.currentStreak > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
              <Flame className="h-3 w-3" aria-hidden="true" />
              {bowl.currentStreak}-day streak
            </span>
          ) : (
            <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200/70 dark:bg-slate-800 dark:text-slate-300">
              Tap bowl to feed
            </span>
          )}
        </div>

        {/* Clickable animated Fish Bowl */}
        <button
          type="button"
          onClick={handleFeed}
          aria-label="Tap to feed the fish, electric eel, and tortoise"
          className="mx-auto mt-1 flex w-full cursor-pointer flex-col items-center justify-center rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <FishBowlScene
            stageIndex={shownIndex}
            feedKey={feedKey}
            excited={excited}
            reducedMotion={reducedMotion}
          />
        </button>

        {/* Stage info + feed button */}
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
            onClick={handleFeed}
            aria-label="Feed the fish bowl"
            title="Feed"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-amber-500 shadow-xs ring-1 ring-slate-200/80 transition hover:bg-amber-50 active:scale-90 dark:bg-slate-800 dark:text-amber-400"
          >
            <Utensils className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Stage preview bars (tap any bar to preview Eel & Tortoise!) */}
        <div className="mt-3 flex items-center gap-1.5" role="group" aria-label="Fish bowl stages">
          {BOWL_STAGES.map((s) => {
            const reached = s.index <= bowl.stage.index;
            const selected = s.index === shownIndex;
            return (
              <button
                key={s.index}
                type="button"
                onClick={() =>
                  setPreviewStage(s.index === bowl.stage.index ? null : s.index)
                }
                aria-label={`Stage ${s.index + 1}: ${s.name}${reached ? " (unlocked)" : " (preview)"}`}
                aria-pressed={selected}
                className={`h-2 flex-1 rounded-full transition-all ${
                  selected
                    ? "bg-sky-600 ring-2 ring-sky-500/30"
                    : reached
                      ? "bg-sky-400/80 hover:bg-sky-500"
                      : "bg-slate-200/90 hover:bg-slate-300 dark:bg-slate-700"
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Next unlock progress + 7-day streak strip */}
      <div className="px-5 py-4">
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
          <span>
            {bowl.nextStage ? (
              <>
                <span className="font-semibold text-slate-800">
                  {bowl.activationsToNext}{" "}
                  {bowl.activationsToNext === 1 ? "more log" : "more logs"}
                </span>{" "}
                to unlock {bowl.nextStage.name}
              </>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-400">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Full reef unlocked this month!
              </span>
            )}
          </span>
          <span className="tabular-nums">
            {bowl.activeDays} active {bowl.activeDays === 1 ? "day" : "days"}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-1.5" aria-label="Last 7 days activity">
          {bowl.recentDays.map((day) => (
            <div key={day.date} className="flex flex-col items-center gap-1">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition ${
                  day.active
                    ? "bg-sky-600 text-white shadow-xs shadow-sky-600/25"
                    : day.isToday
                      ? "bg-sky-50 text-sky-700 ring-2 ring-sky-400/60 dark:bg-sky-950/60 dark:text-sky-300"
                      : "bg-slate-100 text-slate-400"
                }`}
                title={`${day.date}: ${day.active ? "Active" : "No logs"}`}
              >
                {day.active ? "🐟" : day.label}
              </span>
              <span
                className={`text-[10px] font-medium ${
                  day.isToday ? "font-bold text-sky-700 dark:text-sky-400" : "text-slate-400"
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
