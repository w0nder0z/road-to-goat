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
import {
  Exercise,
  Workout,
  Competition,
  Challenge,
  UserProfile,
} from "@/types/training";
import CalendarModal from "@/components/CalendarModal";
import FeedbackModal from "@/components/FeedbackModal";
import WorkoutBuilderModal from "@/components/WorkoutBuilderModal";
import ActiveSessionOverlay from "@/components/ActiveSessionOverlay";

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

const TOUR_STEPS = [
  {
    targetId: "tour-header",
    title: "Centrum Dowodzenia ROAD TO GOAT",
    desc: "Witaj na platformie! Krótko pokażemy Ci kluczowe funkcje po pierwszym zalogowaniu.",
  },
  {
    targetId: "tour-exercise-base",
    title: "Baza Ćwiczeń & Drzewko Skill Tree 📚",
    desc: "Przeglądaj tricking, siłę, plyo i rozciąganie. Oznaczaj elementy przyciskiem '+ Umiem', aby śledzić postęp.",
  },
  {
    targetId: "tour-workouts-btn",
    title: "Kreator Treningów & Tryb Sali 🏋️",
    desc: "Układaj własne jednostki, odpalaj pusty trening na żywo lub importuj plany od znajomych kodem.",
  },
  {
    targetId: "tour-competition-widget",
    title: "Kalendarz Celów & Startów 📅",
    desc: "Kliknij, aby dodać swój cel lub start i podejrzeć plany reszty ekipy.",
  },
  {
    targetId: "tour-timeline-btn",
    title: "Timeline & Zgłoszenia 🎬",
    desc: "Wrzucaj wideo na Timeline, a jeśli widzisz błąd w opisie lub filmie — zgłoś go przyciskiem Zgłoszenia.",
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
  const [competitions, setCompetitions] = useState<Competition[]>([]);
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

  // Samouczek wyłącznie przy pierwszym logowaniu użytkownika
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
  const [unreadReportsCount, setUnreadReportsCount] = useState(0);

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authTeamCode, setAuthTeamCode] = useState("");
  const [authIsCoach, setAuthIsCoach] = useState(false);

  // Modale wydzielone
  const [isCompManagerOpen, setIsCompManagerOpen] = useState(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [isWorkoutModalOpen, setIsWorkoutModalOpen] = useState(false);
  const [activeSessionWorkout, setActiveSessionWorkout] = useState<Workout | null>(null);

  // Modal Wyzwań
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
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importCode, setImportCode] = useState("");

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

  const checkUnreadBadges = async (user: UserProfile) => {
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

    if (user.role === "coach") {
      const { count } = await supabase
        .from("feedback_reports")
        .select("*", { count: "exact", head: true })
        .eq("status", "Nowe");
      setUnreadReportsCount(count || 0);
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
    const [exRes, woRes, compRes, chRes] = await Promise.all([
      supabase
        .from("exercises")
        .select(
          "id, title, category, subcategory, equipment, difficulty, short_description, description, video_url, sources, prerequisite_ids"
        )
        .order("created_at", { ascending: false }),
      supabase.from("workouts").select("*").order("created_at", { ascending: false }),
      supabase.from("competitions").select("*").order("date", { ascending: true }),
      supabase.from("challenges").select("*").order("created_at", { ascending: false }),
    ]);

    if (exRes.data) setExercises(exRes.data);
    if (woRes.data) setWorkouts(woRes.data);
    if (compRes.data) setCompetitions(compRes.data);
    if (chRes.data) setChallenges(chRes.data);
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
          const user: UserProfile = data.user;
          setCurrentUser(user);
          localStorage.setItem("goat_athlete_profile", JSON.stringify(user));
          checkUnreadBadges(user);
          await fetchMasteredSkills(user.username);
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

  // Samouczek
  const triggerTutorialForFirstLogin = (username: string) => {
    const storageKey = `goat_tutorial_seen_${username.trim().toLowerCase()}`;
    const alreadySeen = localStorage.getItem(storageKey);
    if (!alreadySeen) {
      localStorage.setItem(storageKey, "true");
      setTutorialStep(0);
      setIsTutorialOpen(true);
    }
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
    if (currentUser) {
      localStorage.setItem(
        `goat_tutorial_seen_${currentUser.username.trim().toLowerCase()}`,
        "true"
      );
    }
    setIsTutorialOpen(false);
    setTargetRect(null);
  };

  const toggleMasteredSkill = async (exerciseId: string) => {
    if (!currentUser) {
      alert("Zaloguj się, aby oznaczać opanowane tricki!");
      return;
    }

    const alreadyMastered = masteredSkillIds.includes(exerciseId);
    if (alreadyMastered) {
      const { error } = await supabase
        .from("mastered_skills")
        .delete()
        .eq("username", currentUser.username)
        .eq("exercise_id", exerciseId);
      if (!error) setMasteredSkillIds((prev) => prev.filter((id) => id !== exerciseId));
    } else {
      const { error } = await supabase
        .from("mastered_skills")
        .insert([{ username: currentUser.username, exercise_id: exerciseId }]);
      if (!error) setMasteredSkillIds((prev) => [...prev, exerciseId]);
    }
  };

  const recommendedSkill = useMemo(() => {
    if (!currentUser || exercises.length === 0) return null;
    return (
      exercises.find((ex) => {
        if (ex.category !== "Tricking") return false;
        if (masteredSkillIds.includes(ex.id)) return false;
        if (!ex.prerequisite_ids || ex.prerequisite_ids.length === 0) return true;
        return ex.prerequisite_ids.every((prereqId) =>
          masteredSkillIds.includes(prereqId)
        );
      }) || null
    );
  }, [exercises, masteredSkillIds, currentUser]);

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
    alert(`Skopiowano kod treningu "${title}"!`);
  };

  const handleImportWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importCode.trim() || !currentUser) return;

    const { data: targetWorkout, error } = await supabase
      .from("workouts")
      .select("*")
      .eq("id", importCode.trim())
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
      alert(`Zaimportowano trening od "${payload.original_author}"!`);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNick = authUsername.trim();
    if (!cleanNick || !authPassword) return;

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

      const user: UserProfile = data.user;
      setCurrentUser(user);
      localStorage.setItem("goat_athlete_profile", JSON.stringify(user));
      localStorage.setItem("goat_auth_token", data.token);

      setIsAuthModalOpen(false);
      setAuthUsername("");
      setAuthPassword("");
      setAuthTeamCode("");
      checkUnreadBadges(user);
      await fetchMasteredSkills(user.username);

      // Odpal samouczek wyłącznie przy pierwszym zalogowaniu na tym koncie
      triggerTutorialForFirstLogin(user.username);
    } catch {
      alert("Błąd połączenia z serwerem logowania.");
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignoruj
    }
    setCurrentUser(null);
    setMasteredSkillIds([]);
    setUnreadReportsCount(0);
    localStorage.removeItem("goat_athlete_profile");
    localStorage.removeItem("goat_auth_token");
    setHasNewTimelinePosts(false);
    if (activeCategory === "Własne treningi") setActiveCategory("Tricking");
  };

  const formatUrl = (url: string) => {
    if (!url) return "";
    if (url.includes("youtube.com/watch?v=")) {
      return `https://www.youtube.com/embed/${url.split("v=")[1]?.split("&")[0]}`;
    }
    if (url.includes("youtu.be/")) {
      return `https://www.youtube.com/embed/${url.split("youtu.be/")[1]?.split("?")[0]}`;
    }
    if (url.includes("youtube.com/shorts/")) {
      return `https://www.youtube.com/embed/${url.split("shorts/")[1]?.split("?")[0]}`;
    }
    if (url.includes("drive.google.com/file/d/")) {
      return `https://drive.google.com/file/d/${url.split("/d/")[1]?.split("/")[0]}/preview`;
    }
    if (url.includes("open.spotify.com/playlist/")) {
      const playlistId = url.split("playlist/")[1]?.split("?")[0];
      return `https://open.spotify.com/embed/playlist/${playlistId}?utm_source=generator&theme=0`;
    }
    return url;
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
        setActiveCategory("Wyzwania");
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Wystąpił błąd.");
    } finally {
      setSavingChallenge(false);
      setChallengeUploadStatus("");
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
      description:
        formData.category === "Muzyka"
          ? ""
          : formData.description || formData.short_description,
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

  const handleDeleteWorkout = async (id: string, title: string) => {
    if (!confirm(`Czy na pewno usunąć trening "${title}"?`)) return;
    const { error } = await supabase.from("workouts").delete().eq("id", id);
    if (!error) setWorkouts((prev) => prev.filter((w) => w.id !== id));
  };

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
        if (item.equipment !== activeEquipment) return false;
      }

      if (activeCategory === "Tricking" && activeTrickingLevel !== "Wszystkie poziomy") {
        if (
          !item.difficulty
            ?.toLowerCase()
            .includes(activeTrickingLevel.split(":")[0].toLowerCase())
        ) {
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

      return (a.prerequisite_ids?.length || 0) - (b.prerequisite_ids?.length || 0);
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
                onClick={() => setTutorialStep((prev) => Math.max(0, prev - 1))}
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
                onClick={() =>
                  tutorialStep < TOUR_STEPS.length - 1
                    ? setTutorialStep((prev) => prev + 1)
                    : closeTutorial()
                }
                className="bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs px-4 py-2 rounded-xl transition-all flex items-center gap-1 shadow-md"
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
          {/* GÓRNA NAWIGACJA */}
          <div className="flex flex-wrap items-center justify-end gap-2 w-full">
            {currentUser && (
              <button
                type="button"
                onClick={() => setIsFeedbackModalOpen(true)}
                className="relative flex items-center gap-1.5 bg-neutral-900/90 border border-neutral-700/80 hover:border-amber-500/60 rounded-xl px-3 py-1.5 text-xs font-semibold text-neutral-200 transition-all"
              >
                <span>🐛</span>
                <span>Zgłoszenia</span>
                {currentUser.role === "coach" && unreadReportsCount > 0 && (
                  <span className="bg-red-500 text-white text-[10px] font-black px-1.5 py-0.2 rounded-full">
                    {unreadReportsCount}
                  </span>
                )}
              </button>
            )}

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
                    🎯 Następny krok:{" "}
                    <strong className="text-emerald-300">{recommendedSkill.title}</strong>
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

            {currentUser && (
              <div
                id="tour-competition-widget"
                onClick={() => setIsCompManagerOpen(true)}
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
                      difficulty:
                        baseCat === "Tricking" ? "Lvl 1: Fundamenty" : STANDARD_DIFFICULTIES[0],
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

                <div
                  className="relative inline-block flex-1 sm:flex-none"
                  ref={workoutDropdownRef}
                  id="tour-workouts-btn"
                >
                  <button
                    type="button"
                    onClick={() => setIsWorkoutDropdownOpen((prev) => !prev)}
                    className="w-full bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-700 px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <span>🏋️ Treningi</span>
                    <span className="text-[10px] text-emerald-400 font-bold">▾</span>
                  </button>

                  {isWorkoutDropdownOpen && (
                    <div className="absolute left-0 bottom-full mb-2 w-56 bg-neutral-900 border border-neutral-700 rounded-2xl p-2 shadow-2xl z-50 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsWorkoutDropdownOpen(false);
                          setActiveSessionWorkout({
                            id: "ad-hoc-session",
                            title: `Trening ${new Date().toLocaleDateString("pl-PL")}`,
                            description: "Sesja tworzona na żywo na sali",
                            level: "Średniozaawansowany",
                            exercise_ids: [],
                            author_username: currentUser.username,
                            created_at: new Date().toISOString(),
                          });
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-extrabold text-emerald-400 hover:bg-neutral-800 transition-colors flex items-center gap-2"
                      >
                        <span>⚡</span>
                        <span>Pusty Trening (Na żywo)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsWorkoutDropdownOpen(false);
                          setIsWorkoutModalOpen(true);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-neutral-200 hover:bg-neutral-800 hover:text-emerald-400 transition-colors flex items-center gap-2 border-t border-neutral-800/80 pt-1.5"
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
                  onClick={() => setIsCompManagerOpen(true)}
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
                ? "Szukaj ćwiczenia siłowego, partii mięśniowej lub sprzętu..."
                : activeCategory === "Rozciąganie"
                ? "Szukaj rozciągania lub partii (np. Pigeon, PNF, Biodra)..."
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
                                onClick={async () => {
                                  if (!confirm(`Usunąć wyzwanie "${ch.title}"?`)) return;
                                  const { error } = await supabase
                                    .from("challenges")
                                    .delete()
                                    .eq("id", ch.id);
                                  if (!error) {
                                    setChallenges((prev) => prev.filter((x) => x.id !== ch.id));
                                  }
                                }}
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
                          <p className="text-xs text-neutral-300 leading-relaxed">{ch.description}</p>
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

        {/* SEKCJA DIETA */}
        {activeCategory === "Dieta" && (
          <div className="py-16 px-4 text-center border border-neutral-800/80 bg-neutral-900/40 rounded-3xl space-y-3 my-4">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-2xl">
              🚧
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400 bg-amber-950/50 border border-amber-800/60 px-2.5 py-0.5 rounded-full">
                Moduł w budowie
              </span>
              <h2 className="text-xl md:text-2xl font-black text-white pt-1">Work in Progress</h2>
            </div>
            <p className="text-neutral-400 text-xs md:text-sm max-w-md mx-auto leading-relaxed">
              Sekcja żywienia, nawodnienia, elektrolitów i regeneracji około-treningowej jest obecnie w przygotowaniu.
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
                  onClick={() =>
                    setActiveSessionWorkout({
                      id: "ad-hoc-session",
                      title: `Trening ${new Date().toLocaleDateString("pl-PL")}`,
                      description: "Sesja tworzona na żywo na sali",
                      level: "Średniozaawansowany",
                      exercise_ids: [],
                      author_username: currentUser.username,
                      created_at: new Date().toISOString(),
                    })
                  }
                  className="bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold text-xs px-3 py-1.5 rounded-lg transition-all"
                >
                  ⚡ Pusty Trening
                </button>
                <button
                  onClick={() => setIsWorkoutModalOpen(true)}
                  className="bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs px-3 py-1.5 rounded-lg transition-all"
                >
                  + Szablon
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
                Brak zapisanych szablonów treningowych.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleWorkouts.map((wo) => {
                  const includedExercises = (wo.exercise_ids || [])
                    .map((id) => exercises.find((ex) => ex.id === id))
                    .filter((ex): ex is Exercise => Boolean(ex));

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
                            key={`${ex.id}-${i}`}
                            className="flex items-center justify-between p-1.5 bg-neutral-950 rounded-lg text-xs"
                          >
                            <span className="text-neutral-300 truncate max-w-[200px]">
                              {i + 1}. {ex.title}
                            </span>
                            <Link
                              href={`/exercise/${ex.id}`}
                              className="text-emerald-400 text-[11px] shrink-0"
                            >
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
                    onClick={() =>
                      setExpandedCardIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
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
                          <span
                            className={`text-[10px] text-neutral-500 transition-transform ${
                              isExpanded ? "rotate-180" : ""
                            }`}
                          >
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
                        <h3
                          className={`text-base font-bold ${
                            isMastered ? "text-emerald-300" : "text-white"
                          }`}
                        >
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
                          <div
                            className="mt-2 rounded-xl overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                          >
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
                            <div
                              className="flex items-center gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingExerciseId(item.id);
                                  const exSources =
                                    item.sources && item.sources.length > 0
                                      ? item.sources
                                      : item.video_url
                                      ? [item.video_url]
                                      : [""];
                                  setFormData({
                                    title: item.title,
                                    category: item.category,
                                    subcategory:
                                      item.subcategory ||
                                      SUBCATEGORIES_CONFIG[item.category][1] ||
                                      "",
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
                                  const { error } = await supabase
                                    .from("exercises")
                                    .delete()
                                    .eq("id", item.id);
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

      {/* WYDZIELONE MODALE */}
      {currentUser && (
        <>
          <CalendarModal
            isOpen={isCompManagerOpen}
            onClose={() => setIsCompManagerOpen(false)}
            currentUser={currentUser}
            competitions={competitions}
            setCompetitions={setCompetitions}
            myCompetitions={myCompetitions}
            calculatePhase={calculateCompetitionPhase}
          />

          <FeedbackModal
            isOpen={isFeedbackModalOpen}
            onClose={() => {
              setIsFeedbackModalOpen(false);
              checkUnreadBadges(currentUser);
            }}
            currentUser={currentUser}
            exercises={exercises}
          />

          <WorkoutBuilderModal
            isOpen={isWorkoutModalOpen}
            onClose={() => setIsWorkoutModalOpen(false)}
            currentUser={currentUser}
            exercises={exercises}
            onWorkoutCreated={(newWorkout) => {
              setWorkouts((prev) => [newWorkout, ...prev]);
              setIsWorkoutModalOpen(false);
              setActiveCategory("Własne treningi");
              if (
                confirm(
                  `Trening "${newWorkout.title}" zapisany! Czy chcesz go teraz odpalić na sali?`
                )
              ) {
                setActiveSessionWorkout(newWorkout);
              }
            }}
          />

          <ActiveSessionOverlay
            workout={activeSessionWorkout}
            exercises={exercises}
            onClose={() => setActiveSessionWorkout(null)}
            onPublishToTimeline={handlePublishWorkoutToTimeline}
            onSaveAsNewTemplate={async (title, exerciseIds) => {
              const { data, error } = await supabase
                .from("workouts")
                .insert([
                  {
                    title,
                    description: "Zapisano z treningu na żywo",
                    level: "Średniozaawansowany",
                    exercise_ids: exerciseIds,
                    author_username: currentUser.username,
                  },
                ])
                .select();
              if (!error && data) {
                setWorkouts((prev) => [data[0], ...prev]);
              }
            }}
          />
        </>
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
                        <span>
                          {idx + 1}. {item.title}
                        </span>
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
                  <label className="text-neutral-400 font-semibold">2. Wideo pokazowe</label>
                  <div className="flex bg-neutral-950 border border-neutral-800 rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() => setChallengeUploadMode("file")}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        challengeUploadMode === "file"
                          ? "bg-amber-500 text-black"
                          : "text-neutral-400"
                      }`}
                    >
                      📁 Plik wideo
                    </button>
                    <button
                      type="button"
                      onClick={() => setChallengeUploadMode("link")}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        challengeUploadMode === "link"
                          ? "bg-amber-500 text-black"
                          : "text-neutral-400"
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
                        📹 {challengeFile.name} (
                        {(challengeFile.size / (1024 * 1024)).toFixed(1)} MB)
                      </span>
                    ) : (
                      <div className="space-y-0.5">
                        <span className="text-neutral-300 text-xs font-semibold block">
                          Kliknij, aby wybrać wideo pokazowe z urządzenia
                        </span>
                        <span className="text-[10px] text-neutral-500 block">
                          Do {MAX_CLOUDINARY_VIDEO_MB} MB
                        </span>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => setChallengeFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <input
                    type="url"
                    placeholder="https://youtube.com/... lub Google Drive"
                    value={challengeForm.video_url}
                    onChange={(e) =>
                      setChallengeForm({ ...challengeForm, video_url: e.target.value })
                    }
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                )}
              </div>

              <div>
                <label className="text-neutral-400 block mb-1 font-semibold">
                  Zasady / Opis wyzwania
                </label>
                <textarea
                  rows={2}
                  placeholder="np. Czyste lądowanie bez podparcia..."
                  value={challengeForm.description}
                  onChange={(e) =>
                    setChallengeForm({ ...challengeForm, description: e.target.value })
                  }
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

      {/* MODAL REKOMENDACJI */}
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
                        difficulty:
                          newCat === "Tricking" ? "Lvl 1: Fundamenty" : STANDARD_DIFFICULTIES[0],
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
                  <label className="text-neutral-400 block mb-1">Podkategoria</label>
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
                    🏋️ Wymagany sprzęt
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
                  onChange={(e) =>
                    setFormData({ ...formData, short_description: e.target.value })
                  }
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
                        onClick={() =>
                          setFormData((p) => ({
                            ...p,
                            sources: p.sources.filter((_, i) => i !== idx),
                          }))
                        }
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
    </main>
  );
}