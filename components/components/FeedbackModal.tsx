"use client";

import React, { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { Exercise, FeedbackReport, UserProfile } from "@/types/training";

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  exercises: Exercise[];
}

const SYSTEM_AREAS = [
  { id: "area-timeline", title: "🎬 Timeline Ekipy (Ogólne)", category: "Moduł" },
  { id: "area-workouts", title: "🏋️ Kreator / Tryb Sali (Treningi)", category: "Moduł" },
  { id: "area-calendar", title: "📅 Kalendarz Celów & Startów", category: "Moduł" },
  { id: "area-challenges", title: "🔥 Wyzwania Ekipy", category: "Moduł" },
  { id: "area-profile", title: "👤 Profil / Logowanie / Inne", category: "Moduł" },
];

export default function FeedbackModal({
  isOpen,
  onClose,
  currentUser,
  exercises,
}: FeedbackModalProps) {
  const isCoach = currentUser.role === "coach";
  const [activeTab, setActiveTab] = useState<"create" | "inbox">(
    isCoach ? "inbox" : "create"
  );

  const [reports, setReports] = useState<FeedbackReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);

  const [targetSearch, setTargetSearch] = useState("");
  const [selectedTarget, setSelectedTarget] = useState<{
    id: string;
    title: string;
    type: string;
  } | null>(null);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(isCoach ? "inbox" : "create");
    fetchReports();
  }, [isOpen, isCoach]);

  const fetchReports = async () => {
    setLoadingReports(true);
    const { data } = await supabase
      .from("feedback_reports")
      .select("*")
      .order("created_at", { ascending: false });

    if (data) setReports(data as FeedbackReport[]);
    setLoadingReports(false);
  };

  const searchableTargets = useMemo(() => {
    const q = targetSearch.trim().toLowerCase();
    const mappedExercises = exercises.map((ex) => ({
      id: ex.id,
      title: ex.title,
      category: ex.category,
      type: "exercise",
    }));

    const mappedAreas = SYSTEM_AREAS.map((a) => ({
      id: a.id,
      title: a.title,
      category: a.category,
      type: "module",
    }));

    const combined = [...mappedAreas, ...mappedExercises];
    if (!q) return combined.slice(0, 25);

    return combined
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [exercises, targetSearch]);

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTarget) {
      alert("Wybierz z listy element lub sekcję, której dotyczy zgłoszenie.");
      return;
    }
    if (!description.trim()) return;

    setSubmitting(true);
    const payload = {
      reporter_username: currentUser.username,
      target_type: selectedTarget.type,
      target_id: selectedTarget.id,
      target_title: selectedTarget.title,
      description: description.trim(),
      status: "Nowe",
    };

    const { data, error } = await supabase
      .from("feedback_reports")
      .insert([payload])
      .select();

    setSubmitting(false);

    if (error) {
      alert("Błąd wysyłania zgłoszenia: " + error.message);
      return;
    }

    if (data && data[0]) {
      setReports((prev) => [data[0] as FeedbackReport, ...prev]);
    }

    setSelectedTarget(null);
    setTargetSearch("");
    setDescription("");
    alert("Dzięki! Zgłoszenie trafiło do trenera.");
    if (!isCoach) onClose();
    else setActiveTab("inbox");
  };

  const handleStatusChange = async (id: string, nextStatus: string) => {
    const { error } = await supabase
      .from("feedback_reports")
      .update({ status: nextStatus })
      .eq("id", id);

    if (!error) {
      setReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r))
      );
    }
  };

  const handleDeleteReport = async (id: string) => {
    if (!confirm("Usunąć to zgłoszenie?")) return;
    const { error } = await supabase
      .from("feedback_reports")
      .delete()
      .eq("id", id);

    if (!error) {
      setReports((prev) => prev.filter((r) => r.id !== id));
    }
  };

  if (!isOpen) return null;

  const newReportsCount = reports.filter((r) => r.status === "Nowe").length;

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3.5 z-50">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 w-full max-w-xl shadow-2xl max-h-[90vh] overflow-y-auto space-y-4 text-left">
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
          <div>
            <h2 className="text-base md:text-lg font-black text-white flex items-center gap-2">
              <span>🐛</span> Zgłoszenia & Feedback
            </h2>
            <p className="text-[11px] text-neutral-400">
              Zgłoś błąd w opisie, wideo lub działaniu konkretnego elementu.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-white text-xs bg-neutral-950 border border-neutral-800 px-2.5 py-1 rounded-xl"
          >
            ✕ Zamknij
          </button>
        </div>

        {/* PRZEŁĄCZNIK ZAKŁADEK */}
        <div className="flex items-center gap-1.5 bg-neutral-950 border border-neutral-800 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab("create")}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === "create"
                ? "bg-emerald-500 text-black"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            ➕ Wyślij zgłoszenie
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("inbox")}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === "inbox"
                ? "bg-emerald-500 text-black"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            📥 {isCoach ? "Odebrane" : "Wszystkie zgłoszenia"} ({reports.length})
            {newReportsCount > 0 && (
              <span className="ml-1.5 bg-red-500 text-white text-[10px] px-1.5 py-0.2 rounded-full">
                {newReportsCount}
              </span>
            )}
          </button>
        </div>

        {activeTab === "create" ? (
          <form onSubmit={handleSubmitReport} className="space-y-3 text-xs">
            <div className="space-y-1.5">
              <label className="text-neutral-300 font-bold block">
                1. Wyszukaj element lub sekcję do poprawy *
              </label>

              {selectedTarget ? (
                <div className="flex items-center justify-between bg-emerald-950/40 border border-emerald-500/50 rounded-xl px-3 py-2">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-emerald-400 block">
                      Wybrano:
                    </span>
                    <span className="text-xs font-extrabold text-white">
                      {selectedTarget.title}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTarget(null)}
                    className="text-xs text-neutral-300 hover:text-red-400 bg-neutral-950 px-2.5 py-1 rounded-lg border border-neutral-800"
                  >
                    Zmień
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5 bg-neutral-950/80 border border-neutral-800 rounded-2xl p-2.5">
                  <input
                    type="text"
                    placeholder="🔍 Wpisz nazwę tricku, ćwiczenia lub sekcji (np. Cork, Couch Stretch, Timeline)..."
                    value={targetSearch}
                    onChange={(e) => setTargetSearch(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />

                  <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                    {searchableTargets.length === 0 ? (
                      <p className="text-neutral-500 text-[11px] py-3 text-center">
                        Brak pasujących elementów.
                      </p>
                    ) : (
                      searchableTargets.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setSelectedTarget({
                              id: item.id,
                              title: item.title,
                              type: item.type,
                            })
                          }
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-neutral-900 flex items-center justify-between text-xs text-neutral-200 transition-colors"
                        >
                          <span className="truncate font-medium">{item.title}</span>
                          <span className="text-[10px] text-neutral-500 bg-neutral-950 border border-neutral-800 px-2 py-0.5 rounded shrink-0 ml-2">
                            {item.category}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="text-neutral-300 font-bold block mb-1">
                2. Co dokładnie jest nie tak lub co warto poprawić? *
              </label>
              <textarea
                rows={3}
                required
                placeholder="Opisz krótko problem (np. link do wideo wygasł, opis dotyczy innego wariantu, zły poziom trudności)..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-800">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 text-neutral-400"
              >
                Anuluj
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold px-4 py-2 rounded-xl disabled:opacity-50"
              >
                {submitting ? "Wysyłanie..." : "Wyślij zgłoszenie"}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-2.5">
            {loadingReports ? (
              <p className="text-center py-8 text-xs text-neutral-500 animate-pulse">
                Ładowanie zgłoszeń...
              </p>
            ) : reports.length === 0 ? (
              <div className="text-center py-10 text-xs text-neutral-500 border border-neutral-800 rounded-2xl">
                Brak zgłoszeń od użytkowników. Wszystko działa czysto!
              </div>
            ) : (
              reports.map((rep) => (
                <div
                  key={rep.id}
                  className={`p-3.5 rounded-2xl border text-xs space-y-2 ${
                    rep.status === "Nowe"
                      ? "bg-amber-950/20 border-amber-500/40"
                      : rep.status === "Naprawione"
                      ? "bg-emerald-950/15 border-emerald-800/40 opacity-75"
                      : "bg-neutral-950/80 border-neutral-800"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <span className="font-extrabold text-white text-xs block">
                        🎯 {rep.target_title}
                      </span>
                      <span className="text-[10px] text-neutral-400 block">
                        Zgłosił: <strong className="text-emerald-400">{rep.reporter_username}</strong> •{" "}
                        {new Date(rep.created_at).toLocaleDateString("pl-PL")}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isCoach ? (
                        <select
                          value={rep.status}
                          onChange={(e) => handleStatusChange(rep.id, e.target.value)}
                          className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${
                            rep.status === "Nowe"
                              ? "bg-amber-950 text-amber-300 border-amber-600"
                              : rep.status === "Naprawione"
                              ? "bg-emerald-950 text-emerald-300 border-emerald-700"
                              : "bg-neutral-900 text-neutral-300 border-neutral-700"
                          }`}
                        >
                          <option value="Nowe">Nowe</option>
                          <option value="W trakcie">W trakcie</option>
                          <option value="Naprawione">Naprawione</option>
                        </select>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-900 border border-neutral-700 text-neutral-300">
                          {rep.status}
                        </span>
                      )}

                      {isCoach && (
                        <button
                          onClick={() => handleDeleteReport(rep.id)}
                          title="Usuń zgłoszenie"
                          className="text-neutral-500 hover:text-red-400 px-1.5 py-1 bg-neutral-950 border border-neutral-800 rounded-lg"
                        >
                          🗑️
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-neutral-200 leading-relaxed bg-neutral-950/70 p-2.5 rounded-xl border border-neutral-800/70">
                    {rep.description}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}