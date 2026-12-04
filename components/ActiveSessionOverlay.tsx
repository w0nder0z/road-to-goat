"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Exercise, Workout } from "@/types/training";

interface ActiveSessionOverlayProps {
  workout: Workout | null;
  exercises: Exercise[];
  onClose: () => void;
  onPublishToTimeline: (wo: Workout, durationStr: string) => Promise<void>;
}

export default function ActiveSessionOverlay({
  workout,
  exercises,
  onClose,
  onPublishToTimeline,
}: ActiveSessionOverlayProps) {
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restSeconds, setRestSeconds] = useState<number | null>(null);
  const sessionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const restTimerRef = useRef<NodeJS.Timeout | null>(null);

  const playBeep = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const audioCtx = new AudioCtx();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    } catch {
      // Audio fallback
    }
  };

  useEffect(() => {
    if (workout) {
      sessionTimerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
      setElapsedSeconds(0);
      setCompletedIds([]);
      setRestSeconds(null);
    }
    return () => {
      if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
    };
  }, [workout]);

  useEffect(() => {
    if (restSeconds !== null && restSeconds > 0) {
      restTimerRef.current = setInterval(() => {
        setRestSeconds((prev) => {
          if (prev === null || prev <= 1) {
            playBeep();
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (restSeconds === 0) {
      playBeep();
      setRestSeconds(null);
    }
    return () => {
      if (restTimerRef.current) clearInterval(restTimerRef.current);
    };
  }, [restSeconds]);

  const formatDigits = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  if (!workout) return null;

  return (
    <div className="fixed inset-0 bg-neutral-950 z-50 p-4 flex flex-col justify-between overflow-y-auto text-left">
      <div className="max-w-md w-full mx-auto space-y-4">
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
          <div>
            <span className="text-[9px] uppercase font-bold tracking-widest bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-2 py-0.5 rounded-full">
              Tryb Sali (W Toku)
            </span>
            <h2 className="text-lg font-black text-white mt-0.5">{workout.title}</h2>
          </div>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-white text-xs px-2"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 bg-neutral-900/80 border border-neutral-800 p-3 rounded-2xl">
          <div>
            <span className="text-[10px] font-bold text-neutral-500 uppercase block">
              Czas sesji:
            </span>
            <span className="text-2xl font-black font-mono text-emerald-400">
              {formatDigits(elapsedSeconds)}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-bold text-neutral-500 uppercase block">
              Przerwa:
            </span>
            {restSeconds !== null ? (
              <span className="text-2xl font-black font-mono text-amber-400 animate-pulse">
                {formatDigits(restSeconds)}
              </span>
            ) : (
              <div className="flex gap-1 pt-1">
                {[30, 60, 90].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      if (restTimerRef.current) clearInterval(restTimerRef.current);
                      setRestSeconds(s);
                    }}
                    className="bg-neutral-950 border border-neutral-800 text-[10px] px-1.5 py-0.5 rounded font-mono"
                  >
                    +{s}s
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2">
          {workout.exercise_ids.map((exId, idx) => {
            const ex = exercises.find((e) => e.id === exId);
            if (!ex) return null;
            const rowKey = `${ex.id}-${idx}`;
            const isChecked = completedIds.includes(rowKey);

            return (
              <div
                key={rowKey}
                onClick={() =>
                  setCompletedIds((prev) =>
                    prev.includes(rowKey)
                      ? prev.filter((x) => x !== rowKey)
                      : [...prev, rowKey]
                  )
                }
                className={`p-3 rounded-xl border flex items-center justify-between text-xs cursor-pointer ${
                  isChecked
                    ? "bg-emerald-950/20 border-emerald-500/40 text-neutral-400"
                    : "bg-neutral-900/60 border-neutral-800"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-5 h-5 rounded border flex items-center justify-center text-[10px] font-bold ${
                      isChecked
                        ? "bg-emerald-500 border-emerald-500 text-black"
                        : "border-neutral-700 bg-neutral-950"
                    }`}
                  >
                    {isChecked && "✓"}
                  </div>
                  <span className={isChecked ? "line-through" : "text-white font-bold"}>
                    {idx + 1}. {ex.title}
                  </span>
                </div>

                <Link
                  href={`/exercise/${ex.id}`}
                  target="_blank"
                  onClick={(e) => e.stopPropagation()}
                  className="text-[11px] text-emerald-400 shrink-0"
                >
                  Metodyka ↗
                </Link>
              </div>
            );
          })}
        </div>

        <button
          onClick={() => onPublishToTimeline(workout, formatDigits(elapsedSeconds))}
          className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs py-2.5 rounded-xl shadow-lg mt-4"
        >
          Zakończ & Wrzuć na Timeline 🏆
        </button>
      </div>
    </div>
  );
}