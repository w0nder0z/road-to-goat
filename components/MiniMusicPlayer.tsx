"use client";

import React, { useState, useMemo } from "react";
import { Exercise } from "@/types/training";

interface MiniMusicPlayerProps {
  playlists: Exercise[];
}

export default function MiniMusicPlayer({ playlists }: MiniMusicPlayerProps) {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [isActive, setIsActive] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const playablePlaylists = useMemo(
    () =>
      playlists.filter((p) => {
        const url = (p.sources && p.sources[0]) || p.video_url || "";
        return url.trim().length > 0;
      }),
    [playlists]
  );

  if (playablePlaylists.length === 0) return null;

  const currentPlaylist =
    playablePlaylists[selectedIdx % playablePlaylists.length];
  const rawUrl =
    (currentPlaylist.sources && currentPlaylist.sources[0]) ||
    currentPlaylist.video_url ||
    "";

  // Wymuszenie autoplay w embedzie Spotify / YouTube po wyborze
  const embedSrc = useMemo(() => {
    if (!rawUrl) return "";
    const sep = rawUrl.includes("?") ? "&" : "?";
    return `${rawUrl}${sep}autoplay=1&r=${reloadNonce}`;
  }, [rawUrl, reloadNonce]);

  const handlePrev = () => {
    setSelectedIdx((prev) =>
      prev === 0 ? playablePlaylists.length - 1 : prev - 1
    );
    setIsPaused(false);
    setReloadNonce((n) => n + 1);
  };

  const handleNext = () => {
    setSelectedIdx((prev) => (prev + 1) % playablePlaylists.length);
    setIsPaused(false);
    setReloadNonce((n) => n + 1);
  };

  const handleTogglePlayStop = () => {
    if (isPaused) {
      setIsPaused(false);
      setReloadNonce((n) => n + 1);
    } else {
      setIsPaused(true);
    }
  };

  // Stan przed włączeniem muzyki — kompaktowy przycisk uruchamiający
  if (!isActive) {
    return (
      <div className="bg-neutral-900/90 border border-neutral-800 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-base">🎵</span>
          <div className="min-w-0">
            <span className="text-xs font-bold text-white block truncate">
              Muzyka na trening
            </span>
            <span className="text-[10px] text-neutral-400 block truncate">
              {playablePlaylists.length} playlist z bazy gotowych do odpalenia
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsActive(true);
            setIsPaused(false);
          }}
          className="bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs px-3.5 py-1.5 rounded-xl shrink-0 transition-all"
        >
          ▶ Włącz
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-3 left-3 right-3 z-50 max-w-md mx-auto">
      {/* ROZWIJANE MENU STEROWANIA (BACK / STOP / NEXT + WYBÓR PLAYLISTY) */}
      {isMenuOpen && (
        <div className="mb-2 bg-neutral-900/95 backdrop-blur-md border border-neutral-700 rounded-2xl p-3 shadow-2xl space-y-2.5 text-left">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
            <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
              Sterowanie odtwarzaczem
            </span>
            <button
              type="button"
              onClick={() => {
                setIsActive(false);
                setIsMenuOpen(false);
              }}
              className="text-[11px] text-red-400 hover:underline font-semibold"
            >
              Wyłącz całkowicie ✕
            </button>
          </div>

          {/* PRZYCISKI BACK / STOP-PLAY / NEXT */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handlePrev}
              className="bg-neutral-950 hover:bg-neutral-800 border border-neutral-700 rounded-xl py-2 text-xs font-extrabold text-white flex items-center justify-center gap-1"
            >
              <span>⏮</span>
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={handleTogglePlayStop}
              className={`border rounded-xl py-2 text-xs font-extrabold flex items-center justify-center gap-1 ${
                isPaused
                  ? "bg-emerald-500 text-black border-emerald-400"
                  : "bg-amber-500/20 text-amber-300 border-amber-500/50"
              }`}
            >
              <span>{isPaused ? "▶" : "⏹"}</span>
              <span>{isPaused ? "Play" : "Stop"}</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="bg-neutral-950 hover:bg-neutral-800 border border-neutral-700 rounded-xl py-2 text-xs font-extrabold text-white flex items-center justify-center gap-1"
            >
              <span>Next</span>
              <span>⏭</span>
            </button>
          </div>

          {/* SZYBKA ZMIANA PLAYLISTY */}
          <div className="space-y-1">
            <span className="text-[10px] text-neutral-400 font-semibold block">
              Wybierz playlistę z bazy:
            </span>
            <div className="max-h-28 overflow-y-auto space-y-1">
              {playablePlaylists.map((pl, idx) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    setSelectedIdx(idx);
                    setIsPaused(false);
                    setReloadNonce((n) => n + 1);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between ${
                    idx === selectedIdx
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold"
                      : "bg-neutral-950 text-neutral-300 hover:bg-neutral-800"
                  }`}
                >
                  <span className="truncate">{pl.title}</span>
                  <span className="text-[10px] text-neutral-500 shrink-0 ml-2">
                    {pl.subcategory || "Playlista"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ZMINIMALIZOWANY PASEK NA DOLE EKRANU */}
      <div className="bg-neutral-900/95 backdrop-blur-md border border-emerald-500/40 rounded-2xl px-3 py-2 shadow-2xl flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isPaused ? "bg-amber-400" : "bg-emerald-400 animate-pulse"
            }`}
          />
          <div className="min-w-0 text-left">
            <span className="text-[11px] font-extrabold text-white block truncate">
              🎵 {currentPlaylist.title}
            </span>
            <span className="text-[9px] text-neutral-400 block truncate">
              {isPaused ? "Zatrzymano" : "Odtwarzanie w tle"}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsMenuOpen((prev) => !prev)}
          className="bg-neutral-950 hover:bg-neutral-800 border border-neutral-700 text-emerald-400 font-bold text-[11px] px-2.5 py-1.5 rounded-xl shrink-0 flex items-center gap-1"
        >
          <span>Steruj</span>
          <span>{isMenuOpen ? "▼" : "▲"}</span>
        </button>
      </div>

      {/* UKRYTY / KOMPAKTOWY IFRAME UTRZYMUJĄCY DŹWIĘK W TLE */}
      {!isPaused && embedSrc && (
        <div className="w-px h-px overflow-hidden opacity-0 pointer-events-none">
          <iframe
            key={embedSrc}
            src={embedSrc}
            width="100"
            height="80"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen"
          />
        </div>
      )}
    </div>
  );
}