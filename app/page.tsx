"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  uploadVideoToCloudinary,
  isDirectVideoUrl,
  MAX_CLOUDINARY_VIDEO_MB,
} from "@/lib/cloudinary";

interface Exercise {
  id: string;
  title: string;
  category: string;
  subcategory?: string;
  equipment?: string;
  difficulty: string;
  short_description: string;
  description?: string;
  video_url?: string;
  sources?: string[];
  prerequisite_ids?: string[];
}

interface Workout {
  id: string;
  title: string;
  description: string;
  level: string;
  exercise_ids: string[];
  author_username?: string;
  original_author?: string;
  created_at: string;
}

interface Competition {
  id: string;
  name: string;
  date: string;
  location?: string;
  owner_username?: string | null;
}

interface Challenge {
  id: string;
  title: string;
  description: string;
  difficulty: string;
  video_url: string | null;
  exercise_sequence: { id: string; title: string }[];
  created_by: string;
  created_at: string;
}

const EXERCISE_CATEGORIES = ["Tricking", "Plyometria", "Siła", "Rozciąganie"];

const SUBCATEGORIES_CONFIG: Record<string, string[]> = {
  Tricking: [
    "Wszystkie podkategorie",
    "Vertical Kicks (Pop, Cheat, Swing)",
    "Backward Tricks (Backflip, Cork, Full, Gainer)",
    "Forward Tricks (Frontflip, Webster, Janitor)",
    "Inside Tricks (Aerial, B-kick/twist, Wrap)",
    "Outside Tricks (Raiz, Doubleleg, Sideflip)",
  ],
  Plyometria: [
    "Wszystkie partie",
    "Staw skokowy / Ścięgno Achillesa",
    "Moc kolana / Czworogłowy",
    "Biodro / Pośladek (Wybicie)",
    "Amortyzacja / Zeskok (Deceleracja)",
  ],
  Siła: [
    "Wszystkie partie",
    "Abs (Brzuch)",
    "Back (Plecy)",
    "Biceps",
    "Cardio",
    "Chest (Klatka)",
    "Forearms (Przedramiona)",
    "Glutes (Pośladki)",
    "Shoulders (Barki)",
    "Triceps",
    "Upper Legs (Uda)",
    "Lower Legs (Łydki)",
  ],
  Rozciąganie: [
    "Wszystkie partie",
    "Hip (Biodra)",
    "Knee (Kolano / Tylna taśma)",
    "Ankle & Foot (Staw skokowy i Stopa)",
    "Low Back (Odcinek lędźwiowy)",
    "Back (Plecy / Odcinek piersiowy)",
    "Shoulder (Barki)",
    "Neck (Szyja)",
    "Wrist & Elbow (Nadgarstek i Łokieć)",
  ],
  Muzyka: [
    "Wszystkie playlisty",
    "Tricking Battles / Bass",
    "Drill / Hype Hip-Hop",
    "Phonk / Hardstyle",
    "Rozgrzewka / Flow",
    "Stretching / Chillout",
  ],
  Dieta: ["Wszystkie grupy"],
  "Własne treningi": [
    "Wszystkie zestawy",
    "Tricking Session",
    "Moc & Skoczność",
    "Górne partie / Core",
    "Regeneracja & Mobility",
  ],
};

const EQUIPMENT_LIST = [
  "Wszystki sprzęt",
  "Body Weight (Masa ciała)",
  "Bands (Gumy)",
  "Barbell (Sztanga)",
  "Bench (Ławka)",
  "Dumbbell (Hantle)",
  "Exercise Ball (Piłka)",
  "EZ Curl Bar (Gryf łamany)",
  "Kettlebell",
  "Cardio Machine",
  "Strength Machine (Maszyny)",
  "Pullup Bar (Drążek)",
  "Weight Plate (Talerz)",
];

const TRICKING_LEVELS = [
  "Wszystkie poziomy",
  "Lvl 1: Fundamenty",
  "Lvl 2: Baza",
  "Lvl 3: Pojedyncze śruby",
  "Lvl 4: Zaawansowane",
  "Lvl 5: Master",
  "Lvl 6: Elite",
];

const STANDARD_DIFFICULTIES = [
  "Fundament / Wdrożenie",
  "Średniozaawansowany",
  "Zaawansowany / Wyczyn",
];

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

const TOUR_STEPS = [
  {
    targetId: "tour-header",
    title: "Centrum Dowodzenia ROAD TO GOAT",
    desc: "Witaj na platformie! Przeprowadzimy Cię bezpośrednio przez kluczowe elementy interfejsu.",
    position: "bottom" as const,
  },
  {
    targetId: "tour-exercise-base",
    title: "Baza Ćwiczeń & Drzewko Skill Tree 📚",
    desc: "Tutaj rozwijasz fundamenty trickingu, siły, plyo i rozciągania. Oznaczaj elementy, które już umiesz, a system ułoży pod Ciebie progresję.",
    position: "bottom" as const,
  },
  {
    targetId: "tour-workouts-btn",
    title: "Kreator Treningów & Tryb Sali 🏋️",
    desc: "W tym miejscu tworzysz własne jednostki lub importujesz plany od znajomych z ekipy. Na macie odpalasz Tryb Sali ze stoperem.",
    position: "bottom" as const,
  },
  {
    targetId: "tour-competition-widget",
    title: "Kalendarz Celów & Startów 🏆",
    desc: "Kliknij, aby otworzyć kalendarz, dodać swój start lub cel i podejrzeć plany innych osób z ekipy!",
    position: "top" as const,
  },
  {
    targetId: "tour-timeline-btn",
    title: "Timeline & Tygodniowe Wyzwania 🎬",
    desc: "Tutaj wrzucasz nagrania z sali, oznaczasz tygodniowe wyzwania i zbierasz feedback.",
    position: "bottom" as const,
  },
];

function calculateCompetitionPhase(dateStr: string): string {
  if (!dateStr) return "Planowanie";
  const now = new Date();
  const compDate = new Date(dateStr);
  const diffDays = Math.ceil((compDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return "Po wydarzeniu (Regeneracja)";
  if (diffDays <= 7) return "Tapering / Szczyt świeżości";
  if (diffDays <= 21) return "Szlifowanie & Czystość lądowań";
  if (diffDays <= 42) return "Budowa formy pod muzykę (Kombinacje)";
  return "Nauka nowych elementów (Baza & Siła)";
}

export default function Home() {
  const router = useRouter();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("Tricking");
  const [activeSubcategory, setActiveSubcategory] = useState("Wszystkie podkategorie");
  const [activeEquipment, setActiveEquipment] = useState("Wszystki sprzęt");
  const [activeTrickingLevel, setActiveTrickingLevel] = useState("Wszystkie poziomy");
  const [searchTerm, setSearchTerm] = useState("");

  const [isExerciseDropdownOpen, setIsExerciseDropdownOpen] = useState(false);
  const [isWorkoutDropdownOpen, setIsWorkoutDropdownOpen] = useState(false);
  const exerciseDropdownRef = useRef<HTMLDivElement>(null);
  const workoutDropdownRef = useRef<HTMLDivElement>(null);

  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  const [masteredSkillIds, setMasteredSkillIds] = useState<string[]>([]);
  const [showRecommendationModal, setShowRecommendationModal] = useState(false);

  const [heroImages, setHeroImages] = useState<string[]>([
    "/hero/hero1.jpg",
    "/hero/hero2.jpg",
    "/hero/hero3.jpg",
    "/hero/hero4.jpg",
    "/hero/hero5.jpg",
    "/hero/hero6.jpg",
  ]);
  const [currentHeroIdx, setCurrentHeroIdx] = useState(0);
  const [hasNewTimelinePosts, setHasNewTimelinePosts] = useState(false);

  const [currentUser, setCurrentUser] = useState<{ username: string; role: "athlete" | "coach" } | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authTeamCode, setAuthTeamCode] = useState("");
  const [authIsCoach, setAuthIsCoach] = useState(false);

  // Kalendarz wydarzeń i celów
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [isCompManagerOpen, setIsCompManagerOpen] = useState(false);
  const [editingCompId, setEditingCompId] = useState<string | null>(null);
  const [compForm, setCompForm] = useState({ name: "", date: "", location: "" });
  const [calendarScope, setCalendarScope] = useState<"mine" | "team">("team");
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);

  const [isChallengeModalOpen, setIsChallengeModalOpen] = useState(false);
  const [challengeForm, setChallengeForm] = useState({
    title: "",
    description: "",
    difficulty: "Combo Challenge",
    video_url: "",
    sequence: [] as { id: string; title: string }[],
  });
  const [challengeSearchTerm, setChallengeSearchTerm] = useState("");
  const [challengeUploadMode, setChallengeUploadMode] = useState<"file" | "link">("file");
  const [challengeFile, setChallengeFile] = useState<File | null>(null);
  const [savingChallenge, setSavingChallenge] = useState(false);
  const [challengeUploadStatus, setChallengeUploadStatus] = useState("");

  const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [isWorkoutModalOpen, setIsWorkoutModalOpen] = useState(false);

  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importCode, setImportCode] = useState("");

  const [workoutForm, setWorkoutForm] = useState({
    title: "",
    description: "",
    level: "Średniozaawansowany",
    warmup_ids: [] as string[],
    strength_ids: [] as string[],
    skill_ids: [] as string[],
    cooldown_ids: [] as string[],
  });

  const [activeSessionWorkout, setActiveSessionWorkout] = useState<Workout | null>(null);
  const [sessionCompletedIds, setSessionCompletedIds] = useState<string[]>([]);
  const [sessionElapsedTime, setSessionElapsedTime] = useState(0);
  const [restTimerSeconds, setRestTimerSeconds] = useState<number | null>(null);
  const sessionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const restTimerRef = useRef<NodeJS.Timeout | null>(null);

  const [formData, setFormData] = useState({
    title: "",
    category: "Tricking",
    subcategory: "Vertical Kicks (Pop, Cheat, Swing)",
    equipment: "Body Weight (Masa ciała)",
    difficulty: "Lvl 1: Fundamenty",
    short_description: "",
    description: "",
    sources: [""] as string[],
    prerequisite_ids: [] as string[],
  });
  const [formPrereqSearch, setFormPrereqSearch] = useState("");

  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (exerciseDropdownRef.current && !exerciseDropdownRef.current.contains(event.target as Node)) {
        setIsExerciseDropdownOpen(false);
      }
      if (workoutDropdownRef.current && !workoutDropdownRef.current.contains(event.target as Node)) {
        setIsWorkoutDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    async function detectAvailableImages() {
      const detected: string[] = [];
      for (let i = 1; i <= 20; i++) {
        const src = `/hero/hero${i}.jpg`;
        try {
          const res = await fetch(src, { method: "HEAD" });
          if (res.ok) detected.push(src);
          else if (i > 6) break;
        } catch {
          if (i > 6) break;
        }
      }
      if (detected.length > 0) setHeroImages(detected);
    }
    detectAvailableImages();
  }, []);

  useEffect(() => {
    if (heroImages.length === 0) return;
    const timer = setInterval(() => {
      setCurrentHeroIdx((prev) => (prev + 1) % heroImages.length);
    }, 20000);
    return () => clearInterval(timer);
  }, [heroImages]);

  const checkTimelineUnread = async (userLoggedIn: boolean) => {
    if (!userLoggedIn) {
      setHasNewTimelinePosts(false);
      return;
    }
    const { data: latestPost } = await supabase
      .from("progress_submissions")
      .select("created_at")
      .order("created_at", { ascending: false })
      .limit(1);

    if (latestPost && latestPost.length > 0) {
      const latestPostTime = new Date(latestPost[0].created_at).getTime();
      const lastReadTimeStr = localStorage.getItem("timeline_last_read");
      const lastReadTime = lastReadTimeStr ? parseInt(lastReadTimeStr, 10) : 0;
      setHasNewTimelinePosts(latestPostTime > lastReadTime);
    }
  };

  const fetchMasteredSkills = async (username: string) => {
    const { data } = await supabase
      .from("mastered_skills")
      .select("exercise_id")
      .eq("username", username);

    if (data) {
      setMasteredSkillIds(data.map((item) => item.exercise_id));
    }
  };

  const fetchData = async () => {
    setLoading(true);
    const { data: exData } = await supabase
      .from("exercises")
      .select(
        "id, title, category, subcategory, equipment, difficulty, short_description, description, video_url, sources, prerequisite_ids"
      )
      .order("created_at", { ascending: false });

    if (exData) setExercises(exData);

    const { data: woData } = await supabase
      .from("workouts")
      .select("*")
      .order("created_at", { ascending: false });

    if (woData) setWorkouts(woData);

    const { data: compData } = await supabase
      .from("competitions")
      .select("*")
      .order("date", { ascending: true });

    if (compData) setCompetitions(compData);

    const { data: chData } = await supabase
      .from("challenges")
      .select("*")
      .order("created_at", { ascending: false });

    if (chData) setChallenges(chData);

    setLoading(false);
  };

  useEffect(() => {
    async function checkAuthSession() {
      const token = localStorage.getItem("goat_auth_token");
      if (!token) return;

      try {
        const res = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = await res.json();
          setCurrentUser(data.user);
          localStorage.setItem("goat_athlete_profile", JSON.stringify(data.user));
          checkTimelineUnread(true);
          await fetchMasteredSkills(data.user.username);

          const seenTutorial = localStorage.getItem("goat_tutorial_seen");
          if (!seenTutorial) {
            startGuidedTour();
          }
        } else {
          setCurrentUser(null);
          localStorage.removeItem("goat_athlete_profile");
          localStorage.removeItem("goat_auth_token");
        }
      } catch {
        // Fallback
      }
    }

    checkAuthSession();
    fetchData();
  }, []);

  const startGuidedTour = () => {
    setTutorialStep(0);
    setIsTutorialOpen(true);
  };

  useEffect(() => {
    if (!isTutorialOpen) return;
    const currentStepConfig = TOUR_STEPS[tutorialStep];
    if (!currentStepConfig) return;

    const el = document.getElementById(currentStepConfig.targetId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => {
        setTargetRect(el.getBoundingClientRect());
      }, 300);
    } else {
      setTargetRect(null);
    }
  }, [tutorialStep, isTutorialOpen]);

  const closeTutorial = () => {
    setIsTutorialOpen(false);
    localStorage.setItem("goat_tutorial_seen", "true");
    setTargetRect(null);
  };

  const nextTutorialStep = () => {
    if (tutorialStep < TOUR_STEPS.length - 1) {
      setTutorialStep((prev) => prev + 1);
    } else {
      closeTutorial();
    }
  };

  const prevTutorialStep = () => {
    if (tutorialStep > 0) {
      setTutorialStep((prev) => prev - 1);
    }
  };

  const toggleMasteredSkill = async (exerciseId: string) => {
    if (!currentUser) {
      alert("Zaloguj się, aby oznaczać opanowane tricki i śledzić swój postęp!");
      return;
    }

    const alreadyMastered = masteredSkillIds.includes(exerciseId);

    if (alreadyMastered) {
      const { error } = await supabase
        .from("mastered_skills")
        .delete()
        .eq("username", currentUser.username)
        .eq("exercise_id", exerciseId);

      if (!error) {
        setMasteredSkillIds((prev) => prev.filter((id) => id !== exerciseId));
      }
    } else {
      const { error } = await supabase
        .from("mastered_skills")
        .insert([{ username: currentUser.username, exercise_id: exerciseId }]);

      if (!error) {
        setMasteredSkillIds((prev) => [...prev, exerciseId]);
      }
    }
  };

  const recommendedSkill = useMemo(() => {
    if (!currentUser || exercises.length === 0) return null;

    const candidate = exercises.find((ex) => {
      if (ex.category !== "Tricking") return false;
      if (masteredSkillIds.includes(ex.id)) return false;
      if (!ex.prerequisite_ids || ex.prerequisite_ids.length === 0) return true;

      return ex.prerequisite_ids.every((prereqId) =>
        masteredSkillIds.includes(prereqId)
      );
    });

    return candidate || null;
  }, [exercises, masteredSkillIds, currentUser]);

  useEffect(() => {
    if (activeSessionWorkout) {
      sessionTimerRef.current = setInterval(() => {
        setSessionElapsedTime((prev) => prev + 1);
      }, 1000);
    } else {
      if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
      setSessionElapsedTime(0);
      setSessionCompletedIds([]);
      setRestTimerSeconds(null);
    }
    return () => {
      if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
    };
  }, [activeSessionWorkout]);

  useEffect(() => {
    if (restTimerSeconds !== null && restTimerSeconds > 0) {
      restTimerRef.current = setInterval(() => {
        setRestTimerSeconds((prev) => {
          if (prev === null || prev <= 1) {
            playBeep();
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (restTimerSeconds === 0) {
      playBeep();
      setRestTimerSeconds(null);
    }
    return () => {
      if (restTimerRef.current) clearInterval(restTimerRef.current);
    };
  }, [restTimerSeconds]);

  const playBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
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

  const handleStartRest = (seconds: number) => {
    if (restTimerRef.current) clearInterval(restTimerRef.current);
    setRestTimerSeconds(seconds);
  };

  const toggleSessionExerciseCheck = (id: string) => {
    setSessionCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const formatTimerDigits = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const handlePublishWorkoutToTimeline = async (wo: Workout, durationStr: string) => {
    if (!currentUser) return;
    const notesInput = prompt(
      `Dodaj komentarz z treningu "${wo.title}" (lub zostaw puste):`,
      `Ukończono cały plan! Czas trwania jednostki: ${durationStr}`
    );

    if (notesInput === null) return;

    const payload = {
      athlete_name: currentUser.username,
      exercise_id: wo.id,
      exercise_title: `Trening: ${wo.title}`,
      video_url: null,
      notes: notesInput,
      post_type: "workout_summary",
      workout_duration: durationStr,
    };

    const { error } = await supabase.from("progress_submissions").insert([payload]);
    if (!error) {
      alert("Trening opublikowany na Timeline ekipy! 🔥");
      setActiveSessionWorkout(null);
    } else {
      alert("Błąd: " + error.message);
    }
  };

  const handleCopyShareCode = (workoutId: string, title: string) => {
    navigator.clipboard.writeText(workoutId);
    alert(`Skopiowano kod treningu "${title}"! Przekaż go innej osobie.`);
  };

  const handleImportWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importCode.trim() || !currentUser) return;

    const cleanId = importCode.trim();
    const { data: targetWorkout, error } = await supabase
      .from("workouts")
      .select("*")
      .eq("id", cleanId)
      .single();

    if (error || !targetWorkout) {
      alert("Nie znaleziono treningu o tym kodzie!");
      return;
    }

    const payload = {
      title: targetWorkout.title,
      description: targetWorkout.description,
      level: targetWorkout.level,
      exercise_ids: targetWorkout.exercise_ids,
      author_username: currentUser.username,
      original_author: targetWorkout.author_username || "Inny zawodnik",
    };

    const { data: inserted, error: insertErr } = await supabase
      .from("workouts")
      .insert([payload])
      .select();

    if (!insertErr && inserted) {
      setWorkouts((prev) => [inserted[0], ...prev]);
      setIsImportModalOpen(false);
      setImportCode("");
      alert(`Zaimportowano trening od zawodnika "${payload.original_author}"!`);
    } else {
      alert("Błąd importu: " + insertErr?.message);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNick = authUsername.trim();
    if (!cleanNick) {
      alert("Wpisz swój nick!");
      return;
    }
    if (!authPassword) {
      alert("Wpisz hasło!");
      return;
    }

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: cleanNick,
          password: authPassword,
          teamCode: authTeamCode,
          isCoach: authIsCoach,
          mode: authMode,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error || "Błąd uwierzytelniania.");
        return;
      }

      setCurrentUser(data.user);
      localStorage.setItem("goat_athlete_profile", JSON.stringify(data.user));
      localStorage.setItem("goat_auth_token", data.token);

      setIsAuthModalOpen(false);
      setAuthUsername("");
      setAuthPassword("");
      setAuthTeamCode("");
      checkTimelineUnread(true);
      await fetchMasteredSkills(data.user.username);

      if (authMode === "register") {
        localStorage.removeItem("goat_tutorial_seen");
        startGuidedTour();
      }
    } catch {
      alert("Błąd połączenia z serwerem logowania.");
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignoruj błąd
    }
    setCurrentUser(null);
    setMasteredSkillIds([]);
    localStorage.removeItem("goat_athlete_profile");
    localStorage.removeItem("goat_auth_token");
    setHasNewTimelinePosts(false);
    if (activeCategory === "Własne treningi") {
      setActiveCategory("Tricking");
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedCardIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const formatUrl = (url: string) => {
    if (!url) return "";
    if (url.includes("youtube.com/watch?v=")) {
      const videoId = url.split("v=")[1]?.split("&")[0];
      return `https://www.youtube.com/embed/${videoId}`;
    }
    if (url.includes("youtu.be/")) {
      const videoId = url.split("youtu.be/")[1]?.split("?")[0];
      return `https://www.youtube.com/embed/${videoId}`;
    }
    if (url.includes("youtube.com/shorts/")) {
      const videoId = url.split("shorts/")[1]?.split("?")[0];
      return `https://www.youtube.com/embed/${videoId}`;
    }
    if (url.includes("drive.google.com/file/d/")) {
      const fileId = url.split("/d/")[1]?.split("/")[0];
      return `https://drive.google.com/file/d/${fileId}/preview`;
    }
    if (url.includes("open.spotify.com/playlist/")) {
      const playlistId = url.split("playlist/")[1]?.split("?")[0];
      return `https://open.spotify.com/embed/playlist/${playlistId}?utm_source=generator&theme=0`;
    }
    return url;
  };

  const handleChallengeFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setChallengeFile(null);
      return;
    }

    const sizeMb = file.size / (1024 * 1024);
    if (sizeMb > MAX_CLOUDINARY_VIDEO_MB) {
      alert(
        `Plik jest za duży (${sizeMb.toFixed(1)} MB). Maksymalny rozmiar to ${MAX_CLOUDINARY_VIDEO_MB} MB.`
      );
      e.target.value = "";
      setChallengeFile(null);
      return;
    }

    setChallengeFile(file);
  };

  const handleSaveChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !challengeForm.title.trim()) return;

    setSavingChallenge(true);
    let finalVideoUrl: string | null = null;

    try {
      if (challengeUploadMode === "file" && challengeFile) {
        setChallengeUploadStatus("Przesyłanie i optymalizacja wideo: 0%");
        finalVideoUrl = await uploadVideoToCloudinary(challengeFile, (percent) => {
          setChallengeUploadStatus(
            percent < 100
              ? `Przesyłanie wideo: ${percent}%`
              : "Kompresja wideo w chmurze..."
          );
        });
      } else if (challengeUploadMode === "link" && challengeForm.video_url.trim()) {
        finalVideoUrl = formatUrl(challengeForm.video_url.trim());
      }

      setChallengeUploadStatus("Zapisywanie wyzwania...");

      const payload = {
        title: challengeForm.title.trim(),
        description: challengeForm.description.trim(),
        difficulty: challengeForm.difficulty,
        video_url: finalVideoUrl,
        exercise_sequence: challengeForm.sequence,
        created_by: currentUser.username,
      };

      const { data, error } = await supabase.from("challenges").insert([payload]).select();
      if (error) throw new Error("Błąd zapisu wyzwania: " + error.message);

      if (data && data[0]) {
        setChallenges((prev) => [data[0], ...prev]);
        setIsChallengeModalOpen(false);
        setChallengeForm({
          title: "",
          description: "",
          difficulty: "Combo Challenge",
          video_url: "",
          sequence: [],
        });
        setChallengeFile(null);
        setChallengeSearchTerm("");
        setActiveCategory("Wyzwania");
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Wystąpił błąd.");
    } finally {
      setSavingChallenge(false);
      setChallengeUploadStatus("");
    }
  };

  const handleDeleteChallenge = async (ch: Challenge) => {
    if (!confirm(`Czy na pewno usunąć wyzwanie "${ch.title}"?`)) return;
    const { error } = await supabase.from("challenges").delete().eq("id", ch.id);
    if (!error) {
      setChallenges((prev) => prev.filter((item) => item.id !== ch.id));
    }
  };

  const handleSaveExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title) return;

    const formattedSources = formData.sources
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .map(formatUrl);

    const payload = {
      title: formData.title,
      category: formData.category,
      subcategory: formData.subcategory,
      equipment: formData.category === "Siła" ? formData.equipment : null,
      difficulty: formData.category === "Muzyka" ? "Playlista" : formData.difficulty,
      short_description: formData.short_description,
      description: formData.category === "Muzyka" ? "" : (formData.description || formData.short_description),
      sources: formattedSources,
      video_url: formattedSources[0] || "",
      prerequisite_ids: formData.category === "Muzyka" ? [] : formData.prerequisite_ids,
    };

    if (editingExerciseId) {
      const { data, error } = await supabase
        .from("exercises")
        .update(payload)
        .eq("id", editingExerciseId)
        .select();

      if (!error && data) {
        setExercises((prev) =>
          prev.map((item) => (item.id === editingExerciseId ? { ...item, ...data[0] } : item))
        );
        setIsModalOpen(false);
        setEditingExerciseId(null);
      }
    } else {
      const { data, error } = await supabase.from("exercises").insert([payload]).select();
      if (!error && data) {
        setExercises((prev) => [data[0], ...prev]);
        setIsModalOpen(false);
      }
    }
  };

  const handleSaveStructuredWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workoutForm.title || !currentUser) return;

    const combinedIds = [
      ...workoutForm.warmup_ids,
      ...workoutForm.strength_ids,
      ...workoutForm.skill_ids,
      ...workoutForm.cooldown_ids,
    ];

    const payload = {
      title: workoutForm.title,
      description: workoutForm.description,
      level: workoutForm.level,
      exercise_ids: combinedIds,
      author_username: currentUser.username,
    };

    const { data, error } = await supabase.from("workouts").insert([payload]).select();

    if (!error && data) {
      const newWorkout = data[0];
      setWorkouts((prev) => [newWorkout, ...prev]);
      setIsWorkoutModalOpen(false);
      setWorkoutForm({
        title: "",
        description: "",
        level: "Średniozaawansowany",
        warmup_ids: [],
        strength_ids: [],
        skill_ids: [],
        cooldown_ids: [],
      });
      setActiveCategory("Własne treningi");

      if (confirm(`Trening "${newWorkout.title}" zapisany! Czy chcesz go teraz odpalić na sali?`)) {
        setActiveSessionWorkout(newWorkout);
      }
    } else if (error) {
      alert("Błąd: " + error.message);
    }
  };

  const handleDeleteWorkout = async (id: string, title: string) => {
    if (!confirm(`Czy na pewno usunąć trening "${title}"?`)) return;
    const { error } = await supabase.from("workouts").delete().eq("id", id);
    if (!error) {
      setWorkouts((prev) => prev.filter((w) => w.id !== id));
    }
  };

  const toggleSelectExercise = (
    listKey: "warmup_ids" | "strength_ids" | "skill_ids" | "cooldown_ids",
    id: string
  ) => {
    setWorkoutForm((prev) => {
      const exists = prev[listKey].includes(id);
      return {
        ...prev,
        [listKey]: exists
          ? prev[listKey].filter((x) => x !== id)
          : [...prev[listKey], id],
      };
    });
  };

  // Zapisywanie własnego wydarzenia / celu w kalendarzu
  const handleSaveCompetition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !compForm.name.trim() || !compForm.date) return;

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

      const { data, error } = await supabase.from("competitions").insert([payload]).select();
      if (!error && data) {
        setCompetitions((prev) =>
          [...prev, data[0]].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        );
        setCompForm({ name: "", date: "", location: "" });
      }
    }
  };

  const handleDeleteCompetition = async (comp: Competition) => {
    if (!currentUser) return;
    const isOwner =
      comp.owner_username?.trim().toLowerCase() ===
      currentUser.username.trim().toLowerCase();
    const isCoach = currentUser.role === "coach";

    if (!isOwner && !isCoach) {
      alert("Możesz usuwać wyłącznie własne cele i wydarzenia.");
      return;
    }

    if (!confirm(`Czy na pewno usunąć "${comp.name}"?`)) return;
    const { error } = await supabase.from("competitions").delete().eq("id", comp.id);
    if (!error) {
      setCompetitions((prev) => prev.filter((c) => c.id !== comp.id));
      if (editingCompId === comp.id) {
        setEditingCompId(null);
        setCompForm({ name: "", date: "", location: "" });
      }
    }
  };

  // Wyłącznie WŁASNE wydarzenia/cele aktualnego użytkownika na kafelek strony głównej
  const myCompetitions = useMemo(() => {
    if (!currentUser) return [];
    const me = currentUser.username.trim().toLowerCase();
    return competitions.filter(
      (c) => c.owner_username && c.owner_username.trim().toLowerCase() === me
    );
  }, [competitions, currentUser]);

  const nextCompetition = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    const upcoming = myCompetitions.filter((c) => c.date >= today);
    return upcoming.length > 0 ? upcoming[0] : null;
  }, [myCompetitions]);

  const daysToComp = useMemo(() => {
    if (!nextCompetition) return null;
    const diff = new Date(nextCompetition.date).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }, [nextCompetition]);

  const calculatedPhase = useMemo(() => {
    return nextCompetition ? calculateCompetitionPhase(nextCompetition.date) : "";
  }, [nextCompetition]);

  // Wydarzenia widoczne w kalendarzu zależnie od przełącznika (Moje / Cała ekipa)
  const calendarEvents = useMemo(() => {
    if (calendarScope === "mine") return myCompetitions;
    return competitions;
  }, [calendarScope, myCompetitions, competitions]);

  // Budowa siatki dni bieżącego miesiąca w kalendarzu
  const calendarDaysGrid = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Poniedziałek = 0 ... Niedziela = 6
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

  const visibleWorkouts = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === "coach") return workouts;
    return workouts.filter((w) => w.author_username === currentUser.username);
  }, [workouts, currentUser]);

  const getLevelWeight = (diff: string) => {
    if (!diff) return 99;
    const lower = diff.toLowerCase();
    if (lower.includes("lvl 1") || lower.includes("fundament")) return 1;
    if (lower.includes("lvl 2") || lower.includes("baza")) return 2;
    if (lower.includes("lvl 3") || lower.includes("pojedyncze")) return 3;
    if (lower.includes("lvl 4") || lower.includes("zaawansowan")) return 4;
    if (lower.includes("lvl 5") || lower.includes("master")) return 5;
    if (lower.includes("lvl 6") || lower.includes("elite")) return 6;
    return 10;
  };

  const filteredList = useMemo(() => {
    const list = exercises.filter((item) => {
      if (item.category !== activeCategory) return false;

      const matchesSearch =
        item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.short_description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.equipment?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.subcategory?.toLowerCase().includes(searchTerm.toLowerCase());
      if (!matchesSearch) return false;

      const isAllSub = activeSubcategory.startsWith("Wszystkie");
      if (!isAllSub && item.subcategory && item.subcategory !== activeSubcategory) {
        return false;
      }

      if (activeCategory === "Siła" && activeEquipment !== "Wszystki sprzęt") {
        if (item.equipment !== activeEquipment) {
          return false;
        }
      }

      if (activeCategory === "Tricking" && activeTrickingLevel !== "Wszystkie poziomy") {
        if (!item.difficulty?.toLowerCase().includes(activeTrickingLevel.split(":")[0].toLowerCase())) {
          return false;
        }
      }

      return true;
    });

    return list.sort((a, b) => {
      if (b.prerequisite_ids?.includes(a.id)) return -1;
      if (a.prerequisite_ids?.includes(b.id)) return 1;

      const levelA = getLevelWeight(a.difficulty);
      const levelB = getLevelWeight(b.difficulty);
      if (levelA !== levelB) return levelA - levelB;

      const prereqsA = a.prerequisite_ids?.length || 0;
      const prereqsB = b.prerequisite_ids?.length || 0;
      if (prereqsA !== prereqsB) return prereqsA - prereqsB;

      return 0;
    });
  }, [exercises, activeCategory, activeSubcategory, activeEquipment, activeTrickingLevel, searchTerm]);

  const filteredChallenges = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return challenges;
    return challenges.filter(
      (ch) =>
        ch.title.toLowerCase().includes(term) ||
        ch.description?.toLowerCase().includes(term) ||
        ch.created_by.toLowerCase().includes(term) ||
        ch.exercise_sequence?.some((s) => s.title.toLowerCase().includes(term))
    );
  }, [challenges, searchTerm]);

  const isExerciseCategoryActive = EXERCISE_CATEGORIES.includes(activeCategory);

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 pb-20">
      {/* SPOTLIGHT GUIDED TOUR */}
      {isTutorialOpen && (
        <div className="fixed inset-0 z-50 pointer-events-auto">
          <div className="absolute inset-0 bg-black/80 transition-all duration-300" />

          {targetRect && (
            <div
              className="absolute border-2 border-emerald-400 rounded-2xl shadow-[0_0_25px_rgba(52,211,153,0.4)] pointer-events-none transition-all duration-300"
              style={{
                top: Math.max(0, targetRect.top + window.scrollY - 4),
                left: Math.max(0, targetRect.left + window.scrollX - 4),
                width: Math.min(window.innerWidth - 8, targetRect.width + 8),
                height: targetRect.height + 8,
              }}
            />
          )}

          <div
            className="fixed z-50 bg-neutral-900 border border-emerald-500/60 rounded-3xl p-5 shadow-2xl max-w-sm w-[92vw] mx-auto space-y-3.5"
            style={{
              top: targetRect
                ? Math.min(window.innerHeight - 250, Math.max(16, targetRect.bottom + 14))
                : "50%",
              left: "50%",
              transform: "translateX(-50%)",
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-400 bg-emerald-950/60 border border-emerald-800/80 px-2 py-0.5 rounded-full">
                Krok {tutorialStep + 1} z {TOUR_STEPS.length}
              </span>
              <button
                onClick={closeTutorial}
                className="text-neutral-500 hover:text-white text-xs px-2"
              >
                Pomiń ✕
              </button>
            </div>

            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-white">
                {TOUR_STEPS[tutorialStep].title}
              </h3>
              <p className="text-neutral-300 text-xs leading-relaxed">
                {TOUR_STEPS[tutorialStep].desc}
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-neutral-800">
              <button
                onClick={prevTutorialStep}
                disabled={tutorialStep === 0}
                className={`text-xs px-3 py-1.5 rounded-xl font-medium ${
                  tutorialStep === 0
                    ? "opacity-30 cursor-not-allowed text-neutral-500"
                    : "text-neutral-300 hover:bg-neutral-800"
                }`}
              >
                ‹ Wstecz
              </button>

              <button
                onClick={nextTutorialStep}
                className="bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs px-4 py-2 rounded-xl transition-all flex items-center gap-1 shadow-md shadow-emerald-500/20"
              >
                <span>{tutorialStep === TOUR_STEPS.length - 1 ? "Gotowe!" : "Dalej"}</span>
                <span>➔</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SEKCJA HERO BANNER */}
      <section className="relative w-full border-b border-neutral-800/80 bg-neutral-950 overflow-hidden select-none">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {heroImages.map((src, idx) => (
            <div
              key={idx}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                idx === currentHeroIdx ? "opacity-60 md:opacity-75" : "opacity-0"
              }`}
            >
              <img
                src={src}
                alt="Acrobatics hero"
                className="w-full h-full object-cover object-center"
              />
            </div>
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/70 to-neutral-950/40" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 md:px-8 pt-4 pb-6 flex flex-col justify-between min-h-[300px] md:min-h-[500px]">
          <div className="flex items-center justify-end gap-2 w-full">
            <Link
              id="tour-timeline-btn"
              href="/timeline"
              className="relative flex items-center gap-1.5 bg-neutral-900/90 border border-neutral-700/80 hover:border-emerald-500/60 rounded-xl px-3 py-1.5 text-xs font-semibold"
            >
              <span>🎬</span>
              <span>Timeline</span>
              {currentUser && hasNewTimelinePosts && (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                </span>
              )}
            </Link>

            {!currentUser ? (
              <button
                onClick={() => {
                  setAuthMode("login");
                  setIsAuthModalOpen(true);
                }}
                className="bg-neutral-900/90 hover:bg-neutral-800 border border-neutral-700 text-xs px-3.5 py-1.5 rounded-xl text-neutral-200 transition-all cursor-pointer font-medium"
              >
                👤 Zaloguj
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-neutral-900/90 border border-neutral-700/80 p-1 rounded-xl">
                <Link
                  href="/profile"
                  className="text-xs text-emerald-400 font-bold px-2 py-1 bg-neutral-950/80 border border-neutral-800 rounded-lg truncate max-w-[120px]"
                >
                  👤 {currentUser.username}
                </Link>
                <button
                  onClick={handleLogout}
                  className="bg-neutral-900 hover:bg-red-950/60 border border-neutral-800 text-[11px] px-2 py-1 rounded-lg text-neutral-400 hover:text-red-300 transition-all font-medium"
                >
                  Wyloguj
                </button>
              </div>
            )}
          </div>

          <div className="mt-auto pt-6 pb-2 grid grid-cols-1 lg:grid-cols-3 gap-4 items-end">
            <div id="tour-header" className="lg:col-span-2 space-y-2 text-left">
              <div className="inline-block bg-neutral-900/85 backdrop-blur-md border border-neutral-700/80 rounded-2xl px-4 py-2 shadow-lg">
                <h1 className="text-2xl md:text-5xl font-black tracking-tight text-emerald-400 uppercase">
                  ROAD TO GOAT
                </h1>
              </div>
              <p className="text-neutral-200 text-xs md:text-sm max-w-xl leading-relaxed drop-shadow bg-neutral-950/60 p-3 rounded-xl backdrop-blur-sm border border-neutral-800/40 text-left">
                Szukasz pomysłu na trening, odblokowujesz nowy trick, a może celujesz w szczyt formy na zawody? Otrzymujesz strukturę, by krok po kroku osiągnąć wyznaczony poziom.
              </p>

              {currentUser && recommendedSkill && (
                <div className="inline-flex flex-wrap items-center gap-2 bg-emerald-950/60 border border-emerald-500/40 p-2 rounded-xl backdrop-blur-md">
                  <span className="text-xs text-neutral-200">
                    🎯 Następny krok: <strong className="text-emerald-300">{recommendedSkill.title}</strong>
                  </span>
                  <button
                    onClick={() => setShowRecommendationModal(true)}
                    className="bg-emerald-500 hover:bg-emerald-400 text-black text-[11px] font-bold px-2.5 py-1 rounded-lg transition-all"
                  >
                    Metodyka →
                  </button>
                </div>
              )}
            </div>

            {/* KAFELEK WYDARZEŃ / CELÓW (TYLKO WŁASNE NA GŁÓWNEJ + OTWIERA KALENDARZ) */}
            {currentUser && (
              <div
                id="tour-competition-widget"
                onClick={() => {
                  setSelectedCalendarDate(null);
                  setIsCompManagerOpen(true);
                }}
                className="bg-neutral-900/90 backdrop-blur-md border border-neutral-800 hover:border-emerald-500/50 rounded-2xl p-3.5 shadow-xl cursor-pointer transition-all text-left"
              >
                <div className="flex items-center justify-between border-b border-neutral-800/80 pb-1.5 mb-2">
                  <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider flex items-center gap-1">
                    <span>📅</span> Twój Najbliższy Cel / Start
                  </span>
                  <span className="text-[10px] text-emerald-400 font-semibold">
                    Otwórz kalendarz ↗
                  </span>
                </div>

                {nextCompetition ? (
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-bold text-white text-xs md:text-sm truncate">
                        {nextCompetition.name}
                      </h3>
                      <span className="text-xs font-mono font-bold text-emerald-400 shrink-0">
                        {daysToComp !== null ? `${daysToComp} dni` : ""}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-neutral-400">
                      <span>📅 {nextCompetition.date}</span>
                      {nextCompetition.location && <span>📍 {nextCompetition.location}</span>}
                    </div>

                    <div className="pt-0.5">
                      <span className="text-emerald-300 font-bold text-[10px] bg-emerald-950 border border-emerald-800/80 px-2 py-0.5 rounded-md inline-block">
                        ⚡ {calculatedPhase}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-neutral-400 py-1">
                    Brak własnych celów. Kliknij, aby otworzyć kalendarz i dodać cel lub podejrzeć plany ekipy.
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="relative z-30 flex flex-wrap items-center justify-between gap-2 pt-2">
            {currentUser ? (
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={() => {
                    setEditingExerciseId(null);
                    const baseCat =
                      activeCategory === "Własne treningi" || activeCategory === "Wyzwania"
                        ? "Tricking"
                        : activeCategory;
                    setFormData({
                      title: "",
                      category: baseCat,
                      subcategory: SUBCATEGORIES_CONFIG[baseCat]?.[1] || "",
                      equipment: EQUIPMENT_LIST[1],
                      difficulty: baseCat === "Tricking" ? "Lvl 1: Fundamenty" : STANDARD_DIFFICULTIES[0],
                      short_description: "",
                      description: "",
                      sources: [""],
                      prerequisite_ids: [],
                    });
                    setIsModalOpen(true);
                  }}
                  className="bg-emerald-500 hover:bg-emerald-400 text-black font-bold px-3 py-2 rounded-xl text-xs transition-all shadow-md active:scale-95 flex-1 sm:flex-none text-center"
                >
                  + Dodaj
                </button>

                <div className="relative inline-block flex-1 sm:flex-none" ref={workoutDropdownRef} id="tour-workouts-btn">
                  <button
                    type="button"
                    onClick={() => setIsWorkoutDropdownOpen((prev) => !prev)}
                    className="w-full bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-700 px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <span>🏋️ Treningi</span>
                    <span className="text-[10px] text-emerald-400 font-bold">▾</span>
                  </button>

                  {isWorkoutDropdownOpen && (
                    <div className="absolute left-0 bottom-full mb-2 w-52 bg-neutral-900 border border-neutral-700 rounded-2xl p-2 shadow-2xl z-50 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsWorkoutDropdownOpen(false);
                          setIsWorkoutModalOpen(true);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-neutral-200 hover:bg-neutral-800 hover:text-emerald-400 transition-colors flex items-center gap-2"
                      >
                        <span>✨</span>
                        <span>Stwórz Trening</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsWorkoutDropdownOpen(false);
                          setIsImportModalOpen(true);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-neutral-200 hover:bg-neutral-800 hover:text-emerald-400 transition-colors flex items-center gap-2 border-t border-neutral-800/80 pt-1.5"
                      >
                        <span>📥</span>
                        <span>Importuj Kodem</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => {
                    setSelectedCalendarDate(null);
                    setIsCompManagerOpen(true);
                  }}
                  className="bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-700 px-3 py-2 rounded-xl text-xs font-semibold flex-1 sm:flex-none text-center"
                >
                  📅 Kalendarz
                </button>

                <button
                  onClick={() => {
                    setActiveCategory("Wyzwania");
                    setIsExerciseDropdownOpen(false);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold flex-1 sm:flex-none text-center transition-all border ${
                    activeCategory === "Wyzwania"
                      ? "bg-amber-500 text-black border-amber-400 font-extrabold"
                      : "bg-neutral-900 hover:bg-neutral-800 text-amber-300 border-amber-500/40"
                  }`}
                >
                  🔥 Wyzwania ({challenges.length})
                </button>
              </div>
            ) : (
              <div />
            )}

            <div className="hidden sm:flex items-center gap-1.5 opacity-60 ml-auto">
              {heroImages.map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    i === currentHeroIdx ? "w-5 bg-emerald-400" : "w-1.5 bg-neutral-600"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PASEK ZAKŁADEK I WYSZUKIWARKA */}
      <div className="max-w-6xl mx-auto px-4 md:px-8 mt-5 space-y-4">
        <div className="relative z-20 flex flex-wrap items-center gap-2 pb-2 select-none border-b border-neutral-900">
          <div className="relative" ref={exerciseDropdownRef} id="tour-exercise-base">
            <button
              type="button"
              onClick={() => setIsExerciseDropdownOpen((prev) => !prev)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                isExerciseCategoryActive
                  ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20"
                  : "bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800"
              }`}
            >
              <span>📚 Baza</span>
              <span className="text-[10px] opacity-80 font-extrabold">
                {isExerciseCategoryActive ? `(${activeCategory}) ▾` : "▾"}
              </span>
            </button>

            {isExerciseDropdownOpen && (
              <div className="absolute left-0 top-full mt-2 w-48 bg-neutral-900 border border-neutral-700 rounded-2xl p-1.5 shadow-2xl z-50 space-y-1">
                {EXERCISE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat);
                      setActiveSubcategory(SUBCATEGORIES_CONFIG[cat][0]);
                      setActiveEquipment("Wszystki sprzęt");
                      setActiveTrickingLevel("Wszystkie poziomy");
                      setIsExerciseDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      activeCategory === cat
                        ? "bg-emerald-500/20 text-emerald-400 font-bold"
                        : "text-neutral-300 hover:bg-neutral-800"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveCategory("Muzyka");
              setActiveSubcategory(SUBCATEGORIES_CONFIG["Muzyka"][0]);
              setIsExerciseDropdownOpen(false);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeCategory === "Muzyka"
                ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20"
                : "bg-neutral-900 hover:bg-neutral-800 text-neutral-400 border border-neutral-800"
            }`}
          >
            🎵 Muzyka
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveCategory("Dieta");
              setIsExerciseDropdownOpen(false);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeCategory === "Dieta"
                ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20"
                : "bg-neutral-900 hover:bg-neutral-800 text-neutral-400 border border-neutral-800"
            }`}
          >
            🥗 Dieta
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveCategory("Wyzwania");
              setIsExerciseDropdownOpen(false);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeCategory === "Wyzwania"
                ? "bg-amber-500 text-black shadow-md shadow-amber-500/20"
                : "bg-neutral-900 hover:bg-neutral-800 text-amber-300/90 border border-neutral-800"
            }`}
          >
            🔥 Wyzwania
          </button>

          {currentUser && (
            <button
              type="button"
              onClick={() => {
                setActiveCategory("Własne treningi");
                setActiveSubcategory(SUBCATEGORIES_CONFIG["Własne treningi"][0]);
                setIsExerciseDropdownOpen(false);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeCategory === "Własne treningi"
                  ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/20"
                  : "bg-neutral-900 hover:bg-neutral-800 text-neutral-400 border border-neutral-800"
              }`}
            >
              📋 Treningi
            </button>
          )}
        </div>

        {/* WYSZUKIWARKA */}
        {activeCategory !== "Dieta" && (
          <input
            type="text"
            placeholder={
              activeCategory === "Wyzwania"
                ? "Szukaj wyzwania, kombinacji lub autora..."
                : activeCategory === "Siła"
                ? "Szukaj ćwiczenia siłowego, partii mięśniowej lub sprzętu (np. Barbell, Kettlebell)..."
                : activeCategory === "Rozciąganie"
                ? "Szukaj rozciągania lub partii (np. Pigeon, PNF, Biodra, Kostka)..."
                : "Szukaj tricku, ćwiczenia, elementu..."
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs md:text-sm focus:outline-none focus:border-emerald-500 transition-colors"
          />
        )}

        {/* PODKATEGORIE I FILTR SPRZĘTU */}
        {activeCategory !== "Własne treningi" &&
          activeCategory !== "Dieta" &&
          activeCategory !== "Wyzwania" && (
            <div className="space-y-2 select-none">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {SUBCATEGORIES_CONFIG[activeCategory]?.map((sub) => (
                  <button
                    key={sub}
                    onClick={() => setActiveSubcategory(sub)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all shrink-0 ${
                      activeSubcategory === sub
                        ? "bg-neutral-200 text-neutral-950 font-bold"
                        : "bg-neutral-900/80 text-neutral-400 border border-neutral-800"
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>

              {activeCategory === "Siła" && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {EQUIPMENT_LIST.map((eq) => (
                    <button
                      key={eq}
                      onClick={() => setActiveEquipment(eq)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-all shrink-0 ${
                        activeEquipment === eq
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 font-bold"
                          : "bg-neutral-900/40 text-neutral-500 border border-neutral-900 hover:text-neutral-300"
                      }`}
                    >
                      🏋️ {eq}
                    </button>
                  ))}
                </div>
              )}

              {activeCategory === "Tricking" && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {TRICKING_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      onClick={() => setActiveTrickingLevel(lvl)}
                      className={`px-2 py-1 rounded-md text-[10px] md:text-xs font-medium whitespace-nowrap transition-all shrink-0 ${
                        activeTrickingLevel === lvl
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/50"
                          : "bg-neutral-900/40 text-neutral-500 border border-neutral-900"
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

        {/* SEKCJA WYZWANIA */}
        {activeCategory === "Wyzwania" && (
          <div className="space-y-4 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-950/20 border border-amber-500/30 p-3.5 rounded-2xl">
              <div className="text-left">
                <h2 className="text-sm font-extrabold text-amber-300 flex items-center gap-1.5">
                  <span>🔥</span> Wyzwania Ekipy ({filteredChallenges.length})
                </h2>
                <p className="text-[11px] text-neutral-400">
                  Zaproponowane kombinacje tricków oraz trudne ćwiczenia z wideo pokazowym.
                </p>
              </div>
              {currentUser && (
                <button
                  onClick={() => {
                    setChallengeSearchTerm("");
                    setChallengeFile(null);
                    setChallengeUploadMode("file");
                    setIsChallengeModalOpen(true);
                  }}
                  className="bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs px-3.5 py-2 rounded-xl shadow-md transition-all active:scale-95"
                >
                  + Zaproponuj Wyzwanie
                </button>
              )}
            </div>

            {filteredChallenges.length === 0 ? (
              <div className="text-center py-14 text-neutral-500 text-xs border border-neutral-900 rounded-3xl space-y-2">
                <p className="text-neutral-300 font-semibold text-sm">Brak aktywnych wyzwań.</p>
                <p>Dodaj pierwsze combo lub trudne ćwiczenie z filmikiem pokazowym!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredChallenges.map((ch) => {
                  const canDelete =
                    currentUser?.role === "coach" ||
                    currentUser?.username.trim().toLowerCase() ===
                      ch.created_by.trim().toLowerCase();

                  return (
                    <div
                      key={ch.id}
                      className="bg-neutral-900/70 border border-amber-500/30 rounded-3xl p-4 space-y-3 text-left flex flex-col justify-between shadow-xl"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                            🔥 {ch.difficulty}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-neutral-400">
                              Autor: <strong className="text-emerald-400">{ch.created_by}</strong>
                            </span>
                            {canDelete && (
                              <button
                                onClick={() => handleDeleteChallenge(ch)}
                                className="text-xs text-neutral-500 hover:text-red-400 px-1.5 py-0.5 bg-neutral-950 border border-neutral-800 rounded-lg"
                              >
                                🗑️
                              </button>
                            )}
                          </div>
                        </div>

                        <h3 className="text-base md:text-lg font-black text-white">{ch.title}</h3>

                        {ch.exercise_sequence && ch.exercise_sequence.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 bg-neutral-950/80 border border-neutral-800 p-2.5 rounded-xl">
                            {ch.exercise_sequence.map((step, idx) => (
                              <React.Fragment key={`${step.id}-${idx}`}>
                                <Link
                                  href={`/exercise/${step.id}`}
                                  className="text-[11px] font-bold bg-neutral-900 hover:border-emerald-500/50 border border-neutral-700 text-emerald-300 px-2 py-0.5 rounded-lg"
                                >
                                  {step.title}
                                </Link>
                                {idx < ch.exercise_sequence.length - 1 && (
                                  <span className="text-amber-400 font-bold text-xs">➔</span>
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        )}

                        {ch.description && (
                          <p className="text-xs text-neutral-300 leading-relaxed">
                            {ch.description}
                          </p>
                        )}

                        {ch.video_url && (
                          <div className="rounded-2xl overflow-hidden border border-neutral-800 bg-black">
                            {isDirectVideoUrl(ch.video_url) ? (
                              <video
                                src={ch.video_url}
                                controls
                                playsInline
                                preload="metadata"
                                className="w-full max-h-[300px] object-contain mx-auto"
                              />
                            ) : (
                              <div className="aspect-video">
                                <iframe
                                  src={ch.video_url}
                                  className="w-full h-full"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-neutral-800/80 flex justify-end">
                        <button
                          onClick={() => router.push("/timeline")}
                          className="bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs px-3.5 py-2 rounded-xl transition-all"
                        >
                          🎬 Wrzuć swoją próbę na Timeline →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SEKCJA DIETA: WORK IN PROGRESS */}
        {activeCategory === "Dieta" && (
          <div className="py-16 px-4 text-center border border-neutral-800/80 bg-neutral-900/40 rounded-3xl space-y-3 my-4">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-2xl">
              🚧
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400 bg-amber-950/50 border border-amber-800/60 px-2.5 py-0.5 rounded-full">
                Moduł w budowie
              </span>
              <h2 className="text-xl md:text-2xl font-black text-white pt-1">
                Work in Progress
              </h2>
            </div>
            <p className="text-neutral-400 text-xs md:text-sm max-w-md mx-auto leading-relaxed">
              Sekcja żywienia, nawodnienia, elektrolitów i regeneracji około-treningowej jest obecnie w przygotowaniu. Wkrótce pojawią się tu konkretne wskazówki pod obciążenia akrobatyczne.
            </p>
          </div>
        )}

        {/* WŁASNE TRENINGI */}
        {activeCategory === "Własne treningi" && currentUser && (
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-neutral-900/40 border border-neutral-800/80 p-3 rounded-xl">
              <span className="text-xs text-neutral-400 font-medium">
                Twoje jednostki ({visibleWorkouts.length})
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsWorkoutModalOpen(true)}
                  className="bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs px-3 py-1.5 rounded-lg transition-all"
                >
                  + Stwórz
                </button>
                <button
                  onClick={() => setIsImportModalOpen(true)}
                  className="bg-neutral-900 hover:bg-neutral-800 text-emerald-400 border border-emerald-500/40 text-xs px-3 py-1.5 rounded-lg transition-all font-semibold"
                >
                  📥 Importuj
                </button>
              </div>
            </div>

            {visibleWorkouts.length === 0 ? (
              <div className="text-center py-12 text-neutral-500 text-xs border border-neutral-900 rounded-2xl">
                Brak zapisanych treningów.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleWorkouts.map((wo) => {
                  const includedExercises = exercises.filter((ex) =>
                    wo.exercise_ids?.includes(ex.id)
                  );
                  return (
                    <div
                      key={wo.id}
                      className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-4 space-y-3 text-left"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-emerald-950/60 text-emerald-300 border border-emerald-800">
                          {wo.level}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleCopyShareCode(wo.id, wo.title)}
                            className="text-xs text-neutral-400 hover:text-emerald-400 px-2 py-0.5 bg-neutral-950 border border-neutral-800 rounded-md"
                          >
                            🔗 Kod
                          </button>
                          <button
                            onClick={() => handleDeleteWorkout(wo.id, wo.title)}
                            className="text-xs text-red-400 px-2 py-0.5 bg-red-950/40 border border-red-900/50 rounded-md"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-white mb-0.5">{wo.title}</h3>
                        <p className="text-xs text-neutral-400 leading-relaxed">{wo.description}</p>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setActiveSessionWorkout(wo)}
                          className="bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs py-2 rounded-xl text-center"
                        >
                          ▶ Odpal na Sali
                        </button>
                        <button
                          onClick={() => handlePublishWorkoutToTimeline(wo, "45 min")}
                          className="bg-neutral-950 hover:bg-neutral-800 border border-neutral-700/80 text-emerald-400 text-xs py-2 rounded-xl text-center font-semibold"
                        >
                          🏆 Timeline
                        </button>
                      </div>

                      <div className="space-y-1.5 border-t border-neutral-800/80 pt-2 text-xs">
                        <p className="text-[11px] font-semibold text-neutral-400">
                          Ćwiczenia ({includedExercises.length}):
                        </p>
                        {includedExercises.map((ex, i) => (
                          <div
                            key={ex.id}
                            className="flex items-center justify-between p-1.5 bg-neutral-950 rounded-lg text-xs"
                          >
                            <span className="text-neutral-300 truncate max-w-[200px]">
                              {i + 1}. {ex.title}
                            </span>
                            <Link href={`/exercise/${ex.id}`} className="text-emerald-400 text-[11px] shrink-0">
                              Metodyka →
                            </Link>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* LISTA ĆWICZEŃ W BAZIE */}
        {activeCategory !== "Własne treningi" &&
          activeCategory !== "Dieta" &&
          activeCategory !== "Wyzwania" &&
          (loading ? (
            <div className="text-center py-12 text-neutral-500 text-xs animate-pulse">
              Ładowanie bazy...
            </div>
          ) : filteredList.length === 0 ? (
            <div className="text-center py-12 text-neutral-500 text-xs border border-neutral-900 rounded-2xl">
              Brak elementów w tej kategorii.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
              {filteredList.map((item) => {
                const isExpanded = !!expandedCardIds[item.id];
                const primaryMedia = (item.sources && item.sources[0]) || item.video_url || "";
                const isSpotify = primaryMedia.includes("spotify.com");
                const isMastered = masteredSkillIds.includes(item.id);

                return (
                  <div
                    key={item.id}
                    onClick={() => toggleExpand(item.id)}
                    className={`border rounded-2xl p-4 transition-all duration-300 select-none cursor-pointer flex flex-col justify-between text-left ${
                      isMastered
                        ? "bg-emerald-950/20 border-emerald-500/60 shadow-md"
                        : isExpanded
                        ? "bg-neutral-900/90 border-neutral-700"
                        : "bg-neutral-900/60 border-neutral-800 hover:border-neutral-700"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5 mb-2">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-neutral-800 text-emerald-400 border border-neutral-700 truncate max-w-[175px]">
                          {item.subcategory || item.category}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-neutral-400 truncate max-w-[100px]">
                            {item.difficulty}
                          </span>
                          <span className={`text-[10px] text-neutral-500 transition-transform ${isExpanded ? "rotate-180" : ""}`}>
                            ▼
                          </span>
                        </div>
                      </div>

                      {item.equipment && item.category === "Siła" && (
                        <div className="mb-2">
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-neutral-950 text-amber-300/90 border border-neutral-800 inline-block">
                            🏋️ {item.equipment}
                          </span>
                        </div>
                      )}

                      <div className="flex items-start justify-between gap-2">
                        <h3 className={`text-base font-bold ${isMastered ? "text-emerald-300" : "text-white"}`}>
                          {item.title}
                        </h3>

                        {currentUser && item.category !== "Muzyka" && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleMasteredSkill(item.id);
                            }}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border shrink-0 ${
                              isMastered
                                ? "bg-emerald-500 text-black border-emerald-400"
                                : "bg-neutral-950/80 text-neutral-400 border-neutral-700"
                            }`}
                          >
                            {isMastered ? "✓ Umiem" : "+ Umiem"}
                          </button>
                        )}
                      </div>
                    </div>

                    <div
                      className={`grid transition-all duration-300 ease-in-out ${
                        isExpanded
                          ? "grid-rows-[1fr] opacity-100 mt-3 pt-2.5 border-t border-neutral-800/80"
                          : "grid-rows-[0fr] opacity-0 mt-0 pt-0 border-transparent"
                      }`}
                    >
                      <div className="overflow-hidden space-y-3">
                        <p className="text-neutral-400 text-xs leading-relaxed">
                          {item.short_description || "Brak opisu."}
                        </p>

                        {isSpotify && primaryMedia && (
                          <div className="mt-2 rounded-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
                            <iframe
                              src={primaryMedia}
                              width="100%"
                              height="80"
                              allow="autoplay; clipboard-write; encrypted-media; fullscreen"
                              loading="lazy"
                            />
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-1">
                          {currentUser?.role === "coach" ? (
                            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingExerciseId(item.id);
                                  const exSources = item.sources && item.sources.length > 0 ? item.sources : (item.video_url ? [item.video_url] : [""]);
                                  setFormData({
                                    title: item.title,
                                    category: item.category,
                                    subcategory: item.subcategory || SUBCATEGORIES_CONFIG[item.category][1] || "",
                                    equipment: item.equipment || EQUIPMENT_LIST[1],
                                    difficulty: item.difficulty,
                                    short_description: item.short_description || "",
                                    description: item.description || "",
                                    sources: exSources,
                                    prerequisite_ids: item.prerequisite_ids || [],
                                  });
                                  setIsModalOpen(true);
                                }}
                                className="text-xs bg-neutral-800 text-neutral-300 px-2 py-1 rounded-lg border border-neutral-700"
                              >
                                ✏️ Edytuj
                              </button>
                              <button
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  if (!confirm(`Usunąć ${item.title}?`)) return;
                                  const { error } = await supabase.from("exercises").delete().eq("id", item.id);
                                  if (!error) setExercises((p) => p.filter((x) => x.id !== item.id));
                                }}
                                className="text-xs bg-red-950/40 text-red-400 px-2 py-1 rounded-lg border border-red-900/50"
                              >
                                🗑️
                              </button>
                            </div>
                          ) : (
                            <div />
                          )}

                          {!isSpotify && (
                            <div onClick={(e) => e.stopPropagation()} className="ml-auto">
                              <Link
                                href={`/exercise/${item.id}`}
                                className="inline-flex items-center gap-1 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs px-3.5 py-1.5 rounded-xl shadow-md active:scale-95"
                              >
                                <span>Naucz się</span>
                                <span>→</span>
                              </Link>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
      </div>

      {/* MODAL KALENDARZA CELÓW I STARTÓW */}
      {isCompManagerOpen && (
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
                  setIsCompManagerOpen(false);
                  setEditingCompId(null);
                  setCompForm({ name: "", date: "", location: "" });
                  setSelectedCalendarDate(null);
                }}
                className="text-neutral-400 hover:text-white text-xs bg-neutral-950 border border-neutral-800 px-2.5 py-1 rounded-xl"
              >
                ✕ Zamknij
              </button>
            </div>

            {/* PRZEŁĄCZNIK WIDOKU KALENDARZA: EKIPA VS MOJE */}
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

              {/* NAWIGACJA PO MIESIĄCACH */}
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

            {/* SIATKA MIESIĘCZNA KALENDARZA */}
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
                      currentUser &&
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

            {/* FORMULARZ DODAWANIA WŁASNEGO CELU / WYDARZENIA (DLA KAŻDEGO ZALOGOWANEGO) */}
            {currentUser && (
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
            )}

            {/* LISTA CELÓW W WYBRANYM WIDOKU / DNIU */}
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

              {(selectedCalendarDate
                ? calendarEvents.filter((c) => c.date === selectedCalendarDate)
                : calendarEvents
              ).length === 0 ? (
                <div className="text-center py-6 text-neutral-500 text-xs border border-neutral-800/80 rounded-2xl">
                  Brak zaplanowanych celów w tym widoku.
                </div>
              ) : (
                (selectedCalendarDate
                  ? calendarEvents.filter((c) => c.date === selectedCalendarDate)
                  : calendarEvents
                ).map((comp) => {
                  const isMine =
                    !!currentUser &&
                    comp.owner_username?.trim().toLowerCase() ===
                      currentUser.username.trim().toLowerCase();
                  const canEdit = isMine || currentUser?.role === "coach";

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
                            ⚡ {calculateCompetitionPhase(comp.date)}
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
      )}

      {/* MODAL DODAWANIA WYZWANIA */}
      {isChallengeModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3.5 z-50">
          <div className="bg-neutral-900 border border-amber-500/40 rounded-3xl p-5 w-full max-w-lg shadow-2xl max-h-[92vh] overflow-y-auto space-y-3.5 text-left">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
              <h2 className="text-base font-bold text-amber-300">🔥 Zaproponuj Nowe Wyzwanie</h2>
              <button
                onClick={() => !savingChallenge && setIsChallengeModalOpen(false)}
                className="text-neutral-400 hover:text-white text-xs px-2"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveChallenge} className="space-y-3 text-xs">
              <div>
                <label className="text-neutral-400 block mb-1 font-semibold">Nazwa wyzwania *</label>
                <input
                  type="text"
                  required
                  placeholder="np. Hook + TD Raiz -> Cork Challenge"
                  value={challengeForm.title}
                  onChange={(e) => setChallengeForm({ ...challengeForm, title: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="border border-neutral-800 bg-neutral-950/70 p-3 rounded-2xl space-y-2">
                <label className="text-amber-300 font-bold block">
                  1. Elementy wyzwania po kolei ({challengeForm.sequence.length})
                </label>

                {challengeForm.sequence.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pb-1">
                    {challengeForm.sequence.map((item, idx) => (
                      <div
                        key={`${item.id}-${idx}`}
                        className="inline-flex items-center gap-1 bg-amber-500/20 border border-amber-500/50 text-amber-200 px-2 py-1 rounded-lg text-[11px] font-bold"
                      >
                        <span>{idx + 1}. {item.title}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setChallengeForm((prev) => ({
                              ...prev,
                              sequence: prev.sequence.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-red-400 hover:text-red-300 ml-1"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <input
                  type="text"
                  placeholder="🔍 Szukaj tricku lub ćwiczenia do dodania..."
                  value={challengeSearchTerm}
                  onChange={(e) => setChallengeSearchTerm(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                />

                <div className="max-h-28 overflow-y-auto space-y-1">
                  {exercises
                    .filter(
                      (ex) =>
                        EXERCISE_CATEGORIES.includes(ex.category) &&
                        ex.title.toLowerCase().includes(challengeSearchTerm.toLowerCase())
                    )
                    .slice(0, 30)
                    .map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() =>
                          setChallengeForm((prev) => ({
                            ...prev,
                            sequence: [...prev.sequence, { id: ex.id, title: ex.title }],
                          }))
                        }
                        className="w-full text-left p-1.5 rounded-lg hover:bg-neutral-900 text-neutral-300 text-[11px] flex items-center justify-between"
                      >
                        <span>+ {ex.title}</span>
                        <span className="text-[10px] text-neutral-500">{ex.category}</span>
                      </button>
                    ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-neutral-400 font-semibold">2. Wideo pokazowe *</label>
                  <div className="flex bg-neutral-950 border border-neutral-800 rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() => setChallengeUploadMode("file")}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        challengeUploadMode === "file" ? "bg-amber-500 text-black" : "text-neutral-400"
                      }`}
                    >
                      📁 Plik wideo
                    </button>
                    <button
                      type="button"
                      onClick={() => setChallengeUploadMode("link")}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        challengeUploadMode === "link" ? "bg-amber-500 text-black" : "text-neutral-400"
                      }`}
                    >
                      🔗 Link YT/Drive
                    </button>
                  </div>
                </div>

                {challengeUploadMode === "file" ? (
                  <label className="flex flex-col items-center justify-center w-full border-2 border-dashed border-neutral-700 hover:border-amber-500/60 bg-neutral-950/80 rounded-2xl p-3.5 cursor-pointer text-center">
                    {challengeFile ? (
                      <span className="text-amber-300 font-bold text-xs truncate max-w-[260px]">
                        📹 {challengeFile.name} ({(challengeFile.size / (1024 * 1024)).toFixed(1)} MB)
                      </span>
                    ) : (
                      <div className="space-y-0.5">
                        <span className="text-neutral-300 text-xs font-semibold block">
                          Kliknij, aby wybrać wideo pokazowe z urządzenia
                        </span>
                        <span className="text-[10px] text-neutral-500 block">
                          Do {MAX_CLOUDINARY_VIDEO_MB} MB (auto-kompresja Cloudinary)
                        </span>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="video/*"
                      onChange={handleChallengeFileChange}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <input
                    type="url"
                    placeholder="https://youtube.com/... lub Google Drive"
                    value={challengeForm.video_url}
                    onChange={(e) => setChallengeForm({ ...challengeForm, video_url: e.target.value })}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                )}
              </div>

              <div>
                <label className="text-neutral-400 block mb-1 font-semibold">Zasady / Opis wyzwania</label>
                <textarea
                  rows={2}
                  placeholder="np. Czyste lądowanie bez podparcia, pełny swing między elementami..."
                  value={challengeForm.description}
                  onChange={(e) => setChallengeForm({ ...challengeForm, description: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              {challengeUploadStatus && (
                <div className="bg-amber-950/50 border border-amber-500/40 text-amber-300 text-[11px] font-semibold px-3 py-2 rounded-xl animate-pulse text-center">
                  ⏳ {challengeUploadStatus}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-neutral-800">
                <button
                  type="button"
                  disabled={savingChallenge}
                  onClick={() => setIsChallengeModalOpen(false)}
                  className="px-3 py-1.5 text-neutral-400"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={savingChallenge}
                  className="bg-amber-500 hover:bg-amber-400 text-black font-extrabold px-4 py-1.5 rounded-xl"
                >
                  {savingChallenge ? "Publikowanie..." : "Opublikuj Wyzwanie"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL REKOMENDACJI ASYSTENTA */}
      {showRecommendationModal && recommendedSkill && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3.5 z-50">
          <div className="bg-neutral-900 border border-emerald-500/50 rounded-3xl p-5 w-full max-w-sm shadow-2xl space-y-3 text-left">
            <span className="text-[10px] uppercase font-bold tracking-widest bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full">
              Rekomendacja z Drzewka
            </span>
            <h2 className="text-xl font-black text-white">{recommendedSkill.title}</h2>
            <p className="text-xs text-neutral-300 leading-relaxed">
              {recommendedSkill.short_description}
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-800">
              <button
                onClick={() => setShowRecommendationModal(false)}
                className="px-3 py-1.5 bg-neutral-800 text-xs rounded-xl"
              >
                Zamknij
              </button>
              <Link
                href={`/exercise/${recommendedSkill.id}`}
                className="bg-emerald-500 text-black font-bold text-xs px-4 py-1.5 rounded-xl"
              >
                Metodyka →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* TRYB SALI - MOBILNY */}
      {activeSessionWorkout && (
        <div className="fixed inset-0 bg-neutral-950 z-50 p-4 flex flex-col justify-between overflow-y-auto text-left">
          <div className="max-w-md w-full mx-auto space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div>
                <span className="text-[9px] uppercase font-bold tracking-widest bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-2 py-0.5 rounded-full">
                  Tryb Sali (W Toku)
                </span>
                <h2 className="text-lg font-black text-white mt-0.5">{activeSessionWorkout.title}</h2>
              </div>
              <button
                onClick={() => setActiveSessionWorkout(null)}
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
                  {formatTimerDigits(sessionElapsedTime)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-neutral-500 uppercase block">
                  Przerwa:
                </span>
                {restTimerSeconds !== null ? (
                  <span className="text-2xl font-black font-mono text-amber-400 animate-pulse">
                    {formatTimerDigits(restTimerSeconds)}
                  </span>
                ) : (
                  <div className="flex gap-1 pt-1">
                    {[30, 60, 90].map((s) => (
                      <button
                        key={s}
                        onClick={() => handleStartRest(s)}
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
              {activeSessionWorkout.exercise_ids.map((exId, idx) => {
                const ex = exercises.find((e) => e.id === exId);
                if (!ex) return null;
                const isChecked = sessionCompletedIds.includes(ex.id);

                return (
                  <div
                    key={ex.id}
                    onClick={() => toggleSessionExerciseCheck(ex.id)}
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
              onClick={() => handlePublishWorkoutToTimeline(activeSessionWorkout, formatTimerDigits(sessionElapsedTime))}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs py-2.5 rounded-xl shadow-lg mt-4"
            >
              Zakończ & Wrzuć na Timeline 🏆
            </button>
          </div>
        </div>
      )}

      {/* MODAL IMPORTU */}
      {isImportModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3.5 z-50">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 w-full max-w-sm shadow-2xl space-y-3 text-left">
            <h2 className="text-base font-bold text-white">📥 Importuj Trening</h2>
            <form onSubmit={handleImportWorkout} className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Wklej kod treningu (UUID)..."
                value={importCode}
                onChange={(e) => setImportCode(e.target.value)}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(false)}
                  className="px-3 py-1 text-neutral-400"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="bg-emerald-500 text-black font-bold px-4 py-1.5 rounded-xl"
                >
                  Zapisz
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL LOGOWANIA */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3.5 z-50">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 w-full max-w-sm shadow-2xl space-y-3.5 text-left">
            <h2 className="text-base font-bold text-white">
              {authMode === "login" ? "🔐 Zaloguj się" : "📝 Rejestracja"}
            </h2>
            <form onSubmit={handleAuthSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-neutral-400 block mb-1">Nick *</label>
                <input
                  type="text"
                  required
                  placeholder="Twój Nick..."
                  value={authUsername}
                  onChange={(e) => setAuthUsername(e.target.value)}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-neutral-400 block mb-1">
                  {authIsCoach ? "PIN Trenera *" : "Hasło *"}
                </label>
                <input
                  type="password"
                  required
                  placeholder="Hasło..."
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              {authMode === "register" && (
                <div>
                  <label className="text-emerald-400 block mb-1 font-semibold">
                    Kod Drużyny (Kawashi) *
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Wpisz kod drużyny..."
                    value={authTeamCode}
                    onChange={(e) => setAuthTeamCode(e.target.value)}
                    className="w-full bg-neutral-950 border border-emerald-500/40 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              <div className="flex items-center gap-2 pt-0.5">
                <input
                  type="checkbox"
                  id="authCoachMobile"
                  checked={authIsCoach}
                  onChange={(e) => setAuthIsCoach(e.target.checked)}
                  className="rounded border-neutral-800 bg-neutral-950 text-emerald-500"
                />
                <label htmlFor="authCoachMobile" className="text-neutral-300">
                  Trener / Admin
                </label>
              </div>

              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode(authMode === "login" ? "register" : "login");
                    setAuthPassword("");
                    setAuthTeamCode("");
                  }}
                  className="text-emerald-400 underline text-xs"
                >
                  {authMode === "login" ? "Stwórz konto" : "Mam konto"}
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAuthModalOpen(false)}
                    className="px-2 py-1 text-neutral-400"
                  >
                    Anuluj
                  </button>
                  <button
                    type="submit"
                    className="bg-emerald-500 text-black font-bold px-4 py-1.5 rounded-xl"
                  >
                    {authMode === "login" ? "Wejdź" : "Załóż"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DODAWANIA ELEMENTU BAZY */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3.5 z-50">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 w-full max-w-lg shadow-2xl max-h-[92vh] overflow-y-auto space-y-3.5 text-left">
            <h2 className="text-base font-bold text-white">
              {editingExerciseId ? "✏️ Edytuj Pozycję" : "+ Dodaj do Bazy"}
            </h2>

            <form onSubmit={handleSaveExercise} className="space-y-3 text-xs">
              <div>
                <label className="text-neutral-400 block mb-1">Nazwa *</label>
                <input
                  type="text"
                  required
                  placeholder="np. Cheat 720, Barbell Back Squat lub Couch Stretch..."
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-neutral-400 block mb-1">Kategoria</label>
                  <select
                    value={formData.category}
                    onChange={(e) => {
                      const newCat = e.target.value;
                      setFormData({
                        ...formData,
                        category: newCat,
                        subcategory: SUBCATEGORIES_CONFIG[newCat][1] || "",
                        difficulty: newCat === "Tricking" ? "Lvl 1: Fundamenty" : STANDARD_DIFFICULTIES[0],
                      });
                    }}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-2 py-1.5 text-xs"
                  >
                    {[...EXERCISE_CATEGORIES, "Muzyka"].map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-neutral-400 block mb-1">
                    {formData.category === "Siła"
                      ? "Partia mięśniowa (12)"
                      : formData.category === "Rozciąganie"
                      ? "Obszar anatomiczny"
                      : "Podkategoria"}
                  </label>
                  <select
                    value={formData.subcategory}
                    onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-2 py-1.5 text-xs"
                  >
                    {SUBCATEGORIES_CONFIG[formData.category]
                      ?.filter((s) => !s.startsWith("Wszystkie"))
                      .map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {formData.category === "Siła" && (
                <div>
                  <label className="text-amber-300 block mb-1 font-medium">
                    🏋️ Wymagany sprzęt (12 kategorii)
                  </label>
                  <select
                    value={formData.equipment}
                    onChange={(e) => setFormData({ ...formData, equipment: e.target.value })}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-2 py-1.5 text-xs"
                  >
                    {EQUIPMENT_LIST.filter((eq) => eq !== "Wszystki sprzęt").map((eq) => (
                      <option key={eq} value={eq}>
                        {eq}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {formData.category !== "Muzyka" && (
                <div>
                  <label className="text-neutral-400 block mb-1">Poziom</label>
                  <select
                    value={formData.difficulty}
                    onChange={(e) => setFormData({ ...formData, difficulty: e.target.value })}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-2 py-1.5 text-xs"
                  >
                    {(formData.category === "Tricking"
                      ? TRICKING_LEVELS.filter((l) => !l.startsWith("Wszystkie"))
                      : STANDARD_DIFFICULTIES
                    ).map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-emerald-400 block mb-1 font-medium">Krótki opis *</label>
                <input
                  type="text"
                  required
                  placeholder="Krótki opis na kafelek..."
                  value={formData.short_description}
                  onChange={(e) => setFormData({ ...formData, short_description: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              {formData.category !== "Muzyka" && (
                <div>
                  <label className="text-neutral-400 block mb-1">Metodyka / Technika</label>
                  <textarea
                    rows={3}
                    placeholder="POZYCJA WYJŚCIOWA: ... WYKONANIE: ... WSKAZÓWKI: ..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              {formData.category !== "Muzyka" && (
                <div className="border border-neutral-800 bg-neutral-950/70 p-3 rounded-xl space-y-2">
                  <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider block">
                    🌳 Wymagane fundamenty ({formData.prerequisite_ids.length})
                  </span>
                  <input
                    type="text"
                    placeholder="Szukaj elementu bazowego..."
                    value={formPrereqSearch}
                    onChange={(e) => setFormPrereqSearch(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-1 text-xs text-white"
                  />
                  <div className="max-h-24 overflow-y-auto space-y-1">
                    {exercises
                      .filter(
                        (ex) =>
                          ex.id !== editingExerciseId &&
                          ex.title.toLowerCase().includes(formPrereqSearch.toLowerCase())
                      )
                      .map((ex) => {
                        const isSelected = formData.prerequisite_ids.includes(ex.id);
                        return (
                          <div
                            key={ex.id}
                            onClick={() => {
                              setFormData((prev) => ({
                                ...prev,
                                prerequisite_ids: isSelected
                                  ? prev.prerequisite_ids.filter((x) => x !== ex.id)
                                  : [...prev.prerequisite_ids, ex.id],
                              }));
                            }}
                            className={`p-1.5 rounded-lg text-[11px] flex items-center justify-between cursor-pointer ${
                              isSelected
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                : "hover:bg-neutral-900 text-neutral-400"
                            }`}
                          >
                            <span>{ex.title}</span>
                            <span className="text-[10px] text-neutral-500">{ex.difficulty}</span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-emerald-400 font-medium">Link do Wideo</label>
                  {formData.category !== "Muzyka" && (
                    <button
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, sources: [...p.sources, ""] }))}
                      className="text-[11px] text-emerald-400 hover:underline"
                    >
                      + Następny link
                    </button>
                  )}
                </div>
                {formData.sources.map((s, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder={`Link #${idx + 1}`}
                      value={s}
                      onChange={(e) => {
                        const newS = [...formData.sources];
                        newS[idx] = e.target.value;
                        setFormData({ ...formData, sources: newS });
                      }}
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
                    />
                    {formData.sources.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setFormData((p) => ({ ...p, sources: p.sources.filter((_, i) => i !== idx) }))}
                        className="text-red-400 px-1"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 text-neutral-400"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="bg-emerald-500 text-black font-bold px-4 py-1.5 rounded-xl"
                >
                  {editingExerciseId ? "Zapisz" : "Dodaj"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* KREATOR TRENINGU */}
      {isWorkoutModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3.5 z-50">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 w-full max-w-lg shadow-2xl max-h-[92vh] overflow-y-auto space-y-3.5 text-left">
            <h2 className="text-base font-bold text-white">🏋️ Nowy Trening</h2>
            <form onSubmit={handleSaveStructuredWorkout} className="space-y-3 text-xs">
              <div>
                <label className="text-neutral-400 block mb-1">Nazwa *</label>
                <input
                  type="text"
                  required
                  placeholder="np. Trening Mocy + Cork..."
                  value={workoutForm.title}
                  onChange={(e) => setWorkoutForm({ ...workoutForm, title: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-neutral-400 block mb-1">Opis</label>
                <textarea
                  rows={2}
                  placeholder="Cele jednostki..."
                  value={workoutForm.description}
                  onChange={(e) => setWorkoutForm({ ...workoutForm, description: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              {[
                { label: "🔥 Rozgrzewka", key: "warmup_ids" as const, cat: "Rozciąganie" },
                { label: "⚡ Siła / Plyo", key: "strength_ids" as const, cat: "Siła" },
                { label: "🎯 Tricking", key: "skill_ids" as const, cat: "Tricking" },
                { label: "🧘 Rozciąganie", key: "cooldown_ids" as const, cat: "Rozciąganie" },
              ].map(({ label, key, cat }) => (
                <div key={key} className="border border-neutral-800 bg-neutral-950/60 p-2.5 rounded-xl space-y-1">
                  <span className="text-[11px] font-bold text-neutral-300 block">
                    {label} ({workoutForm[key].length})
                  </span>
                  <div className="max-h-24 overflow-y-auto space-y-1">
                    {exercises
                      .filter((e) => e.category === cat || (cat === "Siła" && e.category === "Plyometria"))
                      .map((ex) => (
                        <div
                          key={ex.id}
                          onClick={() => toggleSelectExercise(key, ex.id)}
                          className={`p-1.5 rounded-lg text-[11px] flex items-center justify-between cursor-pointer ${
                            workoutForm[key].includes(ex.id)
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                              : "hover:bg-neutral-900 text-neutral-400"
                          }`}
                        >
                          <span className="truncate max-w-[230px]">{ex.title}</span>
                          <span className="text-[10px] text-neutral-500 shrink-0">
                            {ex.equipment ? `${ex.subcategory} • ${ex.equipment}` : ex.subcategory}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              ))}

              <div className="flex justify-end gap-2 pt-2 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsWorkoutModalOpen(false)}
                  className="px-3 py-1 text-neutral-400"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="bg-emerald-500 text-black font-bold px-4 py-1.5 rounded-xl"
                >
                  Zapisz
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}