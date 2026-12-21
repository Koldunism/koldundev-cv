SET LOCAL lock_timeout = '2s';
--> statement-breakpoint
CREATE TABLE "ask_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question" text NOT NULL,
	"refused" boolean NOT NULL,
	"citations_count" integer NOT NULL,
	"latency_ms" integer NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ask_questions_question_length" CHECK (char_length("ask_questions"."question") between 1 and 500),
	CONSTRAINT "ask_questions_citations_count" CHECK ("ask_questions"."citations_count" >= 0),
	CONSTRAINT "ask_questions_latency_ms" CHECK ("ask_questions"."latency_ms" >= 0),
	CONSTRAINT "ask_questions_model_length" CHECK (char_length("ask_questions"."model") between 1 and 64)
);
--> statement-breakpoint
CREATE INDEX "ask_questions_created_at_idx" ON "ask_questions" USING btree ("created_at");