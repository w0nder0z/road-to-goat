"use client";

import React, { useState, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { Exercise, UserProfile, Workout } from "@/types/training";

interface WorkoutBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  exercises: Exercise[];
  onWorkoutCreated: (newWorkout: Workout) => void;
}

type SectionKey = "warmup" | "strength" | "skill" | "cooldown";

const SECTIONS: { key: SectionKey; label: string; badge: string }[] = [
  { key: "warmup", label: "🔥 1. Rozgrzewka", badge: "Rozgrzewka" },
  { key: "strength", label: "⚡ 2. Siła / Plyometria", badge: "Siła/Plyo" },
  { key: "skill", label: "🎯 3. Tricking / Elementy", badge: "Tricking" },
  { key: "cooldown", label: "🧘 4. Rozciąganie / Mobility", badge: "Mobility" },
];

export default function WorkoutBuilderModal({
  isOpen,
  onClose,
  currentUser,
  exercises,
  onWorkoutCreated,
}: WorkoutBuilderModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState("Średniozaawansowany");

  const [activeSection, setActiveSection] = useState<SectionKey>("skill");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("Wszystkie");

  const [plan, setPlan] = useState<Record<SectionKey, Exercise[]>>({
    warmup: [],
    strength: [],
    skill: [],
    cooldown: [],
  });

  const [saving, setSaving] = useState(false);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercises
      .filter((ex) => {
        if (ex.category === "Muzyka") return false;
        if (categoryFilter !== "Wszystkie" && ex.category !== categoryFilter) {
          return false;
        }
        if (!q) return true;
        return (
          ex.title.toLowerCase().includes(q) ||
          ex.subcategory?.toLowerCase().includes(q) ||
          ex.equipment?.toLowerCase().includes(q)
        );
      })
      .slice(0, 40);
  }, [exercises, searchQuery, categoryFilter]);

  const addExerciseToSection = (ex: Exercise) => {
    setPlan((prev) => ({
      ...prev,
      [activeSection]: [...prev[activeSection], ex],
    }));
  };

  const removeExerciseFromSection = (section: SectionKey, index: number) => {
    setPlan((prev) => ({
      ...prev,
      [section]: prev[section].filter((_, idx) => idx !== index),
    }));
  };

  const moveExercise = (section: SectionKey, index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    setPlan((prev) => {
      const list = [...prev[section]];
      if (targetIdx < 0 || targetIdx >= list.length) return prev;
      const temp = list[index];
      list[index] = list[targetIdx];
      list[targetIdx] = temp;
      return { ...prev, [section]: list };
    });
  };

  const totalExercisesCount =
    plan.warmup.length +
    plan.strength.length +
    plan.skill.length +
    plan.cooldown.length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (totalExercisesCount === 0) {
      alert("Dodaj przynajmniej jedno ćwiczenie do planu treningowego.");
      return;
    }

    setSaving(true);
    const combinedIds = [
      ...plan.warmup.map((e) => e.id),
      ...plan.strength.map((e) => e.id),
      ...plan.skill.map((e) => e.id),
      ...plan.cooldown.map((e) => e.id),
    ];

    const payload = {
      title: title.trim(),
      description: description.trim(),
      level,
      exercise_ids: combinedIds,
      author_username: currentUser.username,
    };

    const { data, error } = await supabase
      .from("workouts")
      .insert([payload])
      .select();

    setSaving(false);

    if (error) {
      alert("Błąd zapisu treningu: " + error.message);
      return;
    }

    if (data && data[0]) {
      setTitle("");
      setDescription("");
      setPlan({ warmup: [], strength: [], skill: [], cooldown: [] });
      onWorkoutCreated(data[0] as Workout);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 z-50">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-4 md:p-6 w-full max-w-4xl shadow-2xl max-h-[93vh] overflow-y-auto space-y-4 text-left">
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
          <div>
            <h2 className="text-base md:text-lg font-black text-white">
              🏋️ Kreator Jednostki Treningowej
            </h2>
            <p className="text-[11px] text-neutral-400">
              Wybierz blok treningowy, wyszukaj ćwiczenia i ułóż kolejność.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-white text-xs bg-neutral-950 border border-neutral-800 px-2.5 py-1 rounded-xl"
          >
            ✕ Zamknij
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {/* GÓRNY PASEK: NAZWA, POZIOM, OPIS */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <div className="md:col-span-2">
              <label className="text-neutral-400 block mb-1 font-semibold">
                Nazwa treningu *
              </label>
              <input
                type="text"
                required
                placeholder="np. Sesja Tricking + Skoczność (Wtorek)..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="text-neutral-400 block mb-1 font-semibold">
                Poziom trudności
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="Fundament / Wdrożenie">Fundament / Wdrożenie</option>
                <option value="Średniozaawansowany">Średniozaawansowany</option>
                <option value="Zaawansowany / Wyczyn">Zaawansowany / Wyczyn</option>
              </select>
            </div>
          </div>

          <div>
            <input
              type="text"
              placeholder="Notatka / cel treningu (opcjonalnie, np. 4x3 próby na Cork, przerwa 90s)..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* DWUKOLUMNOWY UKŁAD: KATALOG PO LEWEJ | TWÓJ PLAN PO PRAWEJ */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* LEWA KOLUMNA: WYSZUKIWARKA I KATALOG ĆWICZEŃ */}
            <div className="bg-neutral-950/90 border border-neutral-800 rounded-2xl p-3 space-y-2.5">
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-emerald-400 block">
                  Krok 1: Wybierz docelowy blok treningu
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {SECTIONS.map((sec) => (
                    <button
                      key={sec.key}
                      type="button"
                      onClick={() => setActiveSection(sec.key)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-left transition-all border ${
                        activeSection === sec.key
                          ? "bg-emerald-500 text-black border-emerald-400"
                          : "bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-neutral-700"
                      }`}
                    >
                      {sec.label} ({plan[sec.key].length})
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-1 border-t border-neutral-800/80">
                <span className="text-[11px] font-bold text-neutral-300 block">
                  Krok 2: Kliknij „+ Dodaj” przy ćwiczeniu
                </span>

                <input
                  type="text"
                  placeholder="🔍 Szukaj po nazwie, partii lub sprzęcie..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />

                <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
                  {["Wszystkie", "Tricking", "Plyometria", "Siła", "Rozciąganie"].map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 ${
                          categoryFilter === cat
                            ? "bg-neutral-200 text-black"
                            : "bg-neutral-900 text-neutral-400 border border-neutral-800"
                        }`}
                      >
                        {cat}
                      </button>
                    )
                  )}
                </div>

                <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
                  {filteredCatalog.length === 0 ? (
                    <p className="text-neutral-500 text-[11px] py-6 text-center">
                      Brak ćwiczeń pasujących do filtra.
                    </p>
                  ) : (
                    filteredCatalog.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-xl bg-neutral-900/70 hover:bg-neutral-900 border border-neutral-800/80"
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-white block truncate">
                            {ex.title}
                          </span>
                          <span className="text-[10px] text-neutral-500 block truncate">
                            {ex.category}
                            {ex.subcategory ? ` • ${ex.subcategory}` : ""}
                            {ex.equipment ? ` • ${ex.equipment}` : ""}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => addExerciseToSection(ex)}
                          className="bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-black border border-emerald-500/40 font-extrabold text-[11px] px-2.5 py-1 rounded-lg transition-all shrink-0"
                        >
                          + Dodaj
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* PRAWA KOLUMNA: PODGLĄD UŁOŻONEGO TRENINGU */}
            <div className="bg-neutral-950/90 border border-neutral-800 rounded-2xl p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-white">
                  📋 Ułożony plan ({totalExercisesCount} ćwiczeń)
                </span>
                {totalExercisesCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPlan({ warmup: [], strength: [], skill: [], cooldown: [] })
                    }
                    className="text-[10px] text-red-400 hover:underline"
                  >
                    Wyczyść wszystko
                  </button>
                )}
              </div>

              <div className="max-h-[340px] overflow-y-auto space-y-2.5 pr-1">
                {SECTIONS.map((sec) => {
                  const items = plan[sec.key];
                  return (
                    <div
                      key={sec.key}
                      onClick={() => setActiveSection(sec.key)}
                      className={`p-2.5 rounded-xl border space-y-1.5 cursor-pointer transition-all ${
                        activeSection === sec.key
                          ? "bg-neutral-900/90 border-emerald-500/50"
                          : "bg-neutral-900/40 border-neutral-800/80"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold text-emerald-400">
                          {sec.label}
                        </span>
                        <span className="text-[10px] text-neutral-500">
                          {items.length} poz.
                        </span>
                      </div>

                      {items.length === 0 ? (
                        <p className="text-[10px] text-neutral-500 italic">
                          Kliknij ten blok i dodaj ćwiczenia z listy obok...
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {items.map((ex, idx) => (
                            <div
                              key={`${ex.id}-${idx}`}
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center justify-between gap-1.5 bg-neutral-950 border border-neutral-800 px-2.5 py-1.5 rounded-lg text-[11px]"
                            >
                              <span className="text-neutral-200 font-medium truncate">
                                {idx + 1}. {ex.title}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveExercise(sec.key, idx, -1)}
                                  className="px-1 text-neutral-400 hover:text-white disabled:opacity-25"
                                  title="Wyżej"
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === items.length - 1}
                                  onClick={() => moveExercise(sec.key, idx, 1)}
                                  className="px-1 text-neutral-400 hover:text-white disabled:opacity-25"
                                  title="Niżej"
                                >
                                  ↓
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeExerciseFromSection(sec.key, idx)}
                                  className="px-1 text-red-400 hover:text-red-300"
                                  title="Usuń z treningu"
                                >
                                  ✕
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-neutral-400 hover:text-white"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold px-5 py-2 rounded-xl shadow-lg disabled:opacity-50"
            >
              {saving ? "Zapisywanie..." : "Zapisz Trening"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}