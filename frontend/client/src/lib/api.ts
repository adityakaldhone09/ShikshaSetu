// Full unified API client for ShikshaSetu
// Token key: "shikshasetu_token"
// Base URL: import.meta.env.VITE_API_URL || "/api/v1"

function getApiBaseUrl(): string {
  const envUrl =
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    "";

  const raw = envUrl.trim().replace(/\/+$/, "");

  if (!raw) {
    return "/api/v1";
  }

  // Strip accidental /docs suffix if present in configuration
  if (raw.endsWith("/docs")) {
    const withoutDocs = raw.slice(0, -5).replace(/\/+$/, "");
    return `${withoutDocs}/api/v1`;
  }

  if (raw.endsWith("/api/v1")) {
    return raw;
  }

  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    return `${raw}/api/v1`;
  }

  return raw;
}

const API_BASE = getApiBaseUrl();

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// ─── User & Auth ────────────────────────────────────────────────────────────

export type User = {
  id: string;
  learner_id?: string;
  email: string;
  full_name: string;
  role_id: string;

  designation: string;
  department: string;
  employee_id: string;
  status: string;
  access_role: "OFFICIAL" | "TRAINER" | "ADMIN" | "EMPLOYEE";
  // Canonical government taxonomy fields
  organization_id?: string | null;
  organization_type?: string | null;
  government_level?: "CENTRAL" | "STATE" | "UT" | null;
  state_ut?: string | null;
  government_designation?: string | null;
  designation_id?: string | null;
  application_role?: "OFFICIAL" | "TRAINER" | "ADMIN" | null;
  // Extended profile fields
  organization?: string | null;
  current_assignment?: string | null;
  years_experience?: number | null;
  service_year?: number | null;
  highest_qualification?: string | null;
  field_of_study?: string | null;
  institution?: string | null;
  graduation_year?: number | null;
  total_experience_summary?: string | null;
  key_responsibilities?: string | null;
};

export type Role = {
  id: string;
  role_name: string;
  role_code: string;
  department: string;
  level: string;
  description: string;
};

export type RoleRequirement = {
  id: string;
  role_id: string;
  competency_id: string;
  required_level: number;
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  competency?: Competency;
};

// ─── Competencies ───────────────────────────────────────────────────────────

export type Competency = {
  id: string;
  code: string;
  name: string;
  domain: string;
  description: string;
  level_definitions: Record<string, string> | string[];
};

export type UserApplicableCompetency = {
  id: string;
  code: string;
  name: string;
  domain: string;
  description: string;
  required_level: number;
  priority: number;
  importance: number;
  current_level: number | null;
  confidence: number;
  gap: number;
  gap_category: string;
  last_assessed_at: string | null;
  indicator: "Strong" | "Developing" | "Needs Attention" | "Not Assessed" | string;
  level_definitions: Record<string, string>;
};


// ─── Skill Gaps ─────────────────────────────────────────────────────────────

export type SkillGap = {
  competency_id: string;
  competency_code: string;
  competency_name: string;
  competency_domain: string;
  domain?: string;
  required_level: number;
  current_level: number | null;
  gap: number;
  gap_category: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "MET" | "UNKNOWN";
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  confidence: number | null;
  last_assessed: string | null;
  assessment_status?: string;
};

export type SkillGapResponse = {
  gaps: SkillGap[];
  summary: {
    role: string;
    role_name?: string;
    required_competencies: number;
    assessed_count: number;
    not_assessed_count: number;
    critical_gaps: number;
    high_gaps: number;
    medium_gaps: number;
    low_gaps?: number;
    total_gaps?: number;
    met_count: number;
  };
  role: string;
};

// ─── Recommendations ────────────────────────────────────────────────────────

export type Recommendation = {
  id: string;
  user_id: string;
  competency_id: string;
  competency_code: string;
  competency_name: string;
  resource_type: string;
  resource_title: string;
  title?: string;
  resource?: string | { resource_id?: string; title?: string; provider?: string; [key: string]: any };
  resource_url: string;
  provider: string;
  duration_hours: number | null;
  relevance_score: number;
  score?: number;
  why_recommended?: string;
  addressed_gaps_count?: number;
  addressed_competency_codes?: string[];
  reason: string;
  explanation?: any;
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  status: string;
  created_at: string;
};

export type RecommendationResponse = {
  recommendations: Recommendation[];
  total: number;
  by_competency: Record<string, Recommendation[]>;
};

// ─── Assessments ────────────────────────────────────────────────────────────

export type AssessmentQuestion = {
  question_id: string;
  competency_id: string;
  question_type: "SELF_RATING" | "MCQ" | "SCENARIO";
  question_text: string;
  options: string[];
  scenario_context?: string | null;
};

export type AssessmentAttempt = {
  id: string;
  assessment_id: string;
  status: "IN_PROGRESS" | "SUBMITTED";
  questions: AssessmentQuestion[];
  competency_results: {
    competency_id: string;
    score: number;
    confidence: number;
  }[];
};

export type AssessmentSubmitResponse = {
  attempt_id: string;
  status: string;
  competency_results: {
    competency_id: string;
    competency_code: string;
    level: number;
    confidence: number;
  }[];
  gaps_updated: boolean;
  recommendations_generated: boolean;
};

export type CapabilityAssessmentQuestion = {
  question_id: string;
  competency_id?: string;
  competency_code?: string;
  question_type: string;
  question_text: string;
  options: string[];
  difficulty: string;
  weight?: number;
  scenario_context?: string | null;
};

export type CapabilityAssessment = {
  id: string;
  competency_code: string;
  assessment_type: string;
  title: string;
  questions: CapabilityAssessmentQuestion[];
  status: string;
  started_at: string;
  submitted_at?: string | null;
  score?: number | null;
  percentage?: number | null;
  normalized_score?: number | null;
  duration_seconds?: number | null;
};

export type CapabilityAssessmentSubmitResponse = {
  assessment_id: string;
  competency_code: string;
  status: string;
  score: number;
  percentage: number;
  normalized_score: number;
  competency_results: {
    competency_code: string;
    score: number;
    confidence: number;
  }[];
  submitted_at: string;
};

export type CapabilityAssessmentResultsResponse = {
  assessment_id: string;
  competency_code: string;
  status: string;
  score: number;
  percentage: number;
  normalized_score: number;
  duration_seconds?: number | null;
  correct_answers: number;
  total_questions: number;
  competency_results: {
    competency_code: string;
    score: number;
    confidence: number;
  }[];
  submitted_at: string;
  started_at: string;
};

export type CapabilityAssessmentListItem = {
  id: string;
  competency_code: string;
  title: string;
  status: string;
  score?: number | null;
  percentage?: number | null;
  started_at: string;
  submitted_at?: string | null;
};

export type CompetencyEvidence = {
  id: string;
  _id?: string;
  user_id?: string;
  evidence_type: "LEARNING_ACTIVITY" | "CAPABILITY_ASSESSMENT" | "AI_QUIZ" | string;
  confidence: number;
  competency_code: string;
  score?: number;
  created_at: string;
  source_id?: string;
  details?: any;
  notes?: string;
};

// ─── Learning Activities ─────────────────────────────────────────────────────

export type LearningActivity = {
  activity_id: string;
  user_id: string;
  resource_id: string;
  competency_id: string;
  status: "not_started" | "in_progress" | "completed" | "abandoned";
  progress_percent: number;
  duration_minutes: number;
  started_at: string | null;
  completed_at: string | null;
  last_accessed_at: string | null;
  notes: string | null;
};

export type LearningActivityListResponse = {
  activities: LearningActivity[];
  total_count: number;
};

export type LearningActivityCompleteResponse = {
  activity: LearningActivity;
  evidence_created: boolean;
  evidence_id: string | null;
  evidence_type: string | null;
  evidence_confidence: number | null;
  note: string;
  current_competency_level: number | null;
  current_skill_gap: number | null;
  next_step: string | null;
};

// ─── Learning Materials ──────────────────────────────────────────────────────

export type LearningMaterial = {
  id: string;
  original_filename: string;
  filename: string;
  status: string;
  chunk_count: number;
  embedding_count: number;
  extraction_status: string;
  created_at: string;
};

export type TrainerMaterial = LearningMaterial;

// ─── Trainer Types ───────────────────────────────────────────────────────────

export type QuestionReviewStatus = "GENERATED" | "EDITED" | "APPROVED" | "REJECTED";
export type TrainerQuizStatus = "DRAFT" | "PUBLISHED" | "ASSIGNED" | "CLOSED" | "ARCHIVED";

export type TrainerQuestion = {
  id: string;
  _id?: string;
  question_id?: string;
  trainer_id?: string;
  material_id?: string;
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
  difficulty?: string;
  bloom_level?: string;
  competency_code: string;
  status: QuestionReviewStatus;
  review_notes?: string | null;
  source_chunks?: string[];
  source_document_id?: string | null;
  grounding_score?: number | null;
  created_at?: string;
  updated_at?: string;
};

export type TrainerQuiz = {
  id: string;
  _id?: string;
  quiz_id?: string;
  trainer_id?: string;
  title: string;
  description?: string;
  material_id?: string;
  competency_code: string;
  questions?: TrainerQuestion[];
  question_count?: number;
  assigned_learners_count?: number;
  attempts_count?: number;
  average_score?: number | null;
  status: TrainerQuizStatus | "DRAFT" | "PUBLISHED";
  created_at?: string;
  published_at?: string | null;
};

export type TrainerDashboard = {
  materials_count?: number;
  total_materials_uploaded?: number;
  questions_count?: number;
  generated_questions_count?: number;
  total_questions_generated?: number;
  pending_review_count?: number;
  pending_questions_count?: number;
  questions_pending_review?: number;
  approved_questions_count?: number;
  questions_approved?: number;
  rejected_questions_count?: number;
  questions_rejected?: number;
  quizzes_count?: number;
  total_quizzes_created?: number;
  published_quizzes_count?: number;
  published_quizzes?: number;
  assigned_quizzes_count?: number;
  total_assigned_learners?: number;
  total_attempts_evaluated?: number;
  learner_attempts_count?: number;
  average_score_all_quizzes?: number | null;
};

export type QuizAssignment = {
  assignment_id?: string;
  quiz_id: string;
  assigned_to?: string[];
  assigned_learners_count?: number;
  status?: string;
  message?: string;
  assigned_at?: string;
};

// ─── Quiz (learner/official side) ────────────────────────────────────────────

/**
 * Shape returned by GET /quizzes/assigned — matches backend QuizResponse schema.
 * The backend uses _id as the quiz identifier.
 */
export type AssignedQuiz = {
  _id: string;           // primary ID from backend
  quiz_id?: string;      // legacy alias (may not be present)
  title: string;
  competency_code: string;
  question_count: number;
  status: "PUBLISHED" | "ASSIGNED" | "SUBMITTED" | string;
  created_at: string;
  // Personalization & Relevance fields
  is_also_recommended?: boolean;
  relevance_reason?:
    | "ASSIGNED_BY_TRAINER"
    | "CRITICAL_GAP"
    | "HIGH_GAP"
    | "IDENTIFIED_GAP"
    | "ROLE_TARGETED"
    | "REQUIRED_COMPETENCY"
    | string;
  relevance_explanation?: string;
  priority?: number;
  is_gap?: boolean;
  gap_size?: number;
  current_level?: number;
  required_level?: number;
  difficulty?: string;
  target_competency_ids?: string[];
  target_role_ids?: string[];
  target_designation_ids?: string[];
  // Optional fields (present in some seeded quizzes)
  description?: string | null;
  trainer_name?: string | null;
  assigned_at?: string | null;
};

export type RecommendedQuizItem = {
  _id: string;
  title: string;
  competency_code: string;
  question_count: number;
  status: string;
  created_at: string;
  recommendation_score: number;
  recommendation_source: string;
  primary_reason: string;
  current_level: number;
  required_level: number;
  gap_size: number;
  is_gap: boolean;
  role_title?: string;
  difficulty?: string;
  description?: string | null;
  score_breakdown?: {
    gap_score?: number;
    role_score?: number;
    severity_score?: number;
    difficulty_score?: number;
    prereq_score?: number;
    total_score?: number;
  };
};

export type QuizFeedMeta = {
  user_id: string;
  role_id: string;
  role_title: string;
  total_assigned: number;
  total_recommended: number;
  active_gaps_count: number;
};

export type QuizFeedResponse = {
  assigned: AssignedQuiz[];
  recommended: RecommendedQuizItem[];
  meta: QuizFeedMeta;
};

/** A single question returned by GET /quizzes/{id} — correct_answer is HIDDEN. */
export type QuizQuestion = {
  question_id: string;
  question: string;
  options: string[];
  difficulty: string;
  source_chunks?: string[];
};

/** Full quiz returned by GET /quizzes/{id}. */
export type QuizDetail = {
  _id: string;
  title: string;
  competency_code: string;
  question_count: number;
  status: string;
  questions: QuizQuestion[];
  created_at: string;
};

/** Per-question explanation in submit result. */
export type QuizQuestionExplanation = {
  question_id: string;
  question: string;
  options: string[];
  your_answer: string;
  correct_answer: string;
  explanation: string;
  difficulty: string;
  source_chunks?: string[];
  is_correct: boolean;
};

/** Competency impact block returned by submit. */
export type QuizCompetencyResult = {
  competency_code: string;
  competency_level_before: number;
  competency_level_after: number;
  confidence_before: number;
  confidence_after: number;
  improvement: number;
};

/** Skill gap impact block returned by submit. */
export type QuizSkillGapResult = {
  competency_code: string;
  current_level: number;
  required_level: number;
  gap_before: number;
  gap_after: number;
};

/**
 * Shape returned by POST /quizzes/{id}/submit — matches backend QuizResultResponse.
 * Backend uses _id as the attempt ID alias.
 */
export type QuizAttemptResult = {
  _id?: string;           // attempt_id alias (backend sends _id)
  attempt_id?: string;    // may also be present
  quiz_id: string;
  score: number;
  correct_count: number;
  total_questions: number;
  percentage: number;
  submitted_at: string;
  competency: QuizCompetencyResult;
  skill_gap: QuizSkillGapResult;
  explanations: QuizQuestionExplanation[];
  // Legacy alias kept for backward compat — will be undefined on new responses
  questions_with_feedback?: QuizQuestionExplanation[];
};


export type TrainerLearnerAttempt = {
  attempt_id: string;
  _id?: string;
  quiz_id: string;
  quiz_title: string;
  learner_id: string;
  learner_name: string;
  learner_email: string;
  score: number;
  percentage: number;
  correct_count: number;
  total_questions: number;
  competency_code: string;
  submitted_at: string;
  has_trainer_feedback: boolean;
  trainer_feedback?: {
    feedback_text: string;
    strengths?: string[];
    areas_for_improvement?: string[];
    rating?: number | null;
    evaluated_at?: string;
  } | null;
};

export type TrainerLearnerSummary = {
  learner_id: string;
  id?: string;
  _id?: string;
  full_name: string;
  email: string;
  department: string;
  designation: string;
  employee_id?: string;
  access_role?: string;
  assigned_quizzes_count: number;
  completed_quizzes_count: number;
  average_score: number;
};

// Kept for legacy references — the real type is now QuizAttemptResult above.

// This empty re-export avoids import errors in files that still import QuizAttemptResult.


// ─── Admin Types ─────────────────────────────────────────────────────────────

export type AdminDashboardResponse = {
  total_officials: number;
  total_trainers: number;
  total_users: number;
  active_users: number;
  average_capability_level: number;
  total_critical_gaps: number;
  total_learning_hours: number;
  assessment_coverage_pct: number;
  total_quizzes_assigned: number;
  total_quiz_attempts: number;
  average_quiz_score_pct: number;
  departments_count: number;
  competencies_count: number;
  department_distribution: { department: string; count: number }[];
  domain_capability_breakdown: { domain: string; average_level: number; count: number }[];
  recent_activity: { type: string; title: string; status: string; timestamp: string }[];
};

export type WorkforceEmployeeItem = {
  id: string;
  full_name: string;
  email: string;
  employee_id: string;
  department: string;
  designation: string;
  professional_role: string;
  access_role: string;
  status: string;
  assessed_competencies: number;
  average_proficiency?: number | null;
  last_assessment_at?: string | null;
};

export type WorkforceOverviewResponse = {
  total_workforce: number;
  department_breakdown: { department: string; count: number }[];
  role_breakdown: { role: string; count: number }[];
  domain_proficiency_distribution: { domain: string; average_proficiency: number; total_assessed: number }[];
  proficiency_tier_distribution: Record<string, number>;
  employees: WorkforceEmployeeItem[];
};

export type CompetencyAnalyticsItem = {
  competency_id: string;
  code: string;
  name: string;
  domain: string;
  required_roles_count: number;
  average_required_level: number;
  average_current_level: number;
  average_gap: number;
  assessed_officials_count: number;
  meeting_requirement_pct: number;
  critical_deficits_count: number;
  priority: string;
};

export type CompetencyAnalyticsResponse = {
  total_competencies: number;
  domain_breakdown: { domain: string; count: number }[];
  competencies: CompetencyAnalyticsItem[];
};

export type OrganizationGapItem = {
  competency_id: string;
  competency_code: string;
  competency_name: string;
  domain: string;
  officials_affected: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  average_gap: number;
  priority: string;
};

export type SkillGapAnalyticsResponse = {
  total_gaps_identified: number;
  critical_gaps_count: number;
  high_gaps_count: number;
  medium_gaps_count: number;
  low_gaps_count: number;
  domain_gap_distribution: { domain: string; count: number }[];
  department_gap_distribution: { department: string; count: number }[];
  top_organization_gaps: OrganizationGapItem[];
};

export type TrainingEffectivenessResponse = {
  total_enrolled_activities: number;
  total_completed_activities: number;
  overall_completion_rate_pct: number;
  total_learning_minutes: number;
  total_learning_hours: number;
  supporting_evidence_count: number;
  authoritative_evidence_count: number;
  total_quizzes_created: number;
  total_quizzes_assigned: number;
  total_quiz_submissions: number;
  average_quiz_score_pct: number;
  completion_by_department: { department: string; enrolled: number; completed: number; rate_pct: number }[];
  evidence_ledger_breakdown: Record<string, number>;
  training_to_assessment_funnel: Record<string, number>;
};

export type EmergingSkillItem = {
  competency_id: string;
  code: string;
  name: string;
  domain: string;
  officials_in_deficit: number;
  average_gap_size: number | null;
  average_current_level: number | null;
  average_required_level: number | null;
  rationale: string;
  recommended_focus: string;
};

export type EmergingSkillsResponse = {
  strategic_focus_domains: string[];
  emerging_capabilities: EmergingSkillItem[];
  historical_trend_available: boolean;
  data_basis: string;
};

export type CapacityInterventionItem = {
  competency_code: string;
  competency_name: string;
  domain: string;
  priority: string;
  target_officials_count: number;
  estimated_training_hours: number | null;
  recommended_courses_count: number;
  top_resource_title?: string | null;
  top_resource_provider?: string | null;
  suggested_cohort_size: number | null;
};

export type CapacityPlanningResponse = {
  total_training_hours_required: number | null;
  total_officials_requiring_intervention: number;
  high_priority_initiatives_count: number;
  interventions: CapacityInterventionItem[];
  data_basis: string;
};

export type AdminUserItem = {
  id: string;
  email: string;
  full_name: string;
  employee_id: string;
  department: string;
  designation: string;
  access_role: string;
  professional_role: string;
  status: string;
  created_at: string;
  last_login_at?: string | null;
};

export type AdminUserListResponse = {
  total: number;
  users: AdminUserItem[];
};

export type WorkforceIntelligenceResponse = {
  filters: Record<string, string | null>;
  overview: {
    total_officials?: number;
    departments?: number;
    roles?: number;
    average_proficiency?: number | null;
    officials_with_active_skill_gaps?: number;
    assessed_profiles?: number;
  };
  competency_intelligence: { competencies?: { code: string; name: string; domain: string; average_proficiency: number | null; assessed_count: number; supporting_evidence_count: number }[] };
  department_analysis: { department: string; officials: number; average_proficiency: number | null; critical_gaps: number; training_activity: number }[];
  training_effectiveness: { assigned?: number; completed?: number; completion_rate_pct?: number | null; assessment_improvement?: number | null; competency_improvement?: number | null };
  trends: { available?: boolean; message?: string; proficiency?: unknown[] };
};

export type TalentDiscoveryResult = {
  official: { id: string; name: string };
  current_role: string;
  department: string;
  designation: string;
  competencies: { code: string; name: string; domain: string; current_proficiency: number; required_proficiency: number | null; evidence_confidence: number; supporting_evidence_count: number }[];
  capability_match: number;
  recent_learning_activity: number;
  evidence_backed: boolean;
  explanation: string[];
};

export type TalentDiscoveryResponse = {
  filters: Record<string, string | number | null>;
  page: number;
  limit: number;
  total: number;
  results: TalentDiscoveryResult[];
  data_basis: string;
};

// Individual workforce profile (GET /admin/users/{user_id}/profile)
export type AdminWorkforceProfileResponse = {
  user: AdminUserItem;
  capabilities: {
    competency_code: string;
    competency_name: string;
    domain: string;
    current_level: number | null;
    required_level: number;
    gap: number;
    gap_category: string;
  }[];
  active_gaps: {
    competency_code: string;
    competency_name: string;
    domain: string;
    current_level: number | null;
    required_level: number;
    gap: number;
    gap_category: string;
  }[];
  learning_summary: {
    total_activities: number;
    completed: number;
    in_progress: number;
    not_started: number;
    abandoned: number;
    total_learning_hours: number;
    overall_learning_progress_pct: number | null;
    progress_note: string;
  };
  learning_activities: {
    activity_id: string;
    resource_id: string;
    resource_title: string | null;
    provider: string | null;
    competency_id: string;
    status: string;
    progress_percent: number;
    started_at: string | null;
    last_accessed_at: string | null;
    completed_at: string | null;
    duration_minutes: number;
  }[];
  assessments: {
    assessment_id: string;
    assessment_type: string;
    competency_code: string | null;
    status: string | null;
    score: number | null;
    percentage: number | null;
    assessed_at: string | null;
    authoritative: boolean;
  }[];
  evidence_summary: {
    supporting_count: number;
    supporting_confidence: number;
    authoritative_count: number;
    authoritative_confidence: number;
    total_records: number;
    governance_note: string;
  };
  evidence: {
    evidence_id: string;
    evidence_type: string;
    competency_code: string | null;
    confidence: number | null;
    source: string | null;
    recorded_at: string | null;
  }[];
  timeline: {
    timestamp: string | null;
    event_type: string;
    title: string;
    detail: string;
    icon: string;
  }[];
};

export type AdminReportsResponse = {
  generated_at: string;
  workforce_summary: Record<string, any>;
  skill_gap_summary: Record<string, any>;
  training_summary: Record<string, any>;
  compliance_summary: Record<string, any>;
};

// ─── iGOT Karmayogi Ecosystem Types ──────────────────────────────────────────

export type IGOTEcosystemStatus = {
  integration_mode: string;
  catalog_available: boolean;
  total_courses_available: number;
  live_gateway_available: boolean;
  official_credentials_configured: boolean;
  status_notice: string;
  supported_capabilities: string[];
  pending_live_capabilities: string[];
};

export type IGOTCourseSummary = {
  id: string;
  resource_id: string;
  course_id?: string | null;
  title: string;
  provider: string;
  duration_hours?: number | null;
  difficulty?: string | null;
  competencies: string[];
  course_url?: string | null;
  source_document?: string | null;
  verification_status: string;
};

export type IGOTCourseListResponse = {
  total: number;
  page: number;
  limit: number;
  provider: string;
  courses: IGOTCourseSummary[];
  metadata: Record<string, any>;
};

// ─── AI Virtual Capability Assistant Types ────────────────────────────────────

export type AssistantSourceCitation = {
  source_id: string;
  title: string;
  source_type: string;
  url?: string | null;
  excerpt?: string | null;
};

export type SuggestedAction = {
  action_type: string;
  label: string;
  target_page: string;
  payload?: Record<string, any>;
};

export type AssistantChatResponse = {
  answer: string;
  sources: AssistantSourceCitation[];
  context_summary: Record<string, any>;
  suggested_actions: SuggestedAction[];
  model_provider: string;
};

export type AssistantChatPayload = {
  message: string;
  context_page?: string;
  current_competency_code?: string;
  current_resource_id?: string;
};

export type AssistantStreamEvent =
  | { type: "status"; stage: string; message: string }
  | { type: "delta"; delta: string }
  | { type: "done"; response: AssistantChatResponse };

// ─── Adaptive Capability Assessment Types ────────────────────────────────────

export type AdaptiveQuestionItem = {
  question_id: string;
  question_type: string;
  question_text: string;
  options: string[];
  difficulty: string;
  scenario_context?: string | null;
};

export type AdaptiveStartResponse = {
  session_id: string;
  competency_code: string;
  competency_name: string;
  estimated_level: number;
  difficulty: string;
  proficiency_tier: string;
  current_question_number: number;
  total_questions_planned: number;
  question?: AdaptiveQuestionItem | null;
  status: string;
};

export type AdaptiveAnswerResponse = {
  session_id: string;
  is_correct: boolean;
  explanation?: string | null;
  previous_estimated_level: number;
  updated_estimated_level: number;
  next_difficulty: string;
  proficiency_tier: string;
  questions_completed: number;
  total_questions_planned: number;
  is_complete: boolean;
  next_question?: AdaptiveQuestionItem | null;
};

export type AdaptiveFinalizeResponse = {
  session_id: string;
  competency_code: string;
  competency_name: string;
  final_demonstrated_level: number;
  proficiency_tier: string;
  total_questions: number;
  correct_count: number;
  accuracy_pct: number;
  previous_competency_level: number;
  updated_competency_level: number;
  previous_skill_gap: number;
  updated_skill_gap: number;
  evidence_record_id: string;
  evidence_type: string;
  evidence_confidence: number;
  completed_at: string;
  status: string;
};

export type AdaptiveSessionStatus = {
  session_id: string;
  status: string;
  competency_code: string;
  competency_name: string;
  estimated_level: number;
  difficulty: string;
  proficiency_tier: string;
  questions_completed: number;
  total_questions_planned: number;
  current_question_number: number;
  current_question: AdaptiveQuestionItem | null;
};

// ─── High-Speed In-Memory Request Cache ─────────────────────────────────────

const requestCache = new Map<string, { data: unknown; expiresAt: number }>();
const DEFAULT_CACHE_TTL_MS = 30_000; // 30 seconds

export function clearApiCache(prefix?: string) {
  if (!prefix) {
    requestCache.clear();
    return;
  }
  requestCache.forEach((_, key) => {
    if (key.startsWith(prefix)) {
      requestCache.delete(key);
    }
  });
}


// ─── HTTP helper ─────────────────────────────────────────────────────────────

async function request<T>(path: string, init: RequestInit = {}, options: { skipCache?: boolean; ttlMs?: number } = {}): Promise<T> {
  const token = localStorage.getItem("shikshasetu_token");
  const isFormData = init.body instanceof FormData;
  const method = (init.method || "GET").toUpperCase();
  const isGet = method === "GET";

  // Check cache for GET requests
  const cacheKey = `${token || "anon"}:${path}`;
  if (isGet && !options.skipCache) {
    const cached = requestCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data as T;
    }
  }

  // Mutating requests invalidate cache
  if (!isGet) {
    clearApiCache();
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers || {}),
    },
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem("shikshasetu_token");
      requestCache.clear();
      window.dispatchEvent(new Event("shikshasetu:unauthorized"));
    }
    throw new ApiError(response.status, body.detail || "Request failed");
  }

  // Store in cache if GET request
  if (isGet) {
    const ttl = options.ttlMs || DEFAULT_CACHE_TTL_MS;
    requestCache.set(cacheKey, { data: body, expiresAt: Date.now() + ttl });
  }

  return body as T;
}

// ─── API surface ──────────────────────────────────────────────────────────────


export const api = {
  // Auth
  auth: {
    login: (payload: { email: string; password: string }) =>
      request<{ access_token: string; user: User }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    register: (payload: Record<string, unknown>) =>
      request<User>("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    me: () => request<User>("/auth/me"),
    updateProfile: (payload: Record<string, string>) =>
      request<User>("/users/me", {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
  },

  // Competencies
  competencies: {
    list: () => request<Competency[]>("/competencies"),
    me: () => request<UserApplicableCompetency[]>("/competencies/me"),
    get: (id: string) => request<Competency>(`/competencies/${id}`),
  },


  // Roles
  roles: {
    list: () => request<Role[]>("/roles"),
    getRequirements: (roleId: string) =>
      request<RoleRequirement[]>(`/roles/${roleId}/requirements`),
  },

  // Skill Gaps
  skillGaps: {
    me: () => request<SkillGapResponse>("/skill-gaps/me"),
  },

  // Evidence Ledger
  evidence: {
    list: () => request<any[]>("/users/me/evidence"),
  },

  // Recommendations
  recommendations: {
    me: () => request<RecommendationResponse>("/recommendations/me"),
    byCompetency: (competencyCode: string) =>
      request<Recommendation[]>(
        `/recommendations/competencies/${encodeURIComponent(competencyCode)}/resources`
      ),
  },

  // Learning Activities
  learningActivities: {
    start: (payload: {
      resource_id: string;
      competency_id: string;
    }) =>
      request<LearningActivity>("/learning-activities", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    list: (status?: string) =>
      request<LearningActivityListResponse>(
        `/learning-activities${status ? `?status=${status}` : ""}`
      ),
    get: (activityId: string) =>
      request<LearningActivity>(`/learning-activities/${activityId}`),
    update: (
      activityId: string,
      payload: {
        progress_percent?: number;
        duration_minutes?: number;
        notes?: string;
      }
    ) =>
      request<LearningActivity>(`/learning-activities/${activityId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    complete: (
      activityId: string,
      payload?: { final_score?: number; notes?: string }
    ) =>
      request<LearningActivityCompleteResponse>(
        `/learning-activities/${activityId}/complete`,
        {
          method: "POST",
          body: JSON.stringify(payload || {}),
        }
      ),
  },

  // Learning Materials
  learningMaterials: {
    upload: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return request<LearningMaterial>("/learning-materials/upload", {
        method: "POST",
        body: form,
      });
    },
    get: (materialId: string) =>
      request<LearningMaterial>(`/learning-materials/${materialId}`),
  },

  // Assessments (Baseline / General)
  assessments: {
    start: (assessment_key = "initial-competency-v1") =>
      request<AssessmentAttempt>("/assessments", {
        method: "POST",
        body: JSON.stringify({ assessment_key }),
      }),
    get: (id: string) => request<AssessmentAttempt>(`/assessments/${id}`),
    submit: (id: string, payload: unknown) =>
      request<AssessmentSubmitResponse>(`/assessments/${id}/submit`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  },

  // Capability Assessments (Authoritative Competency Evidence)
  capabilityAssessments: {
    create: (payload: { competency_code: string }) =>
      request<CapabilityAssessment>(
        "/assessments/capability",
        { method: "POST", body: JSON.stringify(payload) }
      ),
    get: (id: string) =>
      request<CapabilityAssessment>(`/assessments/capability/${id}`),
    submit: (
      id: string,
      payload: { answers: { question_id: string; selected_answer: string }[] }
    ) =>
      request<CapabilityAssessmentSubmitResponse>(
        `/assessments/capability/${id}/submit`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      ),
    getResults: (id: string) =>
      request<CapabilityAssessmentResultsResponse>(
        `/assessments/capability/${id}/results`
      ),
    list: (competency_code?: string, status_filter?: string) => {
      const params = new URLSearchParams();
      if (competency_code) params.append("competency_code", competency_code);
      if (status_filter) params.append("status_filter", status_filter);
      const q = params.toString();
      return request<CapabilityAssessmentListItem[]>(
        `/assessments/capability${q ? `?${q}` : ""}`
      );
    },
  },

  // Quizzes (official/learner side)
  quizzes: {
    assigned: () => request<AssignedQuiz[]>("/quizzes/assigned"),
    feed: (limit = 5) => request<QuizFeedResponse>(`/quizzes/feed?limit=${limit}`),
    recommended: (limit = 5) => request<RecommendedQuizItem[]>(`/quizzes/recommended?limit=${limit}`),
    get: (quizId: string) => request<QuizDetail>(`/quizzes/${quizId}`),
    submit: (
      quizId: string,
      answers: { question_id: string; selected_answer: string }[]
    ) =>
      request<QuizAttemptResult>(`/quizzes/${quizId}/submit`, {
        method: "POST",
        body: JSON.stringify({ answers }),
      }),
  },

  // Trainer namespace
  trainer: {
    dashboard: () => request<TrainerDashboard>("/trainer/dashboard"),

    materials: {
      list: () => request<LearningMaterial[]>("/trainer/materials"),
      get: (materialId: string) =>
        request<LearningMaterial>(`/learning-materials/${materialId}`),
      upload: (file: File) => {
        const formData = new FormData();
        formData.append("file", file);
        return request<LearningMaterial>("/learning-materials/upload", {
          method: "POST",
          body: formData,
        });
      },
      generateQuestions: (
        materialId: string,
        payload: {
          competency_code: string;
          question_count: number;
          difficulty?: string;
        }
      ) =>
        request<TrainerQuestion[]>(
          `/trainer/materials/${materialId}/generate`,
          { method: "POST", body: JSON.stringify(payload) }
        ),
      getQuestions: (materialId: string, status?: string) =>
        request<TrainerQuestion[]>(
          `/trainer/materials/${materialId}/questions${status ? `?status=${status}` : ""}`
        ),
    },

    questions: {
      list: (status?: string) =>
        request<TrainerQuestion[]>(
          `/trainer/questions${status ? `?status=${status}` : ""}`
        ),
      get: (questionId: string) =>
        request<TrainerQuestion>(`/trainer/questions/${questionId}`),
      update: (
        questionId: string,
        payload: {
          question?: string;
          options?: string[];
          correct_answer?: string;
          explanation?: string;
          bloom_level?: string;
          difficulty?: string;
          competency_code?: string;
        }
      ) =>
        request<TrainerQuestion>(`/trainer/questions/${questionId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        }),

      approve: (questionId: string, payload?: { review_notes?: string }) =>
        request<TrainerQuestion>(`/trainer/questions/${questionId}/approve`, {
          method: "POST",
          body: JSON.stringify({
            action: "APPROVE",
            review_notes: payload?.review_notes || "",
          }),
        }),
      reject: (
        questionId: string,
        payload?: { action?: string; review_notes?: string }
      ) =>
        request<TrainerQuestion>(`/trainer/questions/${questionId}/reject`, {
          method: "POST",
          body: JSON.stringify({
            action: "REJECT",
            review_notes: payload?.review_notes || "",
          }),
        }),
    },

    quizzes: {
      create: (payload: {
        title: string;
        description?: string;
        material_id?: string;
        competency_code: string;
        question_ids: string[];
      }) =>
        request<TrainerQuiz>("/trainer/quizzes", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      list: () => request<TrainerQuiz[]>("/trainer/quizzes"),
      get: (quizId: string) =>
        request<TrainerQuiz>(`/trainer/quizzes/${quizId}`),
      publish: (quizId: string) =>
        request<TrainerQuiz>(`/trainer/quizzes/${quizId}/publish`, {
          method: "POST",
        }),
      assign: (quizId: string, payload: { learner_ids: string[] }) =>
        request<QuizAssignment>(`/trainer/quizzes/${quizId}/assign`, {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      getAttempts: (quizId: string) =>
        request<TrainerLearnerAttempt[]>(`/trainer/quizzes/${quizId}/attempts`),
    },

    attempts: {
      submitFeedback: (
        attemptId: string,
        payload: {
          feedback_text: string;
          strengths?: string[];
          areas_for_improvement?: string[];
          rating?: number;
        }
      ) =>
        request<{ attempt_id: string; message: string; trainer_feedback: any }>(
          `/trainer/attempts/${attemptId}/feedback`,
          {
            method: "POST",
            body: JSON.stringify(payload),
          }
        ),
    },

    learners: {
      list: () => request<TrainerLearnerSummary[]>("/trainer/learners"),
    },

  },

  // ─── Admin namespace ────────────────────────────────────────────────────────
  admin: {
    dashboard: (department?: string) =>
      request<AdminDashboardResponse>(`/admin/dashboard${department ? `?department=${encodeURIComponent(department)}` : ""}`),
    workforce: (department?: string) =>
      request<WorkforceOverviewResponse>(`/admin/workforce${department ? `?department=${encodeURIComponent(department)}` : ""}`),
    competencies: (department?: string) =>
      request<CompetencyAnalyticsResponse>(`/admin/competencies${department ? `?department=${encodeURIComponent(department)}` : ""}`),
    skillGaps: (department?: string) =>
      request<SkillGapAnalyticsResponse>(`/admin/skill-gaps${department ? `?department=${encodeURIComponent(department)}` : ""}`),
    trainingEffectiveness: () => request<TrainingEffectivenessResponse>("/admin/training-effectiveness"),
    emergingSkills: () => request<EmergingSkillsResponse>("/admin/emerging-skills"),
    capacityPlanning: () => request<CapacityPlanningResponse>("/admin/capacity-planning"),
    users: (department?: string) =>
      request<AdminUserListResponse>(`/admin/users${department ? `?department=${encodeURIComponent(department)}` : ""}`),
    userProfile: (userId: string) =>
      request<AdminWorkforceProfileResponse>(`/admin/users/${encodeURIComponent(userId)}/profile`, {}, { skipCache: true }),
    reports: () => request<AdminReportsResponse>("/admin/reports"),
    workforceIntelligence: (params?: Record<string, string>) => {
      const query = new URLSearchParams(params || {}).toString();
      return request<WorkforceIntelligenceResponse>(`/admin/workforce-intelligence${query ? `?${query}` : ""}`, {}, { skipCache: true });
    },
    talentDiscovery: (params?: Record<string, string | number>) => {
      const query = new URLSearchParams(Object.entries(params || {}).map(([key, value]) => [key, String(value)])).toString();
      return request<TalentDiscoveryResponse>(`/admin/talent-discovery${query ? `?${query}` : ""}`, {}, { skipCache: true });
    },
  },


  // ─── iGOT Karmayogi Ecosystem namespace ─────────────────────────────────────
  igot: {
    status: () => request<IGOTEcosystemStatus>("/igot/status"),
    courses: (params?: { competency?: string; search?: string; page?: number; limit?: number }) => {
      const q = new URLSearchParams();
      if (params?.competency) q.set("competency", params.competency);
      if (params?.search) q.set("search", params.search);
      if (params?.page) q.set("page", String(params.page));
      if (params?.limit) q.set("limit", String(params.limit));
      const qs = q.toString();
      return request<IGOTCourseListResponse>(`/igot/courses${qs ? `?${qs}` : ""}`);
    },
  },

  // ─── AI Virtual Capability Assistant namespace ──────────────────────────────
  assistant: {
    chat: (payload: AssistantChatPayload) =>
      request<AssistantChatResponse>("/assistant/chat", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    stream: async (
      payload: AssistantChatPayload,
      onEvent: (event: AssistantStreamEvent) => void,
      signal?: AbortSignal
    ): Promise<AssistantChatResponse | null> => {
      const token = localStorage.getItem("shikshasetu_token");
      const response = await fetch(`${API_BASE}/assistant/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
        signal,
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new ApiError(response.status, errBody.detail || "Streaming request failed");
      }

      if (!response.body) {
        throw new ApiError(500, "ReadableStream not supported");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalResponse: AssistantChatResponse | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split("\n\n");
        buffer = parts.pop() || "";

        for (const part of parts) {
          const trimmed = part.trim();
          if (!trimmed.startsWith("data: ")) continue;
          const jsonStr = trimmed.slice(6).trim();
          if (!jsonStr) continue;
          try {
            const parsed = JSON.parse(jsonStr) as AssistantStreamEvent;
            onEvent(parsed);
            if (parsed.type === "done") {
              finalResponse = parsed.response;
            }
          } catch (err) {
            console.warn("Failed to parse SSE payload", jsonStr, err);
          }
        }
      }

      if (buffer.trim()) {
        const trimmed = buffer.trim();
        if (trimmed.startsWith("data: ")) {
          try {
            const parsed = JSON.parse(trimmed.slice(6).trim()) as AssistantStreamEvent;
            onEvent(parsed);
            if (parsed.type === "done") {
              finalResponse = parsed.response;
            }
          } catch (err) {
            // ignore
          }
        }
      }

      return finalResponse;
    },
  },

  // ─── Adaptive Capability Assessments namespace ──────────────────────────────
  adaptiveAssessments: {
    start: (competency_code: string, max_questions = 5) =>
      request<AdaptiveStartResponse>("/adaptive-assessments/start", {
        method: "POST",
        body: JSON.stringify({ competency_code, max_questions }),
      }, { skipCache: true }),
    answer: (session_id: string, question_id: string, selected_answer: string) =>
      request<AdaptiveAnswerResponse>(`/adaptive-assessments/${session_id}/answer`, {
        method: "POST",
        body: JSON.stringify({ question_id, selected_answer }),
      }),
    finalize: (session_id: string) =>
      request<AdaptiveFinalizeResponse>(`/adaptive-assessments/${session_id}/finalize`, {
        method: "POST",
      }),
    sessionStatus: (session_id: string) =>
      request<AdaptiveSessionStatus>(`/adaptive-assessments/${session_id}/status`, {}, { skipCache: true }),
    history: () =>
      request<{
        session_id: string;
        competency_code: string;
        competency_name: string;
        final_score: number;
        accuracy_pct: number;
        completed_at: string;
        status: string;
      }[]>("/adaptive-assessments/history", {}, { skipCache: true }),
  },

  // ─── Government Talent & Opportunity Network namespace ──────────────────────
  talent: {
    getProfile: (options?: { skipCache?: boolean }) =>
      request<TalentProfile>("/talent/profile", {}, { ttlMs: 60_000, ...options }),
    updatePreferences: async (data: Partial<TalentPreferences>) => {
      const res = await request<TalentPreferences>("/talent/profile/preferences", {
        method: "PATCH",
        body: JSON.stringify(data),
      });
      clearApiCache("/talent");
      return res;
    },
    getOpportunities: (options?: { skipCache?: boolean }) =>
      request<UserOpportunityListResponse>("/talent/opportunities", {}, { ttlMs: 60_000, ...options }),
    getManagedOpportunities: (params?: { status?: string; department?: string }) => {
      const q = new URLSearchParams();
      if (params?.status) q.append("status", params.status);
      if (params?.department) q.append("department", params.department);
      const queryStr = q.toString() ? `?${q.toString()}` : "";
      return request<OpportunityListResponse>(`/talent/opportunities/manage${queryStr}`, {}, { skipCache: true });
    },
    getOpportunity: (opportunityId: string) =>
      request<GovernmentOpportunity>(`/talent/opportunities/${opportunityId}`),
    getMatchExplanation: (opportunityId: string) =>
      request<MatchExplanation>(`/talent/opportunities/${opportunityId}/match`, {}, { skipCache: true }),
    getOpportunityMatches: (opportunityId: string) =>
      request<OpportunityMatchResponse>(`/talent/opportunities/${opportunityId}/matches`, {}, { skipCache: true }),
    createOpportunity: (data: Partial<GovernmentOpportunity>) =>
      request<GovernmentOpportunity>("/talent/opportunities", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    updateOpportunity: (opportunityId: string, data: Partial<GovernmentOpportunity>) =>
      request<GovernmentOpportunity>(`/talent/opportunities/${opportunityId}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    publishOpportunity: (opportunityId: string) =>
      request<GovernmentOpportunity>(`/talent/opportunities/${opportunityId}/publish`, {
        method: "POST",
      }),
    deleteOpportunity: (opportunityId: string) =>
      request<void>(`/talent/opportunities/${opportunityId}`, {
        method: "DELETE",
      }),
    getAuditLogs: (params?: { target_user_id?: string; target_opportunity_id?: string }) => {
      const q = new URLSearchParams();
      if (params?.target_user_id) q.append("target_user_id", params.target_user_id);
      if (params?.target_opportunity_id) q.append("target_opportunity_id", params.target_opportunity_id);
      const queryStr = q.toString() ? `?${q.toString()}` : "";
      return request<AuditLogListResponse>(`/talent/audit${queryStr}`, {}, { skipCache: true });
    },
  },

  // ─── Model Context Protocol (MCP) Integration Layer ────────────────────────
  mcp: {
    listServers: () =>
      request<MCPServerConfig[]>("/mcp/servers", {}, { skipCache: true }),
    connectServer: (serverId: string) =>
      request<MCPServerConfig>(`/mcp/servers/${serverId}/connect`, { method: "POST" }),
    disconnectServer: (serverId: string) =>
      request<MCPServerConfig>(`/mcp/servers/${serverId}/disconnect`, { method: "POST" }),
    listTools: (serverId?: string) =>
      request<MCPTool[]>(serverId ? `/mcp/servers/${serverId}/tools` : "/mcp/tools", {}, { skipCache: true }),
    listResources: (serverId: string) =>
      request<MCPResource[]>(`/mcp/servers/${serverId}/resources`, {}, { skipCache: true }),
    listPrompts: (serverId: string) =>
      request<MCPPrompt[]>(`/mcp/servers/${serverId}/prompts`, {}, { skipCache: true }),
    executeTool: (
      serverId: string,
      toolName: string,
      args: Record<string, any>,
      userApproved: boolean = false
    ) =>
      request<MCPToolExecutionResponse>(
        `/mcp/servers/${serverId}/tools/${toolName}/execute`,
        {
          method: "POST",
          body: JSON.stringify({ arguments: args, user_approved: userApproved }),
        }
      ),
    getLogs: (limit: number = 50) =>
      request<MCPExecutionLog[]>(`/mcp/logs?limit=${limit}`, {}, { skipCache: true }),
    registerServer: (payload: {
      server_id: string;
      name: string;
      description: string;
      server_type: string;
      command?: string;
      args?: string[];
      url?: string;
      env?: Record<string, string>;
      allowed_roles?: string[];
    }) =>
      request<MCPServerConfig>("/mcp/servers", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  },

  // ─── RAG Knowledge Explorer ────────────────────────────────────────────────
  rag: {
    explore: (payload: {
      query: string;
      material_id?: string;
      competency_code?: string;
      top_k?: number;
      search_mode?: string;
    }) =>
      request<RAGExploreResponse>("/rag/explore", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  },

  // ─── Document Intelligence ─────────────────────────────────────────────────
  documentIntelligence: {
    listMaterials: () =>
      request<LearningMaterialResponse[]>("/learning-materials", {}, { skipCache: true }),
    getChunks: (materialId: string) =>
      request<DocumentChunkItem[]>(`/learning-materials/${materialId}/chunks`, {}, { skipCache: true }),
    upload: (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return request<UploadResponse>("/learning-materials/upload", {
        method: "POST",
        body: formData,
      });
    },
    reprocess: (materialId: string) =>
      request<LearningMaterialResponse>(`/learning-materials/${materialId}/reprocess`, {
        method: "POST",
      }),
  },

  explainRecommendation: (resourceId: string, competencyCode?: string) =>
    request<RecommendationExplanationDetail>("/recommendations/explain", {
      method: "POST",
      body: JSON.stringify({ resource_id: resourceId, competency_code: competencyCode }),
    }),
};

// ─── Talent Network Types ───────────────────────────────────────────────────

export type OpportunityType =
  | "TRAINER"
  | "MENTOR"
  | "KNOWLEDGE_SHARING"
  | "SUBJECT_MATTER_EXPERT"
  | "CAPACITY_BUILDING"
  | "WORKSHOP"
  | "ADVISORY"
  | "OTHER_APPROVED";

export type OpportunityStatus = "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED";

export type VisibilityLevel = "PRIVATE" | "MY_DEPARTMENT" | "AUTHORIZED_DEPARTMENTS";

export interface TalentPreferences {
  user_id: string;
  opt_in_enabled: boolean;
  visibility_level: VisibilityLevel;
  opportunity_types: OpportunityType[];
  available_for_opportunities: boolean;
  updated_at?: string;
}

export interface VerifiedCompetency {
  competency_id: string;
  competency_code: string;
  competency_name: string;
  domain?: string | null;
  current_level: number;
  required_level?: number | null;
  confidence: number;
  evidence_count: number;
  verification_status: string;
}

export interface TalentProfile {
  user_id: string;
  full_name: string;
  designation: string;
  department: string;
  employee_id: string;
  role_id?: string | null;
  role_name?: string | null;
  organization_id?: string | null;
  organization_type?: string | null;
  government_level?: string | null;
  state_ut?: string | null;
  verified_competencies: VerifiedCompetency[];
  total_competencies: number;
  average_confidence: number;
  years_experience?: number | null;
  trainer_experience: boolean;
  training_materials_count: number;
  quizzes_authored_count: number;
  learners_trained_count: number;
  completed_learning_count: number;
  knowledge_domains: string[];
  profile_readiness: number;
  preferences?: TalentPreferences | null;
}

export interface MatchedCompetency {
  competency_code: string;
  competency_name: string;
  required_level: number;
  current_level: number;
  gap: number;
  meets_requirement: boolean;
}

export interface MatchExplanation {
  eligible: boolean;
  match_score: number;
  matched_competencies: MatchedCompetency[];
  missing_competencies: string[];
  eligibility_reasons: string[];
  match_reasons: string[];
  evidence_confidence: number;
}

export interface GovernmentOpportunity {
  id: string;
  title: string;
  description: string;
  department_name: string;
  ministry_name?: string | null;
  opportunity_type: OpportunityType;
  location?: string | null;
  is_remote: boolean;
  required_roles: string[];
  required_designations: string[];
  required_competencies: {
    competency_code: string;
    minimum_level: number;
    importance: number;
  }[];
  minimum_experience_years?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  application_deadline?: string | null;
  status: OpportunityStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
  published_at?: string | null;
}

export interface UserOpportunity {
  opportunity: GovernmentOpportunity;
  match_explanation?: MatchExplanation | null;
  is_eligible: boolean;
}

export interface TalentMatch {
  user_id: string;
  full_name: string;
  designation: string;
  department: string;
  match_score: number;
  competency_match_count: number;
  evidence_confidence: number;
  eligible: boolean;
  profile_readiness?: number;
  explanation: MatchExplanation;
}

export interface OpportunityMatchResponse {
  opportunity_id: string;
  opportunity_title: string;
  total_eligible: number;
  matches: TalentMatch[];
}

export interface OpportunityListResponse {
  total: number;
  opportunities: GovernmentOpportunity[];
}

export interface UserOpportunityListResponse {
  total: number;
  opportunities: UserOpportunity[];
}

export interface TalentAuditLog {
  action: string;
  performed_by: string;
  performed_by_name: string;
  performed_by_department: string;
  target_user_id?: string | null;
  target_opportunity_id?: string | null;
  details: Record<string, any>;
  timestamp: string;
}

export interface AuditLogListResponse {
  total: number;
  logs: TalentAuditLog[];
}

// ─── Model Context Protocol (MCP) & AI Tools Types ──────────────────────────

export interface MCPServerConfig {
  server_id: string;
  name: string;
  description: string;
  server_type: "in_process" | "stdio" | "sse";
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
  status: "connected" | "disconnected" | "error" | "connecting";
  last_connected_at?: string;
  error_message?: string;
  capabilities: { tools: boolean; resources: boolean; prompts: boolean };
  allowed_roles: string[];
  is_system?: boolean;
  tools_count: number;
  resources_count: number;
  prompts_count: number;
}

export interface MCPTool {
  name: string;
  title?: string;
  description: string;
  input_schema: Record<string, any>;
  output_schema?: Record<string, any>;
  server_id: string;
  server_name: string;
  requires_approval: boolean;
  approval_prompt?: string;
  allowed_roles: string[];
}

export interface MCPResource {
  name: string;
  uri: string;
  title?: string;
  description?: string;
  mime_type?: string;
  server_id: string;
  server_name: string;
}

export interface MCPPrompt {
  name: string;
  title?: string;
  description?: string;
  arguments: Array<{ name: string; description?: string; required?: boolean }>;
  server_id: string;
  server_name: string;
}

export interface MCPToolExecutionResponse {
  execution_id: string;
  tool_name: string;
  server_id: string;
  status: "completed" | "failed" | "requires_approval";
  result?: any;
  error?: string;
  duration_ms: number;
  timestamp: string;
  requires_approval?: boolean;
  approval_message?: string;
}

export interface MCPExecutionLog {
  id: string;
  user_id: string;
  user_role: string;
  tool_name: string;
  server_id: string;
  arguments: Record<string, any>;
  status: string;
  result_preview?: string;
  error?: string;
  duration_ms: number;
  created_at: string;
}

export interface RAGPassage {
  chunk_id: string;
  material_id?: string;
  material_title: string;
  page_number?: number;
  section?: string;
  text: string;
  score: number;
  match_type: string;
  token_count?: number;
}

export interface RAGExploreResponse {
  query: string;
  passages: RAGPassage[];
  total_evaluated: number;
  retrieval_ms: number;
  search_mode_used: string;
  llm_context_preview: string;
}

export interface DocumentChunkItem {
  id: string;
  chunk_id: string;
  material_id: string;
  sequence: number;
  text: string;
  token_count: number;
  page_number?: number;
  section?: string;
  metadata?: Record<string, any>;
}

export interface RecommendationExplanationDetail {
  resource_id: string;
  title: string;
  provider: string;
  competency_code: string;
  competency_name: string;
  overall_match_score: number;
  summary: string;
  why_recommended: string;
  gap_size: number;
  current_level?: number;
  required_level?: number;
  priority?: string;
  score_breakdown: Array<{
    name: string;
    weight: number;
    score: number;
    value: number;
    description: string;
  }>;
}


