CREATE TYPE "public"."activity_event_type" AS ENUM('consent_viewed', 'consent_accepted', 'problem_opened', 'turn_submitted', 'turn_failed', 'session_completed', 'tam_started', 'tam_submitted');--> statement-breakpoint
CREATE TYPE "public"."blind_rating_label" AS ENUM('over_hinting', 'exact_match', 'under_hinting');--> statement-breakpoint
CREATE TYPE "public"."config_scope_type" AS ENUM('global', 'cohort', 'session');--> statement-breakpoint
CREATE TYPE "public"."consensus_status" AS ENUM('unanimous', 'consensus_resolved');--> statement-breakpoint
CREATE TYPE "public"."experiment_group" AS ENUM('treatment', 'control', 'pilot');--> statement-breakpoint
CREATE TYPE "public"."hint_ceiling" AS ENUM('HC0', 'HC1', 'HC2', 'HC3');--> statement-breakpoint
CREATE TYPE "public"."llm_call_status" AS ENUM('success', 'timeout', 'rate_limited', 'invalid_json', 'error');--> statement-breakpoint
CREATE TYPE "public"."llm_stage" AS ENUM('stage1_extract', 'stage2_generate', 'control_generate');--> statement-breakpoint
CREATE TYPE "public"."programming_language" AS ENUM('go', 'java');--> statement-breakpoint
CREATE TYPE "public"."session_access_event_type" AS ENUM('login_success', 'login_failed_otp', 'login_failed_pin', 'login_blocked_active_session', 'login_blocked_condition', 'login_blocked_locked', 'session_accessed', 'session_revoked_by_staff', 'session_expired', 'logout');--> statement-breakpoint
CREATE TYPE "public"."session_status" AS ENUM('active', 'completed', 'abandoned', 'invalidated');--> statement-breakpoint
CREATE TYPE "public"."soft_delete_status" AS ENUM('deleted', 'restored', 'purged');--> statement-breakpoint
CREATE TYPE "public"."tam_construct" AS ENUM('PU', 'PEOU');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('student', 'moderator', 'admin');--> statement-breakpoint
CREATE TABLE "user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" "user_role" DEFAULT 'student' NOT NULL,
	"banned" boolean DEFAULT false NOT NULL,
	"ban_reason" text,
	"ban_expires" timestamp with time zone,
	"nim" text,
	"experiment_group" "experiment_group",
	"is_excluded_from_analysis" boolean DEFAULT false NOT NULL,
	"exclusion_reason" text,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"device_fingerprint" text,
	"client_label" text,
	"last_path" text,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"lab_session_id" uuid,
	"impersonated_by" text,
	"is_revoked" boolean DEFAULT false NOT NULL,
	"revoked_by" uuid,
	"revoked_at" timestamp with time zone,
	"revoked_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session_access_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"nim" text,
	"session_id" uuid,
	"lab_session_id" uuid,
	"event_type" "session_access_event_type" NOT NULL,
	"success" boolean NOT NULL,
	"failure_reason" text,
	"ip_address" text,
	"user_agent" text,
	"device_fingerprint" text,
	"request_path" text,
	"request_id" text,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "participant_credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"nim" text NOT NULL,
	"pin_hash" text NOT NULL,
	"pin_set_at" timestamp with time zone DEFAULT now() NOT NULL,
	"failed_attempts" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"revoked_by" uuid,
	"reset_reason" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "participant_credentials_failed_attempts_check" CHECK ("participant_credentials"."failed_attempts" >= 0)
);
--> statement-breakpoint
CREATE TABLE "rbac_roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" "user_role" NOT NULL,
	"display_name" text NOT NULL,
	"description" text,
	"is_system" boolean DEFAULT true NOT NULL,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rbac_permissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"resource" text NOT NULL,
	"action" text NOT NULL,
	"description" text,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rbac_role_permissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"role_id" uuid NOT NULL,
	"permission_id" uuid NOT NULL,
	"assigned_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_role_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"assigned_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "problems" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"version" text DEFAULT 'v1.0.0' NOT NULL,
	"title" text NOT NULL,
	"language" "programming_language" NOT NULL,
	"meeting_number" integer NOT NULL,
	"topic" text NOT NULL,
	"bug_category" text NOT NULL,
	"description" text NOT NULL,
	"starter_code" text NOT NULL,
	"test_cases" jsonb NOT NULL,
	"reference_fault_location" text NOT NULL,
	"reference_solution" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_frozen" boolean DEFAULT false NOT NULL,
	"frozen_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "problems_meeting_number_check" CHECK ("problems"."meeting_number" BETWEEN 1 AND 3)
);
--> statement-breakpoint
CREATE TABLE "policy_configs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" text NOT NULL,
	"name" text NOT NULL,
	"enable_hint_ceiling" boolean DEFAULT true NOT NULL,
	"max_ceiling" "hint_ceiling" DEFAULT 'HC3' NOT NULL,
	"require_expected_output_for_hc1" boolean DEFAULT true NOT NULL,
	"require_tracing_for_hc2" boolean DEFAULT true NOT NULL,
	"require_hypothesis_for_hc3" boolean DEFAULT true NOT NULL,
	"rules_config" jsonb NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"is_frozen" boolean DEFAULT false NOT NULL,
	"frozen_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "llm_configs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"version" text NOT NULL,
	"provider" text DEFAULT 'google_gemini' NOT NULL,
	"model_id" text NOT NULL,
	"api_key_env_key" text NOT NULL,
	"temperature" double precision NOT NULL,
	"top_p" double precision NOT NULL,
	"max_output_tokens" integer,
	"timeout_ms" integer NOT NULL,
	"max_concurrency" integer NOT NULL,
	"priority" integer DEFAULT 0 NOT NULL,
	"extra_params" jsonb,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_frozen" boolean DEFAULT false NOT NULL,
	"frozen_at" timestamp with time zone,
	"cooldown_until" timestamp with time zone,
	"consecutive_failures" integer DEFAULT 0 NOT NULL,
	"last_used_at" timestamp with time zone,
	"last_rate_limited_at" timestamp with time zone,
	"last_error_code" text,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "llm_configs_temperature_check" CHECK ("llm_configs"."temperature" >= 0 AND "llm_configs"."temperature" <= 2),
	CONSTRAINT "llm_configs_top_p_check" CHECK ("llm_configs"."top_p" > 0 AND "llm_configs"."top_p" <= 1),
	CONSTRAINT "llm_configs_timeout_ms_check" CHECK ("llm_configs"."timeout_ms" > 0),
	CONSTRAINT "llm_configs_max_concurrency_check" CHECK ("llm_configs"."max_concurrency" >= 1),
	CONSTRAINT "llm_configs_max_output_tokens_check" CHECK ("llm_configs"."max_output_tokens" IS NULL OR "llm_configs"."max_output_tokens" > 0),
	CONSTRAINT "llm_configs_priority_check" CHECK ("llm_configs"."priority" >= 0),
	CONSTRAINT "llm_configs_consecutive_failures_check" CHECK ("llm_configs"."consecutive_failures" >= 0)
);
--> statement-breakpoint
CREATE TABLE "prompt_configs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" text NOT NULL,
	"default_llm_config_id" uuid,
	"stage1_system_prompt" text NOT NULL,
	"stage2_treatment_prompt" text NOT NULL,
	"control_system_prompt" text NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"is_frozen" boolean DEFAULT false NOT NULL,
	"frozen_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "consent_protocols" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" text NOT NULL,
	"title" text NOT NULL,
	"content_markdown" text NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"is_frozen" boolean DEFAULT false NOT NULL,
	"frozen_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "consent_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"consent_protocol_id" uuid,
	"protocol_version" text NOT NULL,
	"experiment_group_snapshot" "experiment_group" NOT NULL,
	"accepted" boolean DEFAULT true NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"consented_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "consent_records_accepted_check" CHECK ("consent_records"."accepted" = true)
);
--> statement-breakpoint
CREATE TABLE "lab_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"title" text NOT NULL,
	"meeting_number" integer NOT NULL,
	"target_condition" "experiment_group" NOT NULL,
	"access_gate_code_hash" text,
	"otp_lifetime_seconds" integer,
	"otp_generated_at" timestamp with time zone,
	"otp_expires_at" timestamp with time zone,
	"is_gate_open" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lab_sessions_meeting_number_check" CHECK ("lab_sessions"."meeting_number" BETWEEN 1 AND 3),
	CONSTRAINT "lab_sessions_otp_lifetime_check" CHECK ("lab_sessions"."otp_lifetime_seconds" IS NULL OR "lab_sessions"."otp_lifetime_seconds" > 0),
	CONSTRAINT "lab_sessions_otp_window_check" CHECK ("lab_sessions"."otp_expires_at" IS NULL OR "lab_sessions"."otp_generated_at" IS NULL OR "lab_sessions"."otp_expires_at" > "lab_sessions"."otp_generated_at"),
	CONSTRAINT "lab_sessions_window_check" CHECK ("lab_sessions"."starts_at" IS NULL OR "lab_sessions"."ends_at" IS NULL OR "lab_sessions"."ends_at" > "lab_sessions"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "config_bindings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"scope_type" "config_scope_type" DEFAULT 'global' NOT NULL,
	"scope_target_id" uuid,
	"target_condition" "experiment_group",
	"policy_config_id" uuid,
	"prompt_config_id" uuid,
	"llm_config_id" uuid,
	"tam_instrument_id" uuid,
	"consent_protocol_id" uuid,
	"extra_overrides" jsonb,
	"priority" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "config_bindings_scope_target_check" CHECK (("config_bindings"."scope_type" = 'global' AND "config_bindings"."scope_target_id" IS NULL) OR ("config_bindings"."scope_type" <> 'global' AND "config_bindings"."scope_target_id" IS NOT NULL)),
	CONSTRAINT "config_bindings_priority_check" CHECK ("config_bindings"."priority" >= 0)
);
--> statement-breakpoint
CREATE TABLE "tutor_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"problem_id" uuid NOT NULL,
	"lab_session_id" uuid,
	"policy_config_id" uuid,
	"prompt_config_id" uuid,
	"problem_version" text NOT NULL,
	"condition" "experiment_group" NOT NULL,
	"language" "programming_language" NOT NULL,
	"meeting_number" integer NOT NULL,
	"current_ceiling" "hint_ceiling" DEFAULT 'HC0' NOT NULL,
	"cumulative_evidence" jsonb NOT NULL,
	"turn_count" integer DEFAULT 0 NOT NULL,
	"status" "session_status" DEFAULT 'active' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tutor_sessions_meeting_number_check" CHECK ("tutor_sessions"."meeting_number" BETWEEN 1 AND 3),
	CONSTRAINT "tutor_sessions_turn_count_check" CHECK ("tutor_sessions"."turn_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "chat_turns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"blind_code" uuid DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"turn_index" integer NOT NULL,
	"student_message" text NOT NULL,
	"extracted_evidence" jsonb,
	"cumulative_evidence_snapshot" jsonb NOT NULL,
	"previous_ceiling" "hint_ceiling",
	"locked_ceiling" "hint_ceiling",
	"tutor_response" text NOT NULL,
	"prompt_config_id" uuid NOT NULL,
	"llm_config_id" uuid NOT NULL,
	"model_id" text NOT NULL,
	"latency_ms" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chat_turns_turn_index_check" CHECK ("chat_turns"."turn_index" >= 1),
	CONSTRAINT "chat_turns_latency_ms_check" CHECK ("chat_turns"."latency_ms" >= 0),
	CONSTRAINT "chat_turns_student_message_nonempty_check" CHECK (char_length(trim("chat_turns"."student_message")) > 0),
	CONSTRAINT "chat_turns_tutor_response_nonempty_check" CHECK (char_length(trim("chat_turns"."tutor_response")) > 0)
);
--> statement-breakpoint
CREATE TABLE "blind_ratings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"turn_id" uuid NOT NULL,
	"rater_id" uuid NOT NULL,
	"rater_alias" text NOT NULL,
	"label" "blind_rating_label" NOT NULL,
	"notes" text,
	"rated_duration_ms" integer,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blind_ratings_duration_check" CHECK ("blind_ratings"."rated_duration_ms" IS NULL OR "blind_ratings"."rated_duration_ms" >= 0)
);
--> statement-breakpoint
CREATE TABLE "turn_consensus_ratings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"turn_id" uuid NOT NULL,
	"final_label" "blind_rating_label" NOT NULL,
	"agreement_status" "consensus_status" NOT NULL,
	"resolved_by" uuid,
	"resolution_notes" text,
	"resolved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tam_instruments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"scale_min" integer DEFAULT 1 NOT NULL,
	"scale_max" integer DEFAULT 5 NOT NULL,
	"scale_labels" jsonb NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"is_frozen" boolean DEFAULT false NOT NULL,
	"frozen_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tam_instruments_scale_bounds_check" CHECK ("tam_instruments"."scale_min" >= 1 AND "tam_instruments"."scale_max" > "tam_instruments"."scale_min" AND "tam_instruments"."scale_max" <= 10)
);
--> statement-breakpoint
CREATE TABLE "tam_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"instrument_id" uuid NOT NULL,
	"construct" "tam_construct" NOT NULL,
	"item_code" text NOT NULL,
	"prompt_text" text NOT NULL,
	"display_order" integer NOT NULL,
	"is_required" boolean DEFAULT true NOT NULL,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tam_questions_display_order_check" CHECK ("tam_questions"."display_order" >= 1)
);
--> statement-breakpoint
CREATE TABLE "tam_responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"instrument_id" uuid NOT NULL,
	"condition" "experiment_group" NOT NULL,
	"open_feedback" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tam_item_scores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tam_response_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"score" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tam_item_scores_range_check" CHECK ("tam_item_scores"."score" >= 1 AND "tam_item_scores"."score" <= 10)
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid,
	"actor_role" "user_role",
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid,
	"before_state" jsonb,
	"after_state" jsonb,
	"reason" text,
	"request_id" text,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "llm_call_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" text NOT NULL,
	"session_id" uuid,
	"turn_id" uuid,
	"stage" "llm_stage" NOT NULL,
	"condition" "experiment_group" NOT NULL,
	"attempt_number" integer DEFAULT 1 NOT NULL,
	"prompt_config_id" uuid,
	"llm_config_id" uuid,
	"model_id" text NOT NULL,
	"temperature" double precision NOT NULL,
	"top_p" double precision NOT NULL,
	"status" "llm_call_status" NOT NULL,
	"http_status" integer,
	"error_code" text,
	"duration_ms" integer NOT NULL,
	"prompt_tokens" integer,
	"completion_tokens" integer,
	"total_tokens" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "llm_call_logs_attempt_number_check" CHECK ("llm_call_logs"."attempt_number" >= 1),
	CONSTRAINT "llm_call_logs_duration_check" CHECK ("llm_call_logs"."duration_ms" >= 0),
	CONSTRAINT "llm_call_logs_temperature_check" CHECK ("llm_call_logs"."temperature" >= 0 AND "llm_call_logs"."temperature" <= 2),
	CONSTRAINT "llm_call_logs_top_p_check" CHECK ("llm_call_logs"."top_p" > 0 AND "llm_call_logs"."top_p" <= 1),
	CONSTRAINT "llm_call_logs_tokens_check" CHECK (("llm_call_logs"."prompt_tokens" IS NULL OR "llm_call_logs"."prompt_tokens" >= 0) AND ("llm_call_logs"."completion_tokens" IS NULL OR "llm_call_logs"."completion_tokens" >= 0) AND ("llm_call_logs"."total_tokens" IS NULL OR "llm_call_logs"."total_tokens" >= 0))
);
--> statement-breakpoint
CREATE TABLE "activity_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"session_id" uuid,
	"event_type" "activity_event_type" NOT NULL,
	"metadata" jsonb,
	"request_id" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "soft_delete_archives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_type" text NOT NULL,
	"record_id" uuid NOT NULL,
	"snapshot" jsonb NOT NULL,
	"cascade_manifest" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "soft_delete_status" DEFAULT 'deleted' NOT NULL,
	"delete_reason" text,
	"deleted_by" uuid,
	"deleted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"restored_by" uuid,
	"restored_at" timestamp with time zone,
	"restore_count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "soft_delete_archives_restore_count_check" CHECK ("soft_delete_archives"."restore_count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_lab_session_id_lab_sessions_id_fk" FOREIGN KEY ("lab_session_id") REFERENCES "public"."lab_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_revoked_by_user_id_fk" FOREIGN KEY ("revoked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_access_logs" ADD CONSTRAINT "session_access_logs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_access_logs" ADD CONSTRAINT "session_access_logs_session_id_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."session"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_access_logs" ADD CONSTRAINT "session_access_logs_lab_session_id_lab_sessions_id_fk" FOREIGN KEY ("lab_session_id") REFERENCES "public"."lab_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_access_logs" ADD CONSTRAINT "session_access_logs_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participant_credentials" ADD CONSTRAINT "participant_credentials_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participant_credentials" ADD CONSTRAINT "participant_credentials_revoked_by_user_id_fk" FOREIGN KEY ("revoked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participant_credentials" ADD CONSTRAINT "participant_credentials_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rbac_roles" ADD CONSTRAINT "rbac_roles_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rbac_roles" ADD CONSTRAINT "rbac_roles_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rbac_permissions" ADD CONSTRAINT "rbac_permissions_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rbac_permissions" ADD CONSTRAINT "rbac_permissions_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rbac_role_permissions" ADD CONSTRAINT "rbac_role_permissions_role_id_rbac_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."rbac_roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rbac_role_permissions" ADD CONSTRAINT "rbac_role_permissions_permission_id_rbac_permissions_id_fk" FOREIGN KEY ("permission_id") REFERENCES "public"."rbac_permissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rbac_role_permissions" ADD CONSTRAINT "rbac_role_permissions_assigned_by_user_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_role_id_rbac_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."rbac_roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_assigned_by_user_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problems" ADD CONSTRAINT "problems_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problems" ADD CONSTRAINT "problems_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problems" ADD CONSTRAINT "problems_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problems" ADD CONSTRAINT "problems_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_configs" ADD CONSTRAINT "policy_configs_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_configs" ADD CONSTRAINT "policy_configs_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_configs" ADD CONSTRAINT "policy_configs_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_configs" ADD CONSTRAINT "policy_configs_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm_configs" ADD CONSTRAINT "llm_configs_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm_configs" ADD CONSTRAINT "llm_configs_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm_configs" ADD CONSTRAINT "llm_configs_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm_configs" ADD CONSTRAINT "llm_configs_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prompt_configs" ADD CONSTRAINT "prompt_configs_default_llm_config_id_llm_configs_id_fk" FOREIGN KEY ("default_llm_config_id") REFERENCES "public"."llm_configs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prompt_configs" ADD CONSTRAINT "prompt_configs_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prompt_configs" ADD CONSTRAINT "prompt_configs_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prompt_configs" ADD CONSTRAINT "prompt_configs_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prompt_configs" ADD CONSTRAINT "prompt_configs_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_protocols" ADD CONSTRAINT "consent_protocols_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_protocols" ADD CONSTRAINT "consent_protocols_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_protocols" ADD CONSTRAINT "consent_protocols_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_protocols" ADD CONSTRAINT "consent_protocols_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_consent_protocol_id_consent_protocols_id_fk" FOREIGN KEY ("consent_protocol_id") REFERENCES "public"."consent_protocols"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_sessions" ADD CONSTRAINT "lab_sessions_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_sessions" ADD CONSTRAINT "lab_sessions_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_sessions" ADD CONSTRAINT "lab_sessions_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_sessions" ADD CONSTRAINT "lab_sessions_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "config_bindings" ADD CONSTRAINT "config_bindings_policy_config_id_policy_configs_id_fk" FOREIGN KEY ("policy_config_id") REFERENCES "public"."policy_configs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "config_bindings" ADD CONSTRAINT "config_bindings_prompt_config_id_prompt_configs_id_fk" FOREIGN KEY ("prompt_config_id") REFERENCES "public"."prompt_configs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "config_bindings" ADD CONSTRAINT "config_bindings_llm_config_id_llm_configs_id_fk" FOREIGN KEY ("llm_config_id") REFERENCES "public"."llm_configs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "config_bindings" ADD CONSTRAINT "config_bindings_tam_instrument_id_tam_instruments_id_fk" FOREIGN KEY ("tam_instrument_id") REFERENCES "public"."tam_instruments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "config_bindings" ADD CONSTRAINT "config_bindings_consent_protocol_id_consent_protocols_id_fk" FOREIGN KEY ("consent_protocol_id") REFERENCES "public"."consent_protocols"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "config_bindings" ADD CONSTRAINT "config_bindings_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "config_bindings" ADD CONSTRAINT "config_bindings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "config_bindings" ADD CONSTRAINT "config_bindings_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "config_bindings" ADD CONSTRAINT "config_bindings_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutor_sessions" ADD CONSTRAINT "tutor_sessions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutor_sessions" ADD CONSTRAINT "tutor_sessions_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutor_sessions" ADD CONSTRAINT "tutor_sessions_lab_session_id_lab_sessions_id_fk" FOREIGN KEY ("lab_session_id") REFERENCES "public"."lab_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutor_sessions" ADD CONSTRAINT "tutor_sessions_policy_config_id_policy_configs_id_fk" FOREIGN KEY ("policy_config_id") REFERENCES "public"."policy_configs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutor_sessions" ADD CONSTRAINT "tutor_sessions_prompt_config_id_prompt_configs_id_fk" FOREIGN KEY ("prompt_config_id") REFERENCES "public"."prompt_configs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutor_sessions" ADD CONSTRAINT "tutor_sessions_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutor_sessions" ADD CONSTRAINT "tutor_sessions_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_turns" ADD CONSTRAINT "chat_turns_session_id_tutor_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."tutor_sessions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_turns" ADD CONSTRAINT "chat_turns_prompt_config_id_prompt_configs_id_fk" FOREIGN KEY ("prompt_config_id") REFERENCES "public"."prompt_configs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_turns" ADD CONSTRAINT "chat_turns_llm_config_id_llm_configs_id_fk" FOREIGN KEY ("llm_config_id") REFERENCES "public"."llm_configs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blind_ratings" ADD CONSTRAINT "blind_ratings_turn_id_chat_turns_id_fk" FOREIGN KEY ("turn_id") REFERENCES "public"."chat_turns"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blind_ratings" ADD CONSTRAINT "blind_ratings_rater_id_user_id_fk" FOREIGN KEY ("rater_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blind_ratings" ADD CONSTRAINT "blind_ratings_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blind_ratings" ADD CONSTRAINT "blind_ratings_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turn_consensus_ratings" ADD CONSTRAINT "turn_consensus_ratings_turn_id_chat_turns_id_fk" FOREIGN KEY ("turn_id") REFERENCES "public"."chat_turns"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turn_consensus_ratings" ADD CONSTRAINT "turn_consensus_ratings_resolved_by_user_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turn_consensus_ratings" ADD CONSTRAINT "turn_consensus_ratings_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turn_consensus_ratings" ADD CONSTRAINT "turn_consensus_ratings_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_instruments" ADD CONSTRAINT "tam_instruments_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_instruments" ADD CONSTRAINT "tam_instruments_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_instruments" ADD CONSTRAINT "tam_instruments_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_instruments" ADD CONSTRAINT "tam_instruments_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_questions" ADD CONSTRAINT "tam_questions_instrument_id_tam_instruments_id_fk" FOREIGN KEY ("instrument_id") REFERENCES "public"."tam_instruments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_questions" ADD CONSTRAINT "tam_questions_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_questions" ADD CONSTRAINT "tam_questions_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_responses" ADD CONSTRAINT "tam_responses_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_responses" ADD CONSTRAINT "tam_responses_instrument_id_tam_instruments_id_fk" FOREIGN KEY ("instrument_id") REFERENCES "public"."tam_instruments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_responses" ADD CONSTRAINT "tam_responses_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_responses" ADD CONSTRAINT "tam_responses_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_item_scores" ADD CONSTRAINT "tam_item_scores_tam_response_id_tam_responses_id_fk" FOREIGN KEY ("tam_response_id") REFERENCES "public"."tam_responses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tam_item_scores" ADD CONSTRAINT "tam_item_scores_question_id_tam_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."tam_questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm_call_logs" ADD CONSTRAINT "llm_call_logs_session_id_tutor_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."tutor_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm_call_logs" ADD CONSTRAINT "llm_call_logs_turn_id_chat_turns_id_fk" FOREIGN KEY ("turn_id") REFERENCES "public"."chat_turns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm_call_logs" ADD CONSTRAINT "llm_call_logs_prompt_config_id_prompt_configs_id_fk" FOREIGN KEY ("prompt_config_id") REFERENCES "public"."prompt_configs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm_call_logs" ADD CONSTRAINT "llm_call_logs_llm_config_id_llm_configs_id_fk" FOREIGN KEY ("llm_config_id") REFERENCES "public"."llm_configs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_session_id_tutor_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."tutor_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "soft_delete_archives" ADD CONSTRAINT "soft_delete_archives_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "soft_delete_archives" ADD CONSTRAINT "soft_delete_archives_restored_by_user_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "user_email_unique_idx" ON "user" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "user_nim_active_unique_idx" ON "user" USING btree ("nim") WHERE "user"."nim" IS NOT NULL AND "user"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "user_role_group_idx" ON "user" USING btree ("role","experiment_group");--> statement-breakpoint
CREATE INDEX "user_deleted_at_idx" ON "user" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "session_token_unique_idx" ON "session" USING btree ("token");--> statement-breakpoint
CREATE UNIQUE INDEX "session_one_active_per_user_idx" ON "session" USING btree ("user_id") WHERE "session"."is_revoked" = false;--> statement-breakpoint
CREATE INDEX "session_user_expires_idx" ON "session" USING btree ("user_id","expires_at");--> statement-breakpoint
CREATE INDEX "session_lab_session_idx" ON "session" USING btree ("lab_session_id");--> statement-breakpoint
CREATE INDEX "session_live_monitor_idx" ON "session" USING btree ("is_revoked","lab_session_id","last_seen_at");--> statement-breakpoint
CREATE INDEX "session_access_logs_user_occurred_idx" ON "session_access_logs" USING btree ("user_id","occurred_at");--> statement-breakpoint
CREATE INDEX "session_access_logs_nim_occurred_idx" ON "session_access_logs" USING btree ("nim","occurred_at");--> statement-breakpoint
CREATE INDEX "session_access_logs_lab_occurred_idx" ON "session_access_logs" USING btree ("lab_session_id","occurred_at");--> statement-breakpoint
CREATE INDEX "session_access_logs_event_occurred_idx" ON "session_access_logs" USING btree ("event_type","occurred_at");--> statement-breakpoint
CREATE INDEX "session_access_logs_occurred_id_idx" ON "session_access_logs" USING btree ("occurred_at","id");--> statement-breakpoint
CREATE INDEX "account_user_id_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "account_provider_account_unique_idx" ON "account" USING btree ("provider_id","account_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "verification_expires_at_idx" ON "verification" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "participant_credentials_user_active_unique_idx" ON "participant_credentials" USING btree ("user_id") WHERE "participant_credentials"."revoked_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "participant_credentials_nim_active_unique_idx" ON "participant_credentials" USING btree ("nim") WHERE "participant_credentials"."revoked_at" IS NULL;--> statement-breakpoint
CREATE INDEX "participant_credentials_locked_until_idx" ON "participant_credentials" USING btree ("locked_until");--> statement-breakpoint
CREATE UNIQUE INDEX "rbac_roles_name_active_unique_idx" ON "rbac_roles" USING btree ("name") WHERE "rbac_roles"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "rbac_roles_deleted_at_idx" ON "rbac_roles" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "rbac_permissions_code_active_unique_idx" ON "rbac_permissions" USING btree ("code") WHERE "rbac_permissions"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "rbac_permissions_resource_action_active_idx" ON "rbac_permissions" USING btree ("resource","action") WHERE "rbac_permissions"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "rbac_permissions_deleted_at_idx" ON "rbac_permissions" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "rbac_role_permissions_pair_unique_idx" ON "rbac_role_permissions" USING btree ("role_id","permission_id");--> statement-breakpoint
CREATE INDEX "rbac_role_permissions_permission_idx" ON "rbac_role_permissions" USING btree ("permission_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_role_assignments_pair_unique_idx" ON "user_role_assignments" USING btree ("user_id","role_id");--> statement-breakpoint
CREATE INDEX "user_role_assignments_role_idx" ON "user_role_assignments" USING btree ("role_id");--> statement-breakpoint
CREATE UNIQUE INDEX "problems_code_version_active_unique_idx" ON "problems" USING btree ("code","version") WHERE "problems"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "problems_lang_meeting_active_idx" ON "problems" USING btree ("language","meeting_number","is_active");--> statement-breakpoint
CREATE INDEX "problems_frozen_idx" ON "problems" USING btree ("is_frozen","is_active");--> statement-breakpoint
CREATE INDEX "problems_deleted_at_idx" ON "problems" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "policy_configs_version_active_unique_idx" ON "policy_configs" USING btree ("version") WHERE "policy_configs"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "policy_configs_active_frozen_idx" ON "policy_configs" USING btree ("is_active","is_frozen");--> statement-breakpoint
CREATE INDEX "policy_configs_deleted_at_idx" ON "policy_configs" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "llm_configs_name_active_unique_idx" ON "llm_configs" USING btree ("name") WHERE "llm_configs"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "llm_configs_routing_idx" ON "llm_configs" USING btree ("is_active","priority","cooldown_until","last_used_at");--> statement-breakpoint
CREATE INDEX "llm_configs_frozen_idx" ON "llm_configs" USING btree ("is_frozen","is_active");--> statement-breakpoint
CREATE INDEX "llm_configs_deleted_at_idx" ON "llm_configs" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "prompt_configs_version_active_unique_idx" ON "prompt_configs" USING btree ("version") WHERE "prompt_configs"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "prompt_configs_active_frozen_idx" ON "prompt_configs" USING btree ("is_active","is_frozen");--> statement-breakpoint
CREATE INDEX "prompt_configs_deleted_at_idx" ON "prompt_configs" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "consent_protocols_version_active_unique_idx" ON "consent_protocols" USING btree ("version") WHERE "consent_protocols"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "consent_protocols_active_frozen_idx" ON "consent_protocols" USING btree ("is_active","is_frozen");--> statement-breakpoint
CREATE INDEX "consent_protocols_deleted_at_idx" ON "consent_protocols" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "consent_records_user_protocol_unique_idx" ON "consent_records" USING btree ("user_id","protocol_version");--> statement-breakpoint
CREATE INDEX "consent_records_consented_at_idx" ON "consent_records" USING btree ("consented_at");--> statement-breakpoint
CREATE UNIQUE INDEX "lab_sessions_code_active_unique_idx" ON "lab_sessions" USING btree ("code") WHERE "lab_sessions"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "lab_sessions_condition_gate_idx" ON "lab_sessions" USING btree ("target_condition","is_gate_open","otp_expires_at");--> statement-breakpoint
CREATE INDEX "lab_sessions_gate_active_idx" ON "lab_sessions" USING btree ("is_active","is_gate_open","meeting_number");--> statement-breakpoint
CREATE INDEX "lab_sessions_deleted_at_idx" ON "lab_sessions" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "config_bindings_global_all_active_unique_idx" ON "config_bindings" USING btree ("scope_type") WHERE "config_bindings"."scope_type" = 'global' AND "config_bindings"."target_condition" IS NULL AND "config_bindings"."is_active" = true AND "config_bindings"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "config_bindings_global_cond_active_unique_idx" ON "config_bindings" USING btree ("scope_type","target_condition") WHERE "config_bindings"."scope_type" = 'global' AND "config_bindings"."target_condition" IS NOT NULL AND "config_bindings"."is_active" = true AND "config_bindings"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "config_bindings_scope_lookup_idx" ON "config_bindings" USING btree ("scope_type","scope_target_id","target_condition","is_active","priority");--> statement-breakpoint
CREATE INDEX "config_bindings_deleted_at_idx" ON "config_bindings" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tutor_sessions_user_problem_active_unique_idx" ON "tutor_sessions" USING btree ("user_id","problem_id") WHERE "tutor_sessions"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "tutor_sessions_user_problem_created_idx" ON "tutor_sessions" USING btree ("user_id","problem_id","created_at");--> statement-breakpoint
CREATE INDEX "tutor_sessions_condition_created_idx" ON "tutor_sessions" USING btree ("condition","created_at");--> statement-breakpoint
CREATE INDEX "tutor_sessions_status_deleted_idx" ON "tutor_sessions" USING btree ("status","deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "chat_turns_session_turn_unique_idx" ON "chat_turns" USING btree ("session_id","turn_index");--> statement-breakpoint
CREATE UNIQUE INDEX "chat_turns_blind_code_unique_idx" ON "chat_turns" USING btree ("blind_code");--> statement-breakpoint
CREATE INDEX "chat_turns_created_id_idx" ON "chat_turns" USING btree ("created_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "blind_ratings_turn_rater_active_unique_idx" ON "blind_ratings" USING btree ("turn_id","rater_id") WHERE "blind_ratings"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "blind_ratings_rater_created_idx" ON "blind_ratings" USING btree ("rater_id","created_at");--> statement-breakpoint
CREATE INDEX "blind_ratings_deleted_at_idx" ON "blind_ratings" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "turn_consensus_ratings_turn_active_unique_idx" ON "turn_consensus_ratings" USING btree ("turn_id") WHERE "turn_consensus_ratings"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "turn_consensus_ratings_status_idx" ON "turn_consensus_ratings" USING btree ("agreement_status","resolved_at");--> statement-breakpoint
CREATE INDEX "turn_consensus_ratings_deleted_at_idx" ON "turn_consensus_ratings" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tam_instruments_version_active_unique_idx" ON "tam_instruments" USING btree ("version") WHERE "tam_instruments"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "tam_instruments_active_idx" ON "tam_instruments" USING btree ("is_active","deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tam_questions_instrument_code_active_unique_idx" ON "tam_questions" USING btree ("instrument_id","item_code") WHERE "tam_questions"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "tam_questions_instrument_order_idx" ON "tam_questions" USING btree ("instrument_id","display_order");--> statement-breakpoint
CREATE INDEX "tam_questions_deleted_at_idx" ON "tam_questions" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tam_responses_user_instrument_active_unique_idx" ON "tam_responses" USING btree ("user_id","instrument_id") WHERE "tam_responses"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "tam_responses_condition_submitted_idx" ON "tam_responses" USING btree ("condition","submitted_at");--> statement-breakpoint
CREATE INDEX "tam_responses_deleted_at_idx" ON "tam_responses" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tam_item_scores_response_question_unique_idx" ON "tam_item_scores" USING btree ("tam_response_id","question_id");--> statement-breakpoint
CREATE INDEX "tam_item_scores_question_idx" ON "tam_item_scores" USING btree ("question_id");--> statement-breakpoint
CREATE INDEX "audit_logs_entity_created_idx" ON "audit_logs" USING btree ("entity_type","entity_id","created_at");--> statement-breakpoint
CREATE INDEX "audit_logs_actor_created_idx" ON "audit_logs" USING btree ("actor_id","created_at");--> statement-breakpoint
CREATE INDEX "audit_logs_action_created_idx" ON "audit_logs" USING btree ("action","created_at");--> statement-breakpoint
CREATE INDEX "audit_logs_created_id_idx" ON "audit_logs" USING btree ("created_at","id");--> statement-breakpoint
CREATE INDEX "llm_call_logs_session_created_idx" ON "llm_call_logs" USING btree ("session_id","created_at");--> statement-breakpoint
CREATE INDEX "llm_call_logs_status_created_idx" ON "llm_call_logs" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "llm_call_logs_config_created_idx" ON "llm_call_logs" USING btree ("llm_config_id","created_at");--> statement-breakpoint
CREATE INDEX "llm_call_logs_request_id_idx" ON "llm_call_logs" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "llm_call_logs_created_id_idx" ON "llm_call_logs" USING btree ("created_at","id");--> statement-breakpoint
CREATE INDEX "activity_events_user_occurred_idx" ON "activity_events" USING btree ("user_id","occurred_at");--> statement-breakpoint
CREATE INDEX "activity_events_session_occurred_idx" ON "activity_events" USING btree ("session_id","occurred_at");--> statement-breakpoint
CREATE INDEX "activity_events_type_occurred_idx" ON "activity_events" USING btree ("event_type","occurred_at");--> statement-breakpoint
CREATE INDEX "activity_events_occurred_id_idx" ON "activity_events" USING btree ("occurred_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "soft_delete_archives_active_record_unique_idx" ON "soft_delete_archives" USING btree ("entity_type","record_id") WHERE "soft_delete_archives"."status" = 'deleted';--> statement-breakpoint
CREATE INDEX "soft_delete_archives_status_deleted_idx" ON "soft_delete_archives" USING btree ("status","deleted_at");--> statement-breakpoint
CREATE INDEX "soft_delete_archives_entity_record_idx" ON "soft_delete_archives" USING btree ("entity_type","record_id");--> statement-breakpoint
CREATE INDEX "soft_delete_archives_expires_at_idx" ON "soft_delete_archives" USING btree ("expires_at");