"use client";

import React, { useState, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { Competition, UserProfile } from "@/types/training";

interface CalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  competitions: Competition[];
  setCompetitions: React.Dispatch<React.SetStateAction<Competition[]>>;
  myCompetitions: Competition[];
  calculatePhase: (dateStr: string) => string;
}

const POLISH_MONTHS = [
  "Styczeń",
  "Luty",
  "Marzec",
  "Kwiecień",
  "Maj",
  "Czerwiec",
  "Lipiec",
  "Sierpień",
  "Wrzesień",
  "Październik",
  "Listopad",
  "Grudzień",
];

const WEEKDAYS_SHORT = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];

export default function CalendarModal({
  isOpen,
  onClose,
  currentUser,
  competitions,
  setCompetitions,
  myCompetitions,
  calculatePhase,
}: CalendarModalProps) {
  const [editingCompId, setEditingCompId] = useState<string | null>(null);
  const [compForm, setCompForm] = useState({ name: "", date: "", location: "" });
  const [calendarScope, setCalendarScope] = useState<"mine" | "team">("team");
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(
    null
  );

  const calendarEvents = useMemo(() => {
    if (calendarScope === "mine") return myCompetitions;
    return competitions;
  }, [calendarScope, myCompetitions, competitions]);

  const calendarDaysGrid = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

    const cells: { dateStr: string | null; dayNum: number | null }[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateStr: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ dateStr: `${year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [calendarMonth]);

  const handleSaveCompetition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compForm.name.trim() || !compForm.date) return;

    if (editingCompId) {
      const { data, error } = await supabase
        .from("competitions")
        .update({
          name: compForm.name.trim(),
          date: compForm.date,
          location: compForm.location.trim(),
        })
        .eq("id", editingCompId)
        .select();

      if (!error && data) {
        setCompetitions((prev) =>
          prev
            .map((c) => (c.id === editingCompId ? data[0] : c))
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        );
        setEditingCompId(null);
        setCompForm({ name: "", date: "", location: "" });
      }
    } else {
      const payload = {
        name: compForm.name.trim(),
        date: compForm.date,
        location: compForm.location.trim(),
        owner_username: currentUser.username,
      };

      const { data, error } = await supabase
        .from("competitions")
        .insert([payload])
        .select();

      if (!error && data) {
        setCompetitions((prev) =>
          [...prev, data[0]].sort(
            (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
          )
        );
        setCompForm({ name: "", date: "", location: "" });
      }
    }
  };

  const handleDeleteCompetition = async (comp: Competition) => {
    const isOwner =
      comp.owner_username?.trim().toLowerCase() ===
      currentUser.username.trim().toLowerCase();
    const isCoach = currentUser.role === "coach";

    if (!isOwner && !isCoach) {
      alert("Możesz usuwać wyłącznie własne cele i wydarzenia.");
      return;
    }

    if (!confirm(`Czy na pewno usunąć "${comp.name}"?`)) return;
    const { error } = await supabase
      .from("competitions")
      .delete()
      .eq("id", comp.id);

    if (!error) {
      setCompetitions((prev) => prev.filter((c) => c.id !== comp.id));
      if (editingCompId === comp.id) {
        setEditingCompId(null);
        setCompForm({ name: "", date: "", location: "" });
      }
    }
  };

  if (!isOpen) return null;

  const visibleList = selectedCalendarDate
    ? calendarEvents.filter((c) => c.date === selectedCalendarDate)
    : calendarEvents;

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3.5 z-50">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 w-full max-w-2xl shadow-2xl max-h-[92vh] overflow-y-auto space-y-4 text-left">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-3">
          <div>
            <h2 className="text-base md:text-lg font-black text-white flex items-center gap-2">
              <span>📅</span> Kalendarz Celów & Startów
            </h2>
            <p className="text-[11px] text-neutral-400">
              Twoje cele pokazują się na stronie głównej. Tutaj sprawdzisz też cele reszty ekipy.
            </p>
          </div>
          <button
            onClick={() => {
              setEditingCompId(null);
              setCompForm({ name: "", date: "", location: "" });
              setSelectedCalendarDate(null);
              onClose();
            }}
            className="text-neutral-400 hover:text-white text-xs bg-neutral-950 border border-neutral-800 px-2.5 py-1 rounded-xl"
          >
            ✕ Zamknij
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-neutral-950 border border-neutral-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setCalendarScope("team")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                calendarScope === "team"
                  ? "bg-emerald-500 text-black"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              👥 Cała ekipa ({competitions.length})
            </button>
            <button
              type="button"
              onClick={() => setCalendarScope("mine")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                calendarScope === "mine"
                  ? "bg-emerald-500 text-black"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              👤 Tylko moje ({myCompetitions.length})
            </button>
          </div>

          <div className="flex items-center gap-2 bg-neutral-950 border border-neutral-800 px-2.5 py-1 rounded-xl">
            <button
              type="button"
              onClick={() =>
                setCalendarMonth(
                  new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                )
              }
              className="text-neutral-400 hover:text-emerald-400 px-1.5 text-sm font-bold"
            >
              ‹
            </button>
            <span className="text-xs font-extrabold text-white min-w-[115px] text-center">
              {POLISH_MONTHS[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
            </span>
            <button
              type="button"
              onClick={() =>
                setCalendarMonth(
                  new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                )
              }
              className="text-neutral-400 hover:text-emerald-400 px-1.5 text-sm font-bold"
            >
              ›
            </button>
          </div>
        </div>

        <div className="bg-neutral-950/90 border border-neutral-800 rounded-2xl p-3 space-y-1.5">
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS_SHORT.map((day) => (
              <span key={day} className="text-[10px] font-bold text-neutral-500 uppercase py-1">
                {day}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDaysGrid.map((cell, idx) => {
              if (!cell.dateStr || !cell.dayNum) {
                return <div key={`empty-${idx}`} className="h-14 rounded-xl bg-neutral-900/20" />;
              }

              const dayEvents = calendarEvents.filter((ev) => ev.date === cell.dateStr);
              const hasMine = dayEvents.some(
                (ev) =>
                  ev.owner_username?.trim().toLowerCase() ===
                  currentUser.username.trim().toLowerCase()
              );
              const isToday = cell.dateStr === new Date().toISOString().split("T")[0];
              const isSelected = selectedCalendarDate === cell.dateStr;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => {
                    setSelectedCalendarDate(cell.dateStr);
                    setCompForm((prev) => ({ ...prev, date: cell.dateStr! }));
                  }}
                  className={`h-14 rounded-xl border p-1 flex flex-col justify-between text-left transition-all ${
                    isSelected
                      ? "bg-emerald-500/20 border-emerald-400"
                      : hasMine
                      ? "bg-emerald-950/30 border-emerald-600/60 hover:border-emerald-400"
                      : dayEvents.length > 0
                      ? "bg-amber-950/25 border-amber-500/40 hover:border-amber-400"
                      : "bg-neutral-900/50 border-neutral-800/80 hover:border-neutral-700"
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-[11px] font-bold ${
                        isToday
                          ? "bg-emerald-500 text-black px-1.5 rounded-full"
                          : "text-neutral-300"
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[9px] font-extrabold px-1 rounded bg-neutral-950 text-emerald-300">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  {dayEvents.length > 0 && (
                    <span className="text-[9px] leading-tight truncate w-full text-neutral-200 font-medium">
                      {dayEvents[0].owner_username ? `${dayEvents[0].owner_username}: ` : ""}
                      {dayEvents[0].name}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={handleSaveCompetition}
          className="p-3.5 bg-neutral-950/80 border border-neutral-800 rounded-2xl space-y-2.5 text-xs"
        >
          <span className="text-[11px] font-bold text-emerald-400 block">
            {editingCompId
              ? "✏️ Edytuj swój cel / start"
              : selectedCalendarDate
              ? `➕ Dodaj swój cel na dzień ${selectedCalendarDate}`
              : "➕ Dodaj nowy cel lub start"}
          </span>
          <input
            type="text"
            required
            placeholder="Nazwa celu lub zawodów (np. Czysty Cork na macie / Puchar Polski)..."
            value={compForm.name}
            onChange={(e) => setCompForm({ ...compForm, name: e.target.value })}
            className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="date"
              required
              value={compForm.date}
              onChange={(e) => setCompForm({ ...compForm, date: e.target.value })}
              className="bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Miejsce / Notatka (opcjonalnie)..."
              value={compForm.location}
              onChange={(e) => setCompForm({ ...compForm, location: e.target.value })}
              className="bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-1.5 text-xs text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            {editingCompId && (
              <button
                type="button"
                onClick={() => {
                  setEditingCompId(null);
                  setCompForm({ name: "", date: "", location: "" });
                }}
                className="px-3 py-1.5 bg-neutral-800 rounded-xl"
              >
                Anuluj
              </button>
            )}
            <button
              type="submit"
              className="bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold px-4 py-1.5 rounded-xl"
            >
              {editingCompId ? "Zapisz zmiany" : "+ Dodaj do kalendarza"}
            </button>
          </div>
        </form>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-neutral-400">
              {selectedCalendarDate
                ? `Wydarzenia w dniu ${selectedCalendarDate}:`
                : calendarScope === "mine"
                ? "Wszystkie Twoje cele i starty:"
                : "Wszystkie cele i starty ekipy:"}
            </span>
            {selectedCalendarDate && (
              <button
                type="button"
                onClick={() => setSelectedCalendarDate(null)}
                className="text-[11px] text-emerald-400 hover:underline"
              >
                Pokaż wszystkie daty
              </button>
            )}
          </div>

          {visibleList.length === 0 ? (
            <div className="text-center py-6 text-neutral-500 text-xs border border-neutral-800/80 rounded-2xl">
              Brak zaplanowanych celów w tym widoku.
            </div>
          ) : (
            visibleList.map((comp) => {
              const isMine =
                comp.owner_username?.trim().toLowerCase() ===
                currentUser.username.trim().toLowerCase();
              const canEdit = isMine || currentUser.role === "coach";

              return (
                <div
                  key={comp.id}
                  className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
                    isMine
                      ? "bg-emerald-950/25 border-emerald-500/50"
                      : "bg-neutral-950/80 border-neutral-800"
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-white text-xs">{comp.name}</h4>
                      {comp.owner_username && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isMine
                              ? "bg-emerald-500 text-black"
                              : "bg-neutral-800 text-amber-300"
                          }`}
                        >
                          👤 {comp.owner_username}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-neutral-400 block">
                      📅 {comp.date} {comp.location && `| 📍 ${comp.location}`}
                    </span>
                    {isMine && (
                      <span className="text-[10px] font-bold text-emerald-300 block">
                        ⚡ {calculatePhase(comp.date)}
                      </span>
                    )}
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => {
                          setEditingCompId(comp.id);
                          setCompForm({
                            name: comp.name,
                            date: comp.date,
                            location: comp.location || "",
                          });
                        }}
                        className="bg-neutral-800 px-2 py-1 rounded-lg text-[11px]"
                      >
                        ✏️
                      </button>
                      <button
                        onClick={() => handleDeleteCompetition(comp)}
                        className="bg-red-950/50 text-red-400 px-2 py-1 rounded-lg text-[11px]"
                      >
                        🗑️
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}