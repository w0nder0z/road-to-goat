export interface Exercise {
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

export interface Workout {
  id: string;
  title: string;
  description: string;
  level: string;
  exercise_ids: string[];
  author_username?: string;
  original_author?: string;
  created_at: string;
}

export interface Competition {
  id: string;
  name: string;
  date: string;
  location?: string;
  owner_username?: string | null;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  difficulty: string;
  video_url: string | null;
  exercise_sequence: { id: string; title: string }[];
  created_by: string;
  created_at: string;
}

export interface FeedbackReport {
  id: string;
  reporter_username: string;
  target_type: string;
  target_id: string | null;
  target_title: string;
  description: string;
  status: string;
  created_at: string;
}

export interface UserProfile {
  username: string;
  role: "athlete" | "coach";
}