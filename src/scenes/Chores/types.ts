export type ChoreRecurrenceType = "FIXED" | "COMPLETION_BASED" | "ONE_OFF";

export const recurrenceLabels: Record<ChoreRecurrenceType, string> = {
  FIXED: "Fixed schedule",
  COMPLETION_BASED: "Completion-based",
  ONE_OFF: "One-off",
};

export type ChoreIntervalUnit = "DAYS" | "WEEKS" | "MONTHS" | "YEARS";

export type ChoreStatus = "PENDING" | "COMPLETED" | "SKIPPED";

export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type ChoreCategory = {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export type Chore = {
  id: string;
  user_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  duration_minutes: number;
  recurrence_type: ChoreRecurrenceType;
  archived: boolean;
  created_at: string;
  updated_at: string;
};

export type ChoreScheduleRule = {
  id: string;
  user_id: string;
  chore_id: string;
  recurrence_type: ChoreRecurrenceType;
  interval_value: number | null;
  interval_unit: ChoreIntervalUnit | null;
  weekdays: Weekday[];
  start_date: string;
  effective_from: string;
  effective_until: string | null;
  created_at: string;
};

export type ChoreVacation = {
  id: string;
  user_id: string;
  start_date: string;
  end_date: string;
  created_at: string;
  updated_at: string;
};

export type ChoreWithDetails = Chore & {
  chore_categories: ChoreCategory | null;
  chore_schedule_rules: ChoreScheduleRule[];
};

export type ChoreDetailsInput = {
  name: string;
  description?: string | null;
  category_id?: string | null;
  duration_minutes: number;
};

export type CreateChoreInput = ChoreDetailsInput & {
  start_date: string;
} & (
    | {
        recurrence_type: "FIXED";
        interval_value: number;
        interval_unit: "DAYS";
        weekdays?: never;
      }
    | {
        recurrence_type: "FIXED";
        interval_value: number;
        interval_unit: "WEEKS";
        weekdays: Weekday[];
      }
    | {
        recurrence_type: "COMPLETION_BASED";
        interval_value: number;
        interval_unit: ChoreIntervalUnit;
        weekdays?: never;
      }
    | {
        recurrence_type: "ONE_OFF";
        interval_value?: never;
        interval_unit?: never;
        weekdays?: never;
      }
  );

export type FixedScheduleInput =
  | {
      interval_value: number;
      interval_unit: "DAYS";
      weekdays?: never;
    }
  | {
      interval_value: number;
      interval_unit: "WEEKS";
      weekdays: Weekday[];
    };

    export type ChoreCalendarItem = ChoreOccurrence & {
  chore: Chore;
  category: ChoreCategory | null;
  schedule_rule: ChoreScheduleRule;

  display_date: string;

  is_overdue: boolean;
  is_expired: boolean;
  is_vacation: boolean;
};

export type ChoreWeek = {
  week_start: string;
  week_end: string;
  today: string;
  items: ChoreCalendarItem[];
  notes: ChoreDayNote[];
};

export type ChoreOccurrence = {
  id: string;
  user_id: string;
  chore_id: string;
  schedule_rule_id: string;
  recurrence_type: ChoreRecurrenceType;

  sequence_number: number;

  due_date: string;
  planned_date: string;
  completed_date: string | null;
  status: ChoreStatus;
  sort_order: number;

  created_at: string;
  updated_at: string;
};

export type CompletionBasedScheduleInput = {
  interval_value: number;
  interval_unit: ChoreIntervalUnit;
};

export type ChoreExportResult = {
  eligible: number;
  created: number;
  skipped: number;
};

export type ChoreHistoryEntry = {
  id: string | null;
  chore_id: string;
  schedule_rule_id: string;
  recurrence_type: ChoreRecurrenceType;
  sequence_number: number;

  due_date: string;
  planned_date: string;
  completed_date: string | null;
  display_date: string;

  status: ChoreStatus;
  duration_minutes: number;

  is_expired: boolean;
  is_vacation: boolean;
  is_generated: boolean;
};

export type ChoreHistory = {
  chore: Chore;
  history: ChoreHistoryEntry[];
  pending_occurrence: ChoreOccurrence | null;
};

export type ChoreStatistics = {
  chore_id: string;

  completed_count: number;
  skipped_count: number;
  expired_count: number;
  vacation_count: number;

  first_completed_date: string | null;
  last_completed_date: string | null;

  average_interval_days: number | null;

  completed_minutes: number;
  completion_percentage: number | null;

  next_due_date: string | null;
  next_planned_date: string | null;
};

export type ChoreWeeklyStatistics = {
  week_start: string;
  week_end: string;

  completed: number;
  skipped: number;
  expired: number;
  vacation: number;
  remaining: number;

  completed_minutes: number;
  remaining_minutes: number;
  expired_minutes: number;

  completion_percentage: number | null;
};

export type ChoreDayNote = {
  id: string;
  user_id: string;
  date: string;
  note: string;
  created_at: string;
  updated_at: string;
};