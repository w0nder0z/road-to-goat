"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { Exercise, Workout } from "@/types/training";
import MiniMusicPlayer from "@/components/MiniMusicPlayer";

interface ActiveSessionOverlayProps {
  workout: Workout | null;
  exercises: Exercise[];
  onClose: () => void;
  onPublishToTimeline: (wo: Workout, durationStr: string) => Promise<void>;
  onSaveAsNewTemplate?: (title: string, exerciseIds: string[]) => Promise<void>;
}

interface SessionSetRow {
  id: string;
  target: string;
  completed: boolean;
}

interface SessionExerciseBlock {
  instanceId: string;
  exercise: Exercise;
  sets: SessionSetRow[];
}

export default function ActiveSessionOverlay({
  workout,
  exercises,
  onClose,
  onPublishToTimeline,
  onSaveAsNewTemplate,
}: ActiveSessionOverlayProps) {
  const [blocks, setBlocks] = useState<SessionExerciseBlock[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restSeconds, setRestSeconds] = useState<number | null>(null);
  const [autoRestDuration, setAutoRestDuration] = useState<number>(60);

  // Dodawanie ćwiczeń w trakcie treningu
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [pickerIds, setPickerIds] = useState<string[]>([]);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerCategory, setPickerCategory] = useState("Wszystkie");

  const sessionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const restTimerRef = useRef<NodeJS.Timeout | null>(null);

  const playlists = useMemo(
    () => exercises.filter((e) => e.category === "Muzyka"),
    [exercises]
  );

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
      // Fallback
    }
  };

  // Inicjalizacja bloków z szablonu (lub pustego treningu)
  useEffect(() => {
    if (workout) {
      const initialBlocks: SessionExerciseBlock[] = (workout.exercise_ids || [])
        .map((exId, idx) => {
          const ex = exercises.find((e) => e.id === exId);
          if (!ex) return null;
          return {
            instanceId: `${ex.id}-${idx}-${Date.now()}`,
            exercise: ex,
            sets: [
              { id: "s1", target: "", completed: false },
              { id: "s2", target: "", completed: false },
              { id: "s3", target: "", completed: false },
            ],
          };
        })
        .filter((b): b is SessionExerciseBlock => Boolean(b));

      setBlocks(initialBlocks);
      sessionTimerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
      setElapsedSeconds(0);
      setBlocks([]);
      setRestSeconds(null);
    }

    return () => {
      if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
    };
  }, [workout, exercises]);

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

  const handleToggleSetComplete = (blockIdx: number, setIdx: number) => {
    setBlocks((prev) =>
      prev.map((block, bIdx) => {
        if (bIdx !== blockIdx) return block;
        return {
          ...block,
          sets: block.sets.map((s, sIdx) => {
            if (sIdx !== setIdx) return s;
            const nextCompleted = !s.completed;
            if (nextCompleted && autoRestDuration > 0) {
              if (restTimerRef.current) clearInterval(restTimerRef.current);
              setRestSeconds(autoRestDuration);
            }
            return { ...s, completed: nextCompleted };
          }),
        };
      })
    );
  };

  const handleSetTargetChange = (
    blockIdx: number,
    setIdx: number,
    val: string
  ) => {
    setBlocks((prev) =>
      prev.map((block, bIdx) =>
        bIdx === blockIdx
          ? {
              ...block,
              sets: block.sets.map((s, sIdx) =>
                sIdx === setIdx ? { ...s, target: val } : s
              ),
            }
          : block
      )
    );
  };

  const handleAddSetRow = (blockIdx: number) => {
    setBlocks((prev) =>
      prev.map((block, bIdx) =>
        bIdx === blockIdx
          ? {
              ...block,
              sets: [
                ...block.sets,
                {
                  id: `s-${Date.now()}-${block.sets.length}`,
                  target: block.sets[block.sets.length - 1]?.target || "",
                  completed: false,
                },
              ],
            }
          : block
      )
    );
  };

  const handleAddExercisesMidWorkout = () => {
    const newBlocks: SessionExerciseBlock[] = pickerIds
      .map((id, idx) => {
        const ex = exercises.find((e) => e.id === id);
        if (!ex) return null;
        return {
          instanceId: `${ex.id}-live-${Date.now()}-${idx}`,
          exercise: ex,
          sets: [
            { id: "s1", target: "", completed: false },
            { id: "s2", target: "", completed: false },
            { id: "s3", target: "", completed: false },
          ],
        };
      })
      .filter((b): b is SessionExerciseBlock => Boolean(b));

    setBlocks((prev) => [...prev, ...newBlocks]);
    setPickerIds([]);
    setPickerSearch("");
    setIsAddModalOpen(false);
  };

  const filteredCatalog = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return exercises
      .filter((ex) => {
        if (ex.category === "Muzyka") return false;
        if (pickerCategory !== "Wszystkie" && ex.category !== pickerCategory) {
          return false;
        }
        if (!q) return true;
        return (
          ex.title.toLowerCase().includes(q) ||
          ex.subcategory?.toLowerCase().includes(q)
        );
      })
      .slice(0, 50);
  }, [exercises, pickerSearch, pickerCategory]);

  if (!workout) return null;

  const isAdHocWorkout = workout.id === "ad-hoc-session";

  return (
    <div className="fixed inset-0 bg-neutral-950 z-50 p-4 pb-24 flex flex-col justify-between overflow-y-auto text-left">
      <div className="max-w-md w-full mx-auto space-y-4">
        {/* NAGŁÓWEK SESJI */}
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
          <div>
            <span className="text-[9px] uppercase font-bold tracking-widest bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-2 py-0.5 rounded-full">
              Tryb Sali (Strong Flow)
            </span>
            <h2 className="text-lg font-black text-white mt-0.5">{workout.title}</h2>
          </div>
          <button
            onClick={() => {
              if (confirm("Przerwać trening bez publikowania?")) onClose();
            }}
            className="text-neutral-400 hover:text-white text-xs bg-neutral-900 border border-neutral-800 px-2.5 py-1 rounded-xl"
          >
            ✕ Wyjdź
          </button>
        </div>

        {/* ZEGAR SESJI I TIMER PRZERW */}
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
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-neutral-500 uppercase block">
                Przerwa:
              </span>
              {restSeconds !== null && (
                <button
                  type="button"
                  onClick={() => setRestSeconds(null)}
                  className="text-[10px] text-neutral-400 hover:text-white"
                >
                  Pomiń
                </button>
              )}
            </div>
            {restSeconds !== null ? (
              <span className="text-2xl font-black font-mono text-amber-400 animate-pulse">
                {formatDigits(restSeconds)}
              </span>
            ) : (
              <div className="flex gap-1 pt-1">
                {[30, 60, 90].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setAutoRestDuration(s);
                      if (restTimerRef.current) clearInterval(restTimerRef.current);
                      setRestSeconds(s);
                    }}
                    className={`border text-[10px] px-1.5 py-0.5 rounded font-mono ${
                      autoRestDuration === s
                        ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                        : "bg-neutral-950 border-neutral-800 text-neutral-400"
                    }`}
                  >
                    {s}s
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ZMINIMALIZOWANY ODTWARZACZ MUZYKI */}
        <MiniMusicPlayer playlists={playlists} />

        {/* LISTA ĆWICZEŃ Z TABELĄ SERII W STYLU STRONG */}
        <div className="space-y-3">
          {blocks.length === 0 ? (
            <div className="border border-dashed border-neutral-800 rounded-2xl p-6 text-center text-neutral-500 text-xs">
              Pusty trening — kliknij „+ Dodaj ćwiczenie”, aby zacząć!
            </div>
          ) : (
            blocks.map((block, bIdx) => (
              <div
                key={block.instanceId}
                className="bg-neutral-900/70 border border-neutral-800 rounded-2xl p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-sm font-black text-emerald-300 block truncate">
                      {bIdx + 1}. {block.exercise.title}
                    </span>
                    <span className="text-[10px] text-neutral-500 block">
                      {block.exercise.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Link
                      href={`/exercise/${block.exercise.id}`}
                      target="_blank"
                      className="text-[11px] text-emerald-400 bg-neutral-950 border border-neutral-800 px-2 py-1 rounded-lg"
                    >
                      Metodyka ↗
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        setBlocks((prev) => prev.filter((_, idx) => idx !== bIdx))
                      }
                      className="text-[11px] text-neutral-500 hover:text-red-400 px-1.5 py-1"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* WIERSZE SERII / PRÓB */}
                <div className="space-y-1.5">
                  <div className="grid grid-cols-12 text-[10px] font-bold text-neutral-500 uppercase px-1">
                    <span className="col-span-2">Seria</span>
                    <span className="col-span-8">Powt. / Ciężar / Uwagi</span>
                    <span className="col-span-2 text-right">✓</span>
                  </div>

                  {block.sets.map((setRow, sIdx) => (
                    <div
                      key={setRow.id}
                      className={`grid grid-cols-12 items-center gap-1.5 p-1.5 rounded-xl border transition-colors ${
                        setRow.completed
                          ? "bg-emerald-950/30 border-emerald-500/40"
                          : "bg-neutral-950/80 border-neutral-800/80"
                      }`}
                    >
                      <span className="col-span-2 text-xs font-mono font-bold text-neutral-300 pl-1">
                        {sIdx + 1}
                      </span>

                      <input
                        type="text"
                        placeholder="np. 5 prób / 60kg x 8"
                        value={setRow.target}
                        onChange={(e) =>
                          handleSetTargetChange(bIdx, sIdx, e.target.value)
                        }
                        className="col-span-8 bg-neutral-900 border border-neutral-800 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />

                      <div className="col-span-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleToggleSetComplete(bIdx, sIdx)}
                          className={`w-7 h-7 rounded-lg border flex items-center justify-center text-xs font-black transition-all ${
                            setRow.completed
                              ? "bg-emerald-500 border-emerald-400 text-black"
                              : "bg-neutral-900 border-neutral-700 text-neutral-500 hover:border-neutral-500"
                          }`}
                        >
                          ✓
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleAddSetRow(bIdx)}
                  className="w-full py-1.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-[11px] font-bold text-neutral-300"
                >
                  + Dodaj serię
                </button>
              </div>
            ))
          )}
        </div>

        {/* DODAJ ĆWICZENIE W TRAKCIE TRENINGU */}
        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          className="w-full bg-neutral-900 hover:bg-neutral-800 border border-emerald-500/40 text-emerald-300 font-extrabold text-xs py-3 rounded-2xl transition-all"
        >
          + Dodaj ćwiczenie w trakcie treningu
        </button>

        {/* ZAKOŃCZENIE SESJI */}
        <div className="space-y-2 pt-2">
          {isAdHocWorkout && blocks.length > 0 && onSaveAsNewTemplate && (
            <button
              type="button"
              onClick={async () => {
                const name = prompt("Podaj nazwę nowego szablonu treningowego:");
                if (!name || !name.trim()) return;
                await onSaveAsNewTemplate(
                  name.trim(),
                  blocks.map((b) => b.exercise.id)
                );
                alert("Zapisano jako nowy szablon w zakładce Treningi!");
              }}
              className="w-full bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 font-bold text-xs py-2.5 rounded-xl"
            >
              💾 Zapisz ten układ jako szablon
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const updatedWorkout: Workout = {
                ...workout,
                exercise_ids: blocks.map((b) => b.exercise.id),
              };
              onPublishToTimeline(updatedWorkout, formatDigits(elapsedSeconds));
            }}
            className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs py-3 rounded-xl shadow-lg"
          >
            Zakończ & Wrzuć na Timeline 🏆
          </button>
        </div>
      </div>

      {/* NAKŁADKA DODAWANIA ĆWICZEŃ W TRAKCIE SESJI */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-3">
          <div className="bg-neutral-900 border border-neutral-700 rounded-3xl p-4 w-full max-w-md max-h-[85vh] flex flex-col space-y-3 text-left">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
              <h3 className="text-sm font-black text-white">
                Dodaj do bieżącego treningu ({pickerIds.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsAddModalOpen(false);
                  setPickerIds([]);
                }}
                className="text-neutral-400 hover:text-white text-xs px-2"
              >
                ✕
              </button>
            </div>

            <input
              type="text"
              autoFocus
              placeholder="🔍 Szukaj ćwiczenia..."
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            />

            <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
              {["Wszystkie", "Tricking", "Plyometria", "Siła", "Rozciąganie"].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPickerCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 ${
                      pickerCategory === cat
                        ? "bg-emerald-500 text-black"
                        : "bg-neutral-950 text-neutral-400 border border-neutral-800"
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>

            <div className="flex-1 overflow-y-auto space-y-1 pr-1">
              {filteredCatalog.map((ex) => {
                const isSelected = pickerIds.includes(ex.id);
                return (
                  <div
                    key={ex.id}
                    onClick={() =>
                      setPickerIds((prev) =>
                        prev.includes(ex.id)
                          ? prev.filter((x) => x !== ex.id)
                          : [...prev, ex.id]
                      )
                    }
                    className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? "bg-emerald-950/40 border-emerald-500 text-white"
                        : "bg-neutral-950/70 border-neutral-800 text-neutral-300"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold block truncate">
                        {ex.title}
                      </span>
                      <span className="text-[10px] text-neutral-500 block">
                        {ex.category}
                      </span>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-md border flex items-center justify-center text-[11px] font-black shrink-0 ${
                        isSelected
                          ? "bg-emerald-500 border-emerald-400 text-black"
                          : "border-neutral-700 bg-neutral-900"
                      }`}
                    >
                      {isSelected && "✓"}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              disabled={pickerIds.length === 0}
              onClick={handleAddExercisesMidWorkout}
              className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-extrabold text-xs py-2.5 rounded-xl"
            >
              Dodaj do sesji ({pickerIds.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}