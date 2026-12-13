import { supabase } from "@/supabaseClient";
import type { FetchResult, FetchResultWithData } from "@/types";
import type {
  ChoreWithDetails,
  ChoreCategory,
  CreateChoreInput,
  Chore,
  ChoreDetailsInput,
  FixedScheduleInput,
  ChoreWeek,
  CompletionBasedScheduleInput,
  ChoreCalendarItem,
  ChoreVacation,
  ChoreExportResult,
  ChoreHistory,
  ChoreStatistics,
  ChoreWeeklyStatistics,
  ChoreDayNote,
} from "./types";
import { formatDateForApi } from "../Dashboard/server";

export async function getChoreCategories(): Promise<
  FetchResultWithData<ChoreCategory[]>
> {
  const { data, error } = await supabase
    .from("chore_categories")
    .select("*")
    .order("name");

  if (error) {
    return "ERROR";
  }

  return data as ChoreCategory[];
}

export async function createChoreCategory(
  name: string,
): Promise<FetchResultWithData<ChoreCategory>> {
  const { data, error } = await supabase
    .from("chore_categories")
    .insert({
      name: name.trim(),
    })
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data as ChoreCategory;
}

export async function updateChoreCategory(
  id: string,
  name: string,
): Promise<FetchResultWithData<ChoreCategory>> {
  const { data, error } = await supabase
    .from("chore_categories")
    .update({
      name: name.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data as ChoreCategory;
}

export async function deleteChoreCategory(id: string): Promise<FetchResult> {
  const { error } = await supabase
    .from("chore_categories")
    .delete()
    .eq("id", id);

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function getChores(
  archived = false,
): Promise<FetchResultWithData<ChoreWithDetails[]>> {
  const details = "*, chore_categories(*), chore_schedule_rules(*)";
  const chores = supabase.from("chores");
  const query = (
    archived
      ? chores.select(details)
      : chores.select(`${details}, completed_occurrences:chore_occurrences()`)
  )
    .eq("archived", archived)
    .order("name");

  if (!archived) {
    // The empty embed lets PostgREST filter by occurrence status without returning history.
    query
      .eq("completed_occurrences.status", "COMPLETED")
      .or("recurrence_type.neq.ONE_OFF,completed_occurrences.is.null");
  }

  const { data, error } = await query;

  if (error) {
    return "ERROR";
  }

  return data as ChoreWithDetails[];
}

export async function getChore(
  id: string,
): Promise<FetchResultWithData<ChoreWithDetails>> {
  const { data, error } = await supabase
    .from("chores")
    .select(
      `
      *,
      chore_categories(*),
      chore_schedule_rules(*)
    `,
    )
    .eq("id", id)
    .single();

  if (error) {
    return "ERROR";
  }

  return data as ChoreWithDetails;
}

export async function createChore(
  values: CreateChoreInput,
): Promise<FetchResultWithData<string>> {
  const { data, error } = await supabase.rpc("create_chore", {
    p_name: values.name,
    p_recurrence_type: values.recurrence_type,
    p_start_date: values.start_date,
    p_duration_minutes: values.duration_minutes,
    p_category_id: values.category_id ?? null,
    p_description: values.description ?? null,
    p_interval_value: values.interval_value ?? null,
    p_interval_unit: values.interval_unit ?? null,
    p_weekdays: values.weekdays ?? [],
  });

  if (error) {
    return "ERROR";
  }

  return data as string;
}

export async function updateChore(
  id: string,
  values: ChoreDetailsInput,
): Promise<FetchResultWithData<Chore>> {
  const { data, error } = await supabase
    .from("chores")
    .update({
      name: values.name.trim(),
      description: values.description?.trim() || null,
      category_id: values.category_id ?? null,
      duration_minutes: values.duration_minutes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data as Chore;
}

export async function updateFixedChoreSchedule(
  choreId: string,
  values: FixedScheduleInput,
): Promise<FetchResultWithData<string>> {
  const { data, error } = await supabase.rpc("update_fixed_chore_schedule", {
    p_chore_id: choreId,
    p_interval_value: values.interval_value,
    p_interval_unit: values.interval_unit,
    p_weekdays: values.weekdays ?? [],
    p_today: formatDateForApi(),
  });

  if (error) {
    return "ERROR";
  }

  return data as string;
}

export async function deleteChore(id: string): Promise<FetchResult> {
  const { error } = await supabase.from("chores").delete().eq("id", id);

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export function getLatestScheduleRule(chore: ChoreWithDetails) {
  return (
    chore.chore_schedule_rules.find((rule) => rule.effective_until === null) ??
    null
  );
}

export function getActiveScheduleRule(
  chore: ChoreWithDetails,
  date = formatDateForApi(),
) {
  return (
    chore.chore_schedule_rules.find(
      (rule) =>
        rule.effective_from <= date &&
        (rule.effective_until === null || rule.effective_until > date),
    ) ?? null
  );
}

export async function getChoreWeek(
  weekStart: string,
): Promise<FetchResultWithData<ChoreWeek>> {
  const { data, error } = await supabase.rpc("get_chore_week", {
    p_week_start: weekStart,
    p_today: formatDateForApi(),
  });

  if (error) {
    return "ERROR";
  }

  return data as ChoreWeek;
}

export async function completeChore(
  occurrenceId: string,
  completedDate = formatDateForApi(),
): Promise<FetchResultWithData<string>> {
  const { data, error } = await supabase.rpc("complete_chore", {
    p_occurrence_id: occurrenceId,
    p_completed_date: completedDate,
  });

  if (error) {
    return "ERROR";
  }

  return data as string;
}

export async function undoChoreCompletion(
  occurrenceId: string,
): Promise<FetchResultWithData<string>> {
  const { data, error } = await supabase.rpc("undo_chore_completion", {
    p_occurrence_id: occurrenceId,
  });

  if (error) {
    return "ERROR";
  }

  return data as string;
}

export async function updateChoreCompletionDate(
  occurrenceId: string,
  completedDate: string,
): Promise<FetchResultWithData<string>> {
  const { data, error } = await supabase.rpc("update_chore_completion_date", {
    p_occurrence_id: occurrenceId,
    p_completed_date: completedDate,
  });

  if (error) {
    return "ERROR";
  }

  return data as string;
}

export async function skipChore(
  occurrenceId: string,
): Promise<FetchResultWithData<string>> {
  const { data, error } = await supabase.rpc("skip_chore", {
    p_occurrence_id: occurrenceId,
  });

  if (error) {
    return "ERROR";
  }

  return data as string;
}

export async function undoChoreSkip(
  occurrenceId: string,
): Promise<FetchResultWithData<string>> {
  const { data, error } = await supabase.rpc("undo_chore_skip", {
    p_occurrence_id: occurrenceId,
  });

  if (error) {
    return "ERROR";
  }

  return data as string;
}

export async function updateCompletionBasedChoreSchedule(
  choreId: string,
  values: CompletionBasedScheduleInput,
): Promise<FetchResultWithData<string>> {
  const { data, error } = await supabase.rpc(
    "update_completion_based_chore_schedule",
    {
      p_chore_id: choreId,
      p_interval_value: values.interval_value,
      p_interval_unit: values.interval_unit,
    },
  );

  if (error) {
    return "ERROR";
  }

  return data as string;
}

export async function rescheduleChore(
  occurrenceId: string,
  plannedDate: string,
): Promise<FetchResultWithData<string>> {
  const { data, error } = await supabase.rpc("reschedule_chore", {
    p_occurrence_id: occurrenceId,
    p_planned_date: plannedDate,
  });

  if (error) {
    return "ERROR";
  }

  return data as string;
}

export async function reorderChores(
  occurrenceIds: string[],
): Promise<FetchResult> {
  const { error } = await supabase.rpc("reorder_chores", {
    p_occurrence_ids: occurrenceIds,
  });

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function getOverdueChores(): Promise<
  FetchResultWithData<ChoreCalendarItem[]>
> {
  const { data, error } = await supabase.rpc("get_overdue_chores", {
    p_today: formatDateForApi(),
  });

  if (error) {
    return "ERROR";
  }

  return data as ChoreCalendarItem[];
}

export async function getChoreVacation(): Promise<
  FetchResultWithData<ChoreVacation | null>
> {
  const { data, error } = await supabase
    .from("chore_vacations")
    .select("*")
    .gte("end_date", formatDateForApi())
    .order("start_date")
    .limit(1)
    .maybeSingle();

  if (error) {
    return "ERROR";
  }

  return data as ChoreVacation | null;
}

export async function saveChoreVacation(
  startDate: string,
  endDate: string,
): Promise<FetchResultWithData<string>> {
  const { data, error } = await supabase.rpc("save_chore_vacation", {
    p_start_date: startDate,
    p_end_date: endDate,
  });

  if (error) {
    return "ERROR";
  }

  return data as string;
}

export async function deleteChoreVacation(id: string): Promise<FetchResult> {
  const { error } = await supabase
    .from("chore_vacations")
    .delete()
    .eq("id", id);

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function getChoreVacationHistory(): Promise<
  FetchResultWithData<ChoreVacation[]>
> {
  const { data, error } = await supabase
    .from("chore_vacations")
    .select("*")
    .lt("end_date", formatDateForApi())
    .order("start_date", { ascending: false });

  if (error) {
    return "ERROR";
  }

  return data as ChoreVacation[];
}

export async function getChoreVacationsForWeek(
  weekStart: string,
  weekEnd: string,
): Promise<FetchResultWithData<ChoreVacation[]>> {
  const { data, error } = await supabase
    .from("chore_vacations")
    .select("*")
    .lte("start_date", weekEnd)
    .gte("end_date", weekStart);

  if (error) {
    return "ERROR";
  }

  return data as ChoreVacation[];
}

export async function setChoreArchived(
  choreId: string,
  archived: boolean,
): Promise<FetchResult> {
  const { error } = await supabase.rpc("set_chore_archived", {
    p_chore_id: choreId,
    p_archived: archived,
  });

  if (error) return "ERROR";

  return "SUCCESS";
}

export async function exportChoresToTodos(
  startDate: string,
  endDate: string,
): Promise<FetchResultWithData<ChoreExportResult>> {
  const { data, error } = await supabase.rpc("export_chores_to_todos", {
    p_start_date: startDate,
    p_end_date: endDate,
  });

  if (error) {
    return "ERROR";
  }

  return data as ChoreExportResult;
}

export async function exportChoreDayToTodos(
  date: string,
): Promise<FetchResultWithData<ChoreExportResult>> {
  return exportChoresToTodos(date, date);
}

export async function exportChoreWeekToTodos(
  weekStart: string,
  weekEnd: string,
): Promise<FetchResultWithData<ChoreExportResult>> {
  return exportChoresToTodos(weekStart, weekEnd);
}

export async function getChoreHistory(
  choreId: string,
): Promise<FetchResultWithData<ChoreHistory>> {
  const { data, error } = await supabase.rpc("get_chore_history", {
    p_chore_id: choreId,
  });

  if (error) {
    return "ERROR";
  }

  return data as ChoreHistory;
}

export async function getChoreStatistics(
  choreId: string,
): Promise<FetchResultWithData<ChoreStatistics>> {
  const { data, error } = await supabase.rpc("get_chore_statistics", {
    p_chore_id: choreId,
  });

  if (error) {
    return "ERROR";
  }

  return data as ChoreStatistics;
}

export async function getChoreStatisticsOptions(): Promise<
  FetchResultWithData<Pick<Chore, "id" | "name">[]>
> {
  const { data, error } = await supabase
    .from("chores")
    .select("id, name")
    .order("name");

  if (error) return "ERROR";

  return data;
}

export async function getChoreWeeklyStatistics(
  weekStart: string,
  weekCount = 12,
): Promise<FetchResultWithData<ChoreWeeklyStatistics[]>> {
  const { data, error } = await supabase.rpc("get_chore_weekly_statistics", {
    p_week_start: weekStart,
    p_week_count: weekCount,
  });

  if (error) {
    return "ERROR";
  }

  return data as ChoreWeeklyStatistics[];
}

export async function deleteChoreHistoryEntry(
  occurrenceId: string,
): Promise<FetchResult> {
  const { error } = await supabase.rpc("delete_chore_history_entry", {
    p_occurrence_id: occurrenceId,
  });

  if (error) return "ERROR";

  return "SUCCESS";
}

export async function saveChoreDayNote(
  date: string,
  note: string,
): Promise<FetchResultWithData<ChoreDayNote>> {
  const trimmedNote = note.trim();

  if (!trimmedNote) {
    throw new Error("Note cannot be empty");
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!authData.user) {
    throw new Error("Unauthorized");
  }

  const { data, error } = await supabase
    .from("chore_day_notes")
    .upsert(
      {
        user_id: authData.user.id,
        date,
        note: trimmedNote,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "user_id,date",
      },
    )
    .select("*")
    .single();

  if (error) return "ERROR";

  return data as ChoreDayNote;
}

export async function deleteChoreDayNote(date: string): Promise<FetchResult> {
  const { error } = await supabase
    .from("chore_day_notes")
    .delete()
    .eq("date", date);

  if (error) return "ERROR";

  return "SUCCESS";
}
