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

interface SelectedWorkoutItem {
  exercise: Exercise;
  sets: number;
}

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

  const [items, setItems] = useState<SelectedWorkoutItem[]>([]);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerSelection, setPickerSelection] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Wszystkie");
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
      .slice(0, 50);
  }, [exercises, searchQuery, categoryFilter]);

  const togglePickerId = (id: string) => {
    setPickerSelection((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const confirmPickerSelection = () => {
    const toAdd = pickerSelection
      .map((id) => exercises.find((e) => e.id === id))
      .filter((e): e is Exercise => Boolean(e))
      .map((exercise) => ({ exercise, sets: 3 }));

    setItems((prev) => [...prev, ...toAdd]);
    setPickerSelection([]);
    setSearchQuery("");
    setIsPickerOpen(false);
  };

  const updateSets = (index: number, delta: number) => {
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? { ...item, sets: Math.max(1, Math.min(12, item.sets + delta)) }
          : item
      )
    );
  };

  const moveItem = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const tmp = copy[index];
      copy[index] = copy[target];
      copy[target] = tmp;
      return copy;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (items.length === 0) {
      alert("Dodaj przynajmniej jedno ćwiczenie przyciskiem „+ Dodaj ćwiczenia”.");
      return;
    }

    setSaving(true);
    // Zapisujemy ID ćwiczeń (powtórzone wg liczby serii lub 1:1 — Tryb Sali odczytuje serie)
    const exerciseIds = items.map((i) => i.exercise.id);
    const setsSummary = items
      .map((i) => `${i.exercise.title} (${i.sets}x)`)
      .join(" • ");

    const finalDescription = description.trim()
      ? `${description.trim()} | Plan: ${setsSummary}`
      : `Plan: ${setsSummary}`;

    const payload = {
      title: title.trim(),
      description: finalDescription,
      level,
      exercise_ids: exerciseIds,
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
      setItems([]);
      onWorkoutCreated(data[0] as Workout);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 z-50">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-4 md:p-5 w-full max-w-lg shadow-2xl max-h-[92vh] overflow-y-auto space-y-4 text-left">
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
          <h2 className="text-base md:text-lg font-black text-white">
            🏋️ Nowy Szablon Treningu
          </h2>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-white text-xs bg-neutral-950 border border-neutral-800 px-2.5 py-1 rounded-xl"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="sm:col-span-2">
              <label className="text-neutral-400 block mb-1 font-semibold">
                Nazwa treningu *
              </label>
              <input
                type="text"
                required
                placeholder="np. Tricking + Wybicie"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="text-neutral-400 block mb-1 font-semibold">
                Poziom
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-2.5 py-2 text-xs text-white"
              >
                <option value="Fundament / Wdrożenie">Fundament</option>
                <option value="Średniozaawansowany">Średni</option>
                <option value="Zaawansowany / Wyczyn">Wyczyn</option>
              </select>
            </div>
          </div>

          <input
            type="text"
            placeholder="Notatka (opcjonalnie)..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
          />

          {/* PŁASKA LISTA WYBRANYCH ĆWICZEŃ W STYLU STRONG */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                Ćwiczenia w treningu ({items.length})
              </span>
            </div>

            {items.length === 0 ? (
              <div className="border border-dashed border-neutral-800 rounded-2xl p-6 text-center text-neutral-500 text-xs">
                Brak ćwiczeń. Kliknij przycisk poniżej, aby dodać elementy z bazy.
              </div>
            ) : (
              <div className="space-y-2">
                {items.map((item, idx) => (
                  <div
                    key={`${item.exercise.id}-${idx}`}
                    className="bg-neutral-950 border border-neutral-800 rounded-2xl p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-extrabold text-emerald-300 block truncate">
                        {idx + 1}. {item.exercise.title}
                      </span>
                      <span className="text-[10px] text-neutral-500 block truncate">
                        {item.exercise.category}
                        {item.exercise.subcategory
                          ? ` • ${item.exercise.subcategory}`
                          : ""}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {/* LICZBA SERII / PRÓB */}
                      <div className="flex items-center bg-neutral-900 border border-neutral-800 rounded-lg">
                        <button
                          type="button"
                          onClick={() => updateSets(idx, -1)}
                          className="px-2 py-1 text-neutral-400 hover:text-white font-bold"
                        >
                          -
                        </button>
                        <span className="px-1.5 text-[11px] font-mono font-bold text-white">
                          {item.sets} ser.
                        </span>
                        <button
                          type="button"
                          onClick={() => updateSets(idx, 1)}
                          className="px-2 py-1 text-neutral-400 hover:text-white font-bold"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => moveItem(idx, -1)}
                        disabled={idx === 0}
                        className="px-1.5 py-1 text-neutral-400 hover:text-white disabled:opacity-25"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(idx, 1)}
                        disabled={idx === items.length - 1}
                        className="px-1.5 py-1 text-neutral-400 hover:text-white disabled:opacity-25"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="px-1.5 py-1 text-red-400 hover:text-red-300"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsPickerOpen(true)}
              className="w-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-extrabold text-xs py-2.5 rounded-2xl transition-all"
            >
              + Dodaj ćwiczenia
            </button>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-neutral-400"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold px-5 py-2 rounded-xl shadow-lg"
            >
              {saving ? "Zapisywanie..." : "Zapisz Szablon"}
            </button>
          </div>
        </form>
      </div>

      {/* NAKŁADKA MULTI-SELECT WYBORU ĆWICZEŃ (JAK W STRONG) */}
      {isPickerOpen && (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-3">
          <div className="bg-neutral-900 border border-neutral-700 rounded-3xl p-4 w-full max-w-md max-h-[88vh] flex flex-col space-y-3 text-left">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
              <h3 className="text-sm font-black text-white">
                Wybierz ćwiczenia ({pickerSelection.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsPickerOpen(false);
                  setPickerSelection([]);
                }}
                className="text-neutral-400 hover:text-white text-xs px-2"
              >
                ✕
              </button>
            </div>

            <input
              type="text"
              autoFocus
              placeholder="🔍 Szukaj ćwiczenia lub tricku..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            />

            <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
              {["Wszystkie", "Tricking", "Plyometria", "Siła", "Rozciąganie"].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 ${
                      categoryFilter === cat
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
                const isSelected = pickerSelection.includes(ex.id);
                return (
                  <div
                    key={ex.id}
                    onClick={() => togglePickerId(ex.id)}
                    className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                      isSelected
                        ? "bg-emerald-950/40 border-emerald-500 text-white"
                        : "bg-neutral-950/70 border-neutral-800/80 text-neutral-300 hover:border-neutral-700"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold block truncate">
                        {ex.title}
                      </span>
                      <span className="text-[10px] text-neutral-500 block truncate">
                        {ex.category}
                        {ex.subcategory ? ` • ${ex.subcategory}` : ""}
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
              disabled={pickerSelection.length === 0}
              onClick={confirmPickerSelection}
              className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-extrabold text-xs py-2.5 rounded-xl"
            >
              Dodaj wybrane ({pickerSelection.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}