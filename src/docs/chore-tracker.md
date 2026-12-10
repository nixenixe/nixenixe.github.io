# Chore & Maintenance Tracker — Frontend Technical Specification

## 1. Project context

We are adding a chore and household maintenance tracker to an existing personal life administration application.

Existing tech stack:
- React
- TypeScript
- Vite
- Chakra UI v3
- React Hook Form
- Supabase (PostgreSQL, authentication, RLS and RPC functions)

Follow existing project conventions for components, API calls, state management, forms, styling, routing, notifications and error handling. Reuse existing components and utilities wherever possible.

All data is user-specific. Supabase authentication and RLS handle user ownership.

Recurrence calculations and occurrence mutations are handled by the backend. Avoid duplicating recurrence logic in the frontend.

## 2. Feature overview

The chore tracker consists of:

- Weekly calendar overview.
- Chore definitions and management page.
- Category management.
- Outstanding chores from previous weeks.
- Chore completion history.
- Vacation mode.
- Statistics.
- Integration with the existing internal todo list.
- Integration with the existing dashboard.

The primary interface is a weekly calendar with individual chore boxes that can be dragged between days and reordered.

Chores should be small, individually completable tasks rather than large projects. Subtasks, checklists and priorities are not needed.

## 3. Recurrence types

### FIXED

Tasks that follow a predetermined schedule, independently of when they are completed.

Supported recurrence patterns:
- Every day.
- Every X days.
- Every week on one or multiple selected weekdays.
- Every X weeks on one or multiple selected weekdays.

Examples:
- Clean toilet every Monday.
- Vacuum every Monday and Thursday.
- Change bedding every other Friday.
- Water plants every three days.

Rules:
- Completing a task early or late does not change future occurrences.
- Rescheduling an individual occurrence only affects that occurrence.
- Occurrences can only be rescheduled within their original Monday–Sunday week.
- Completion dates must also be within the original week.
- Multiple occurrences of the same chore can be planned for the same day.
- Unfinished occurrences expire at the end of their week.
- Expired occurrences remain visible as unfinished in historical weeks.
- Expired occurrences do not appear in the outstanding chores list.
- Users can navigate backwards and register forgotten completions.
- Permanently changing a recurrence rule takes effect from the following week.
- Historical recurrence rules are preserved.
- Future rescheduling overrides affected by a permanent schedule change are discarded.

Fixed monthly and yearly recurrence are not supported.

### COMPLETION_BASED

Tasks whose next occurrence depends on the actual completion date.

Supported interval units:
- Days
- Weeks
- Calendar months
- Calendar years

Any positive integer interval is supported.

Examples:
- Clean oven every three months.
- Descale kettle every 32 days.
- Clean filter every two weeks.

Rules:
- The user selects the first due date when creating the chore.
- There can only be one pending occurrence per chore.
- Completing an occurrence creates the next occurrence based on the actual completion date plus the recurrence interval.
- Rescheduling can happen within or across weeks.
- Rescheduling does not change the original due date.
- Future recurrence projections are relative to the rescheduled date until the task is completed.
- Skipping an occurrence creates the next occurrence based on the planned date plus the interval.
- Undoing the latest completion or skip deletes the generated successor, including any rescheduling associated with it.
- Editing the latest completion date recalculates the next occurrence and resets its planned date.
- Editing older completion dates does not affect the next occurrence.
- Historical completion dates cannot cross previous or subsequent resolved occurrences.
- Unfinished occurrences do not expire.
- Outstanding occurrences from previous weeks appear in a separate list.
- Only the next pending occurrence is displayed, rather than projecting an indefinite series of future occurrences.

Calendar month arithmetic is performed by PostgreSQL. For example, January 31 plus one month becomes February 28 in a non-leap year.

### ONE_OFF

Non-recurring chores.

Rules:
- A planned date is required.
- Can be rescheduled within or across weeks.
- Does not generate a successor upon completion.
- Can become overdue.
- Appears in the outstanding chores list if unfinished from a previous week.
- Can be completed and undone.
- Cannot be skipped; delete it instead.
- Completed one-off chores should be hidden from the chore definitions page.
- Completed one-off chores remain in historical calendar views and statistics.

## 4. Database structure

The following tables already exist in Supabase:

### chore_categories

- id: UUID
- user_id: UUID
- name: string
- created_at: timestamp
- updated_at: timestamp

Categories are optional and freely defined by the user. Category names are unique per user, ignoring case and surrounding whitespace.

Deleting a category leaves its chores uncategorized.

Category colors are handled by the frontend rather than stored in Supabase.

### chores

- id: UUID
- user_id: UUID
- category_id: UUID | null
- name: string
- description: string | null
- duration_minutes: integer
- recurrence_type: FIXED | COMPLETION_BASED | ONE_OFF
- archived: boolean
- created_at: timestamp
- updated_at: timestamp

This table contains the reusable chore definition, not individual calendar occurrences.

Changing name, description, duration or category also changes how historical occurrences are displayed.

Changing between recurrence types is not supported initially. Archive the old chore and create a new one instead.

### chore_schedule_rules

- id: UUID
- user_id: UUID
- chore_id: UUID
- recurrence_type: FIXED | COMPLETION_BASED | ONE_OFF
- interval_value: integer | null
- interval_unit: DAYS | WEEKS | MONTHS | YEARS | null
- weekdays: number[]
- start_date: date
- effective_from: date
- effective_until: date | null
- created_at: timestamp

Schedule rules are versioned so permanent recurrence changes do not alter historical schedules.

effective_until is exclusive.

The latest rule has effective_until = null, but may not be active yet if its effective_from date is in the future.

Weekdays use ISO numbering:
- Monday = 1
- Tuesday = 2
- Wednesday = 3
- Thursday = 4
- Friday = 5
- Saturday = 6
- Sunday = 7

For fixed daily intervals, weekdays is empty.

For fixed weekly intervals, weekdays must contain at least one weekday.

For completion-based and one-off tasks, weekdays is empty.

For one-off tasks, interval_value and interval_unit are null.

### chore_occurrences

- id: UUID
- user_id: UUID
- chore_id: UUID
- schedule_rule_id: UUID
- recurrence_type: FIXED | COMPLETION_BASED | ONE_OFF
- sequence_number: integer
- due_date: date
- planned_date: date
- completed_date: date | null
- status: PENDING | COMPLETED | SKIPPED
- sort_order: integer
- created_at: timestamp
- updated_at: timestamp

An occurrence represents an individual task in the calendar.

Important date distinctions:
- due_date: originally calculated recurrence date.
- planned_date: date the user currently intends to perform the task.
- completed_date: actual completion date.

Do not overwrite due_date when rescheduling an occurrence.

sequence_number preserves the order of completion-based occurrences independently of edited dates.

Fixed occurrences are uniquely identified in the database by chore_id and due_date.

### chore_vacations

- id: UUID
- user_id: UUID
- start_date: date
- end_date: date
- created_at: timestamp
- updated_at: timestamp

Currently supports one vacation period per user. Vacation management and preservation of historical vacation periods will be finalized in a later backend stage.

### Existing todos table

The existing todos table has been extended with:

chore_occurrence_id: UUID | null

There can only be one linked todo per occurrence.

Deleting a todo does not delete its chore occurrence.

Deleting a chore or occurrence cascade-deletes its linked todo.

## 5. TypeScript types

The following types have been defined for the frontend.

```ts
export type ChoreRecurrenceType =
  | "FIXED"
  | "COMPLETION_BASED"
  | "ONE_OFF";

export type ChoreIntervalUnit =
  | "DAYS"
  | "WEEKS"
  | "MONTHS"
  | "YEARS";

export type ChoreStatus =
  | "PENDING"
  | "COMPLETED"
  | "SKIPPED";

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
};

export type ChoreDetailsInput = {
  name: string;
  description?: string | null;
  category_id?: string | null;
  duration_minutes: number;
};

export type CreateChoreInput =
  ChoreDetailsInput & {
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
```

Reuse the existing types in the project rather than redefining them.

## 6. Existing frontend API functions

### Chore categories

```ts
getChoreCategories(): Promise<ChoreCategory[]>

createChoreCategory(
  name: string
): Promise<ChoreCategory>

updateChoreCategory(
  id: string,
  name: string
): Promise<ChoreCategory>

deleteChoreCategory(
  id: string
): Promise<void>
```

### Chore definitions

```ts
getChores(
  archived?: boolean
): Promise<ChoreWithDetails[]>

getChore(
  id: string
): Promise<ChoreWithDetails>

createChore(
  values: CreateChoreInput
): Promise<string>

updateChore(
  id: string,
  values: ChoreDetailsInput
): Promise<Chore>

updateFixedChoreSchedule(
  choreId: string,
  values: FixedScheduleInput
): Promise<string>

deleteChore(
  id: string
): Promise<void>
```

createChore returns the chore definition ID.

updateFixedChoreSchedule returns the new schedule rule ID.

updateChore only updates the definition's name, duration, category and description, not its recurrence rule.

### Weekly calendar

```ts
getChoreWeek(
  weekStart: string
): Promise<ChoreWeek>
```

weekStart must be a Monday in YYYY-MM-DD format.

The endpoint automatically:
- Generates missing fixed occurrences for the requested week.
- Preserves existing occurrence IDs.
- Preserves manually rescheduled occurrences.
- Includes completed occurrences according to their completion dates.
- Includes nested chore, category and schedule rule data.
- Calculates overdue, expired and vacation states.
- Sorts occurrences by display_date, sort_order, chore name and ID.

Calling this endpoint multiple times does not create duplicate occurrences.

Fetching future or historical weeks is supported.

Unlike ordinary read-only API calls, this endpoint may create missing fixed occurrences. This is intentional.

### Occurrence actions

```ts
completeChore(
  occurrenceId: string,
  completedDate?: string
): Promise<string>

undoChoreCompletion(
  occurrenceId: string
): Promise<string>

updateChoreCompletionDate(
  occurrenceId: string,
  completedDate: string
): Promise<string>

skipChore(
  occurrenceId: string
): Promise<string>

undoChoreSkip(
  occurrenceId: string
): Promise<string>
```

All five functions return the occurrence ID.

completeChore defaults to today's local date.

Always pass the occurrence ID, not the chore definition ID, when performing occurrence actions.

Refetch affected calendar and history queries after mutations. Completion-based mutations may also affect a different week because they generate or update successor occurrences.

Never directly update occurrence statuses through the Supabase table API. Use the existing RPC wrappers, as these handle recurrence, validation and transactional changes.

### Backend RPC names

The frontend API wrappers use these existing Supabase RPC functions:

- create_chore
- update_fixed_chore_schedule
- get_chore_week
- complete_chore
- undo_chore_completion
- update_chore_completion_date
- skip_chore
- undo_chore_skip

Internal backend helpers:
- calculate_next_chore_date
- generate_fixed_chore_occurrences
- apply_chore_action

Use the existing frontend wrappers instead of calling internal backend helpers directly.

## 7. Date handling

All date-only values sent to Supabase must use YYYY-MM-DD.

Use the existing formatDateForApi utility.

Do not use toISOString().slice(0, 10) to format local calendar dates, since converting to UTC can produce the wrong date.

Avoid parsing YYYY-MM-DD into a Date object as UTC when displaying or manipulating local calendar dates.

Week structure:
- Monday is the first day.
- Sunday is the last day.
- Use calendar-day arithmetic rather than adding fixed millisecond durations.
- Support previous week, next week and return to current week navigation.

Backend completion-date validation uses Europe/Oslo.

Display formatting can use nb-NO or the application's existing display locale.

## 8. Weekly calendar requirements

The main chore page should display a weekly calendar.

### Calendar header

The Calendar tab uses the shared WeekNavigation and WeekPicker controls from Meal planner: initialize to the current ISO week, navigate with previous/next arrows, select a week with the picker, and return using This week.

- Selected week/date range.
- Previous week navigation.
- Next week navigation.
- Return to current week.
- Current weekday indication.
- Weekly completion percentage.
- Completed and remaining estimated workload.
- Export all eligible chores for the selected week.
- Filters.

### Day columns

Day columns are unboxed, with a single vertical separator between adjacent days and no outer day borders, rounded backgrounds or horizontal header dividers. Today remains indicated by its badge.

The calendar stretches to fill the available viewport height below the page controls, within the shared header/footer layout. Day columns and separators stretch with it. Longer chore lists can grow the page rather than being clipped; the outstanding section remains below the calendar on smaller screens.

The calendar route uses the full available page width, compact outer padding and footer spacing, and tightly spaced day contents. There is no visible Chores heading; a visually hidden page heading remains for accessibility. Tabs sit on the left of the week controls in one compact bar, wrapping only when space is limited. Desktop outstanding chores use a narrow 14rem sidebar so the seven day columns receive most of the width; other scenes retain their existing page dimensions.

The Calendar tab loads the selected week using getChoreWeek and groups occurrence cards by the returned display_date. Each day shows pending chores first, followed by completed and skipped chores, preserving endpoint ordering within both groups. This automatic display ordering applies after status changes and undo, without calling reorderChores for resolved occurrences. Monday–Sunday columns show weekday/date headings and a Today indication, and scroll horizontally on narrow screens. Loading uses a small spinner in reserved space at the right of the week bar, not a full-page spinner. Refreshing after mutations keeps the current calendar and cards mounted until replacement data arrives. Refresh errors retain the visible cards with an explicit stale-data warning and retry action. Card actions are disabled while loading or showing a refresh error to prevent changes based on stale statuses. Changing weeks never displays another week's cards. Empty weeks have an explicit message.

Cards show the chore name, estimated duration, recurrence type and applicable completed/skipped/overdue/expired/vacation/rescheduled indicators. Category badges are replaced by pastel-colored left borders derived from the category ID, shared by all its occurrences and consistent across weeks, category renames and changes to the other visible categories. Uncategorized chores have a neutral border. The category name remains available on hover and in the card's accessible label. Completed, skipped and vacation cards are muted. Cards are separate components keyed by occurrence.id; day containers expose their date and cards expose their occurrence ID for future dnd-kit integration. Dragging and reordering are not enabled yet.

Pending cards have a check icon button that calls completeChore with the occurrence ID. For cards on today or an earlier date, it uses the displayed calendar date directly. Future cards open a calendar popover with Confirm and Cancel buttons, defaulting to today and allowing a completion date on or before today. Fixed-schedule chores must remain within their original due-date ISO week; if that week has not started yet, no completion date is available. The calendar remains open after selection until confirmation or cancellation. Controls are disabled while saving; failures keep the popover open for retry and show an error notification. Success closes the popover and refreshes the selected week, including generated successor occurrences. Completed and skipped cards do not show the completion button.

Recurrence types use an icon before the chore name instead of a tag: calendar for fixed schedules, repeat for completion-based chores and pin for one-off chores. Icons include an accessible label and hover title identifying the type.

Cards use compact padding and spacing between details to reduce their height. Card action icon buttons remain square and do not shrink. Completion and skip actions sit at the bottom right below the chore details, with skip before done so done is rightmost. These actions wrap when space is limited. On sortable cards, the recurrence icon to the left of the chore name doubles as a 24px square drag handle. Other cards show the same icon without a drag control.

Pending completion-based and one-off cards, including outstanding chores, also have a reschedule icon button before skip/done. Fixed chores do not show this button; they can still be dragged within their original week. The button opens a calendar popover prefilled with the planned date, with Confirm and Cancel buttons, allowing past or future dates across weeks. Confirm requires a valid, changed date and calls rescheduleChore with the occurrence ID, preserving the due date. Controls and dismissal are disabled while saving. Success refreshes both queries; failures retain the popover and selected date and show an error for retry.

Each day should display:
- Weekday and date.
- Estimated total and remaining workload.
- Chore occurrence boxes.
- Export eligible chores for that day.

### Chore boxes

Each box should display appropriate information:
- Chore name.
- Category, if present.
- Estimated duration.
- Recurrence type or recurrence indicator.
- Completion control.
- Overdue/expired/skipped/vacation state.
- Rescheduling indication when relevant.
- Context menu for additional actions.
- Drag handle where applicable.

Use existing design tokens and components.

Completed chores must remain visible, but visually muted or otherwise clearly marked as completed.

### Grouping occurrences

Always group calendar items using display_date.

Do not group exclusively by due_date or planned_date.

Display-date rules:

| Status | Display date |
|---|---|
| PENDING | planned_date |
| COMPLETED | completed_date |
| SKIPPED | planned_date |

This means a chore planned on Monday but completed on Tuesday appears on Tuesday after completion.

Undoing completion returns it to its original planned date.

Example grouping helper:

```ts
export function groupChoresByDate(
  items: ChoreCalendarItem[],
): Record<string, ChoreCalendarItem[]> {
  return items.reduce<
    Record<string, ChoreCalendarItem[]>
  >((groups, item) => {
    (groups[item.display_date] ??= []).push(item);
    return groups;
  }, {});
}
```

Use occurrence.id as the React key and drag-and-drop identifier. Do not use chore.id, since multiple occurrences of the same chore can exist in the same week or on the same day.

### Drag and drop

The intended behaviour is:

- Drag an unfinished occurrence from one day to another.
- Update planned_date, not due_date.
- Reorder occurrences within a day.
- Ordering changes affect individual occurrences only.
- Fixed occurrences cannot leave their original week.
- Completion-based and one-off occurrences can move to other weeks.
- Outstanding occurrences from previous weeks can be dragged into the current calendar.
- Permanently changing the recurring schedule is a separate action from drag and drop.

Backend rescheduling and ordering RPCs are not implemented yet. Prepare frontend structure for these capabilities, but do not invent RPC names or use direct database updates as a substitute.

## 9. Status and action handling

Stored statuses:
- PENDING
- COMPLETED
- SKIPPED

Calculated states returned by the calendar endpoint:
- is_overdue
- is_expired
- is_vacation

These calculated states are not separate stored statuses.

### Pending

Normal unfinished occurrence.

Available actions:
- Complete today.
- Complete on a selected date.
- Skip, unless ONE_OFF.
- Reschedule (future backend).
- Export to todos, if eligible (future backend).

Pending fixed and completion-based calendar cards have a skip icon button opening a confirmation popover. Cancel closes without saving; Skip chore calls skipChore with the occurrence ID. One-off, completed and skipped cards do not show it. Card actions and popover dismissal are disabled while saving. Success closes the popover and refreshes the selected week, including successor occurrences generated by completion-based skipping; errors notify the user and keep the confirmation open to retry.

### Overdue

Pending and past its planned date.

Tasks remain on their planned dates. They must not automatically move forward to today.

### Expired

An unfinished fixed occurrence from a previous week.

- Remains visible in historical calendar views.
- Does not appear in the outstanding list.
- Can be marked completed retroactively within its original week.
- Cannot be exported as a current todo.

### Completed

- Display on completed_date.
- Allow editing the completion date.
- Allow undoing completion.
- Visually indicate completion.

For completion-based chores, only the latest resolved occurrence can be undone. Older completion dates can still be edited.

Completed calendar cards have a completion-actions icon opening a calendar popover prefilled with the existing completion date. Save date calls updateChoreCompletionDate with the occurrence ID and chosen date; Undo completion calls undoChoreCompletion with the occurrence ID. Future dates and dates outside a fixed chore's original due-date ISO week are not allowed. Cancel closes without saving. Actions and dismissal are disabled while a request is pending. Success closes the popover and refreshes the selected week; errors leave it open and notify the user. Backend restrictions, including completion-based history ordering and undo eligibility, remain authoritative.

### Skipped

- Display on planned_date.
- Visually distinguish from completed and ordinary unfinished tasks.
- Allow undoing skip.
- Do not include in remaining workload.
- For completion-based chores, only the latest resolved occurrence can be restored.

Skipped recurring calendar cards have a square undo-skip icon button opening a confirmation popover. Cancel closes without changing the chore; Undo skip calls undoChoreSkip with the occurrence ID. For completion-based chores, the confirmation explains that the generated successor and its rescheduling are removed. Actions and dismissal are disabled while saving. Success closes the popover and refreshes the selected week; errors notify the user and keep the confirmation open for retry. Backend eligibility checks remain authoritative, including the latest-resolved-occurrence restriction for completion-based chores.

### Vacation

- Pending fixed-schedule occurrence affected by vacation mode.
- Render visibly muted.
- Do not include in normal remaining workload.
- Do not export to todos.
- Still allow completion if the user chooses to complete it.

### Completion date validation

- Cannot be in the future.
- Can be earlier than the original due date.
- Fixed occurrences must be completed within their original week.
- Completion-based occurrence dates must preserve chronological order.
- Backend errors should be displayed using the application's existing error handling.

## 10. Chore definitions page

A separate page for managing reusable chore definitions.

The Chores list tab loads active definitions with getChores and displays each in a box with its name, optional category and description, estimated duration and recurrence type. Include loading, empty and error states, with a retry control for failed requests.
The search field filters the loaded list by chore name, description, or category, without another request.
The sort dropdown orders the visible chores by name, category, or estimated duration. Category sorting puts uncategorized chores last.
Category and recurrence-type filters can be combined with search and sorting. The category filter includes an Uncategorized option.
List cards use the same category-colored left border as calendar cards, and the category badge uses that same color. The shared 12-color palette is assigned by ID order across all saved categories, not just those visible. Renaming or filtering does not change colors; adding or deleting a category can reassign them. Colors repeat beyond 12 categories. Uncategorized chores have a neutral border and no category badge.
List cards also show the calendar's recurrence icon to the left of the chore name. Recurrence badges are blue for fixed schedules, teal for completion-based chores, and purple for one-off chores.

A separate categories section loads with getChoreCategories beside the definitions, separated by a divider. On narrow screens it stacks below the definitions. Category loading and errors do not block the chore list.

The button beside the Categories heading opens an add-category dialog with a required name. Save with createChoreCategory, report failures, and refresh the categories after a successful save.

Each category has edit and delete icon buttons. Editing reuses the name dialog; deletion requires a confirmation popover explaining that assigned chores become uncategorized. Refresh categories and chore definitions after changes.

Suggested functionality:
- List active chores.
- View archived chores.
- Search by name.
- Filter by category and recurrence type.
- Create chore.
- Edit chore details.
- Edit recurrence rule.
- View completion history.
- Archive/unarchive recurring chores.
- Permanently delete chores with confirmation.

getChores hides one-off definitions with a completed occurrence from the Chores list tab. Pending one-offs and recurring chores remain visible. Completed occurrences are preserved in calendar history, and the archived query is unchanged.

### Create/edit form

The Add chore button above the definitions opens a dialog using createChore. After saving, close the dialog and refresh the definitions list. Preserve form values and show an error if saving fails.

Fields:
- Name, required.
- Category, optional.
- Estimated duration in minutes.
- Description/notes, optional.
- Recurrence type.
- Start/first due date, required.
- Recurrence interval value, when applicable.
- Recurrence interval unit, when applicable.
- Weekday selection, for fixed weekly schedules only.

Use conditional fields based on recurrence type.

For FIXED:
- Unit can be DAYS or WEEKS.
- Interval value must be positive.
- Weekly recurrence requires at least one selected weekday.
- Daily recurrence does not accept weekday selection.

For COMPLETION_BASED:
- Units can be DAYS, WEEKS, MONTHS or YEARS.
- Interval value must be positive.
- First due date required.
- No weekday selection.
- No historical completion registration during creation.

For ONE_OFF:
- Planned/start date required.
- No interval value.
- No interval unit.
- No weekday selection.

Do not offer subtasks or priority settings.

### Permanent schedule changes

When editing a fixed recurrence rule, communicate that the change takes effect from the following week.

Fixed-schedule definition boxes have an edit icon that opens the chore form, prefilled from the definition and latest schedule rule. Save details with updateChore and call updateFixedChoreSchedule only when the rule changes. Recurrence type and original start date cannot be edited here. Report partial saves explicitly and refresh definitions when closing after details have been saved.

Completion-based definition boxes use the same edit form and partial-save handling, with updateCompletionBasedChoreSchedule for interval changes. Allow days, weeks, months and years, without weekday selection. Do not display the fixed-schedule next-week notice for completion-based chores.

Dragging a task in the calendar must never permanently change its recurrence rule.

Display the current and upcoming recurrence rule separately if a new rule has been scheduled but is not yet effective.

Useful helpers:

```ts
export function getLatestScheduleRule(
  chore: ChoreWithDetails,
) {
  return chore.chore_schedule_rules.find(
    (rule) => rule.effective_until === null,
  ) ?? null;
}

export function getActiveScheduleRule(
  chore: ChoreWithDetails,
  date: string,
) {
  return chore.chore_schedule_rules.find(
    (rule) =>
      rule.effective_from <= date &&
      (
        rule.effective_until === null ||
        rule.effective_until > date
      ),
  ) ?? null;
}
```

## 11. Outstanding chores from previous weeks

A separate section alongside or below the weekly calendar.

Should contain:
- Pending completion-based occurrences from previous weeks.
- Pending one-off occurrences from previous weeks.

Should not contain:
- Fixed occurrences.
- Completed occurrences.
- Skipped occurrences.
- Tasks from earlier days in the current week.

Show the original due date, planned date, name, category and estimated duration.

Allow dragging an outstanding task into the current week to reschedule it.

The Calendar tab loads this section with getOverdueChores, independently of the selected calendar week. It appears to the right of the calendar on wide screens and below it on smaller screens. Reuse ChoreCalendarCard with the same category colors and occurrence actions, displaying both original due and planned dates. The endpoint remains responsible for excluding fixed, archived, completed, skipped and current-week occurrences.

Long outstanding lists scroll independently, leaving the section heading and messages above the list.

The week-bar spinner covers both queries. Keep outstanding cards visible while refreshing; show explicit empty, error and stale-data states with retry. Successful occurrence mutations refetch both the weekly calendar and outstanding chores. Dragging is not enabled yet.

## 12. Vacation mode

One configurable vacation date range per user.

Intended behaviour:
- Fixed occurrences within the vacation range are visibly muted and effectively skipped.
- They do not count against the completion percentage.
- Vacation applies according to planned_date.
- Fixed schedules resume normally after vacation.
- Completion-based tasks remain outstanding.
- One-off tasks remain unchanged.
- Users can still complete chores during vacation.
- Shortening or deleting a vacation restores affected tasks to their normal state.
- No per-chore vacation exclusions.

The Calendar toolbar has a Vacation mode button just left of the outstanding-chores toggle. Its dialog loads and prefills any current or upcoming vacation. Both dates are required, and the end date can be the same as or later than the start date. Saving creates or updates the period and refreshes the weekly calendar and outstanding chores. A failed save keeps the dialog and dates available for retry.

The dialog labels the saved period as Current vacation or Upcoming vacation above the form. It also shows a separate read-only history of past vacations, newest first. History loads on open and can be retried independently without resetting the form.

Delete vacation next to the saved period opens a confirmation. Confirming deletes the current or upcoming period and refreshes the calendar and outstanding chores. A failed deletion leaves the period and confirmation available for retry. Past periods cannot be deleted from this dialog.

## 13. Todo list integration

Integration is with the application's existing internal todo list, not Todoist.

Support both:
- Export unfinished eligible chores for a selected day.
- Export unfinished eligible chores for a selected week.

Each exported todo references a specific chore occurrence through chore_occurrence_id.

Rules:
- Repeated exports cannot create duplicates.
- Completing a linked todo completes the occurrence.
- Completing an occurrence completes its linked todo.
- Undoing completion in either feature updates both.
- Deleting a todo leaves the occurrence unchanged.
- A deleted todo can be exported again if its occurrence remains eligible.
- Deleting a completed todo does not erase completion history.
- Skipping or deleting an occurrence deletes its linked todo.
- Expired unfinished fixed occurrences must have their outstanding linked todos removed.
- Changing the chore name or duration updates its linked todos.
- Editing a todo's title or duration does not modify its chore definition.
- Previous-week outstanding chores must be rescheduled before exporting.
- Vacation, expired, skipped and completed occurrences are excluded from exports.

Todo synchronization will be implemented in Supabase, not in frontend state.

The database reference and uniqueness constraint already exist, but export functions and synchronization triggers are not implemented yet.

Do not implement manual synchronization between frontend chore and todo API calls.

## 14. Completion history

Each recurring chore should have an accessible history view.

Display relevant information:
- Original due date.
- Planned date.
- Actual completion date.
- Completed/skipped/unfinished status.
- Estimated duration.
- Next due date.
- Last completed date.
- Average time between completions.

Users should be able to:
- Edit historical completion dates.
- Undo the latest completion where permitted.
- Undo skips where permitted.
- Delete historical entries once the corresponding backend functionality is available.

Editing historical dates must not corrupt subsequent recurrence calculations.

Archived chores retain their completed history. Pending and skipped occurrences should be hidden from calendar views while archived.

Completion-date edits are already implemented.

A dedicated history endpoint and historical entry deletion are not implemented yet.

## 15. Statistics and workload calculations

The Statistics tab at `/chores/statistics` shows totals and a weekly breakdown for all chores, or a summary for one chore. Periods of 4, 12, 26, 52 or 104 weeks include the current ISO week. The overall completion rate uses combined counts, not an average of weekly rates. Finite periods for individual chores use their history; All time uses the individual statistics endpoint. The chore selector includes archived and completed one-off definitions.

Estimated durations are sufficient. Do not introduce actual time tracking.

Useful statistics:
- Completed chores per week.
- Completion percentage.
- Estimated completed workload.
- Estimated remaining workload.
- Number of expired unfinished chores.
- Last completion date for individual chores.
- Average interval between completions.

Category-specific statistics are not needed.

Manually skipped and vacation tasks are excluded from completion percentage calculations.

Expired unfinished tasks count against completion percentage.

Completed tasks contribute to the week in which they were actually completed.

For the current weekly calendar, calculations can be made using the items returned by getChoreWeek.

```ts
export function getChoreSummary(
  items: ChoreCalendarItem[],
) {
  const completed = items.filter(
    (item) => item.status === "COMPLETED",
  );

  const remaining = items.filter(
    (item) =>
      item.status === "PENDING" &&
      !item.is_expired &&
      !item.is_vacation,
  );

  const expired = items.filter(
    (item) => item.is_expired,
  );

  const skipped = items.filter(
    (item) => item.status === "SKIPPED",
  );

  const vacation = items.filter(
    (item) => item.is_vacation,
  );

  const getDuration = (
    items: ChoreCalendarItem[],
  ) =>
    items.reduce(
      (sum, item) =>
        sum + item.chore.duration_minutes,
      0,
    );

  const relevantCount =
    completed.length +
    remaining.length +
    expired.length;

  return {
    total: items.length,
    completed: completed.length,
    remaining: remaining.length,
    expired: expired.length,
    skipped: skipped.length,
    vacation: vacation.length,
    completedMinutes: getDuration(completed),
    remainingMinutes: getDuration(remaining),
    expiredMinutes: getDuration(expired),
    totalMinutes: getDuration(items),
    completionPercentage:
      relevantCount > 0
        ? Math.round(
            (completed.length / relevantCount) * 100,
          )
        : null,
  };
}
```

Use the same helper for individual days or entire weeks.

Prefer calculating weekly totals from the full week's data rather than filtered display data, unless filtered statistics are explicitly intended.

Historical aggregate statistics will need a dedicated backend endpoint, since fixed occurrences are generated lazily and unvisited weeks may not yet have database occurrence records.

## 16. Filters

The weekly calendar should support filtering by:
- Category.
- Recurrence type.
- Completion status.

Filtering should only affect presentation, not modify or reschedule underlying occurrences.

## 17. Archive and delete behaviour

Archiving:
- Stops future recurrence.
- Hides outstanding occurrences.
- Hides skipped occurrences.
- Preserves completed history.

Unarchiving:
- Fixed chores resume their normal recurrence schedule.
- Completion-based chores calculate their next date from their last resolved occurrence.
- Completion-based chores with no history restore their original first due date.
- An overdue date can appear in the outstanding list.

Deletion:
- Permanently removes the definition.
- Removes schedule rules and occurrences.
- Removes completion history.
- Removes linked todos.
- Requires confirmation.

Recurring chores have Delete chore to the right of Archive chore in the edit dialog footer. One-off chores keep their delete icon on the definition box. Both use a confirmation popover that explains the permanent removal, calls deleteChore on confirmation, and refreshes the definitions after success.

Archive/unarchive RPCs are not yet implemented. Do not implement archive by directly toggling archived, because recurrence history requires additional handling.

## 18. Dashboard integration

The application has an existing get_dashboard RPC and dashboard page.

Eventually add a chore widget containing:
- Chores planned for today.
- Today's completed and remaining chores.
- Remaining estimated duration.
- Outstanding chores from previous weeks.
- Relevant overdue chores.

Dashboard backend integration has not been implemented yet.

## 19. Backend implementation status

### Already implemented or supplied

- Database tables.
- RLS and permissions.
- Category CRUD.
- Chore creation.
- Chore definition retrieval.
- Chore detail editing.
- Chore deletion.
- Permanent fixed recurrence changes.
- Fixed recurrence engine.
- Weekly calendar endpoint.
- Calculated calendar states.
- Completion-based date calculation.
- Complete occurrence.
- Undo completion.
- Edit completion date.
- Skip occurrence.
- Undo skip.
- Todo occurrence reference and uniqueness constraint.
- Occurrence sequence numbers.

### Not yet implemented

- Rescheduling occurrences.
- Persisting manual sort order.
- Editing completion-based recurrence intervals.
- Archive/unarchive recurrence handling.
- Completed one-off filtering in definitions.
- Vacation CRUD and historical vacation preservation.
- Todo export functions.
- Two-way todo synchronization.
- Expired todo cleanup.
- Dedicated completion history endpoint.
- Deleting individual historical occurrences.
- Historical statistics endpoint.
- Dashboard integration.

Do not assume the unimplemented endpoints already exist. Build the frontend around the available API functions and prepare extensible components for subsequent backend stages.

## 20. Frontend implementation guidance

- Inspect existing project conventions before adding new files or components.
- Reuse the application's existing Chakra UI components and design tokens.
- Reuse existing API utilities and authentication context.
- Prefer TypeScript discriminated unions for recurrence forms.
- Use React Hook Form for create/edit forms.
- Separate chore definitions from occurrence-specific components and actions.
- Keep recurrence calculations in Supabase.
- Use occurrence IDs for calendar actions.
- Refetch or invalidate affected data after successful mutations.
- Consider that mutations may affect multiple weeks.
- Handle loading, empty and error states consistently.
- Use confirmation dialogs for destructive actions.
- Do not automatically modify tasks merely because a day has passed.
- Do not create duplicate local recurrence records.
- Avoid direct database writes that bypass recurrence RPCs.
- Support responsive layouts and accessible keyboard alternatives to drag and drop.

The overall goal is a practical, low-maintenance household planner that helps distribute chores throughout the week without requiring unnecessary logging or administrative work.

Backend update — Chore tracker stages 6 and 7

The following API functions are now available:

```ts
rescheduleChore(
  occurrenceId: string,
  plannedDate: string
): Promise<string>

reorderChores(
  occurrenceIds: string[]
): Promise<void>

getOverdueChores(): Promise<ChoreCalendarItem[]>
```

Rescheduling rules:
- Use occurrence IDs, not chore definition IDs.
- Dates must be YYYY-MM-DD.
- Only pending occurrences can be moved.
- Fixed occurrences must remain within their original Monday–Sunday week.
- Completion-based and one-off occurrences can move across weeks.
- Rescheduling modifies planned_date but preserves due_date.
- Moving to another day places the occurrence at the bottom of that day.
- Rescheduling does not modify permanent recurrence rules.

Sorting rules:
- Pass an ordered array of all pending occurrence IDs for a single day.
- Calendar drag handles support same-day ordering and moving pending chores between days in the displayed week, including empty days. Cross-day drops call rescheduleChore and append to the destination day's pending group, above completed/skipped chores; they do not also reorder it.
- Focus the handle and use up/down arrow keys to reorder, or left/right arrow keys to move to an adjacent day within the displayed week.
- Saving keeps cards visible and shows the week-bar spinner. Failed saves restore the previous order and show an error.
- While a move is saving, keep the card visible on its original day with the week-bar spinner. Refresh both queries after success; report failures and leave the card on its original day.
- The backend assigns sort_order starting at zero.
- Completed and skipped occurrences cannot be manually reordered.
- When filters are active, ensure the submitted ordering includes hidden pending occurrences too.
- For moving and reordering simultaneously, call rescheduleChore first, then reorderChores.

Outstanding chores:
- The section starts expanded. An accessible toggle in the week bar collapses/reopens it; collapsing removes the sidebar column (or its row on small screens) so the calendar fills the space.
- Collapsing closes card popovers but retains fetched data and continues normal background refreshes. Reopening does not itself refetch.
- getOverdueChores returns ChoreCalendarItem[], using the same structure as the weekly calendar.
- Includes pending completion-based and one-off occurrences planned before the current week's Monday.
- Excludes fixed, archived, completed and skipped chores.
- Earlier days in the current week are excluded.
- Hide outstanding occurrences already shown in the selected calendar week, including historical weeks. Match by occurrence ID, not due date or chore definition ID. Preserve the remaining endpoint order and show the empty state when no outstanding cards remain.
- Reuse existing calendar task components for outstanding tasks.
- Dragging an outstanding task into the calendar calls rescheduleChore.
- Outstanding drag handles are available when viewing the actual current week. Drop onto any day, including an empty day, to append the chore there; outstanding cards are not drop targets and cannot be reordered.
- Focus an outstanding chore's handle and press Enter to move it to today as a keyboard alternative.
- Keep the outstanding card visible and disabled while saving and refreshing both queries. Failed moves leave it outstanding and show an error.

Refetch/invalidate weekly calendar and outstanding chore queries after mutations. Moving across weeks may affect both source and destination weeks.

Server wrappers use FetchResultWithData<T> for data-returning operations and FetchResult for operations without data. Database errors return "ERROR"; successful reordering and deletion return "SUCCESS". This includes rescheduling, outstanding queries and vacation operations. getChoreVacation returns null when there is no current or upcoming vacation. Callers must check "ERROR" before reporting success or refreshing; rejected requests also use the existing error UI.

No new database columns or TypeScript types are required.

Backend update — Chore tracker stage 8

The following frontend API functions are now available:

```ts
getChoreVacation(): Promise<ChoreVacation | null>

saveChoreVacation(
  startDate: string,
  endDate: string
): Promise<string>

deleteChoreVacation(
  id: string
): Promise<void>

getChoreVacationHistory(): Promise<ChoreVacation[]>

setChoreArchived(
  choreId: string,
  archived: boolean
): Promise<string>
```

Vacation mode:
- One current or upcoming vacation period is supported.
- Historical vacation periods are preserved.
- Start and end dates are inclusive.
- The calendar marks every covered day with an italic weekday name, a palm-tree icon to its left, and a subtle tint across the whole day column. This includes days with no chores and days in historical weeks. The indicators refresh after saving or deleting a vacation.
- Saving a vacation creates or updates the current/upcoming period.
- Fixed chores use the existing is_vacation property to indicate that they are affected.
- Vacation applies according to planned_date.
- Vacation chores are visually muted and excluded from remaining workload and completion percentage.
- Users can still complete vacation chores.
- Completion-based and one-off tasks are unaffected.
- Refetch the calendar after changing or deleting a vacation.

Archive functionality:
- Use setChoreArchived with the chore definition ID, not the occurrence ID.
- Never directly toggle the archived column.
- Only recurring chores can be archived.
- The edit dialog footer offers Archive chore for active recurring definitions. Confirming archives the definition without saving unsaved edits, closes the dialog, and refreshes the active list. Failed requests keep the confirmation open for retry. The calendar and outstanding chores reload when returning to the Calendar tab.
- Archived chores are hidden from the calendar except their completed history.
- Unarchiving a fixed chore restores its normal recurrence pattern.
- Archive periods prevent fixed chores from being generated during inactive periods.
- Unarchiving a completion-based chore recalculates its next date from its latest completed or skipped occurrence.
- If there is no history, the original first due date is restored.
- Unarchived completion-based chores may appear in the outstanding chores list.
- Previously rescheduled pending completion-based occurrences are reset to the calculated due date.
- Use getChores(true) to fetch archived definitions.
- The Archived chores button on the Chores list tab opens that list. Unarchive uses the definition ID and removes the chore from the dialog after success while refreshing the active list. Failed requests can be retried without losing the list.
- Refetch definitions, weekly calendar and outstanding chores after archive mutations.

Completed one-off chores:
- The updated getChores function excludes completed one-off chores.
- They remain in the database and historical calendar.
- Undoing completion makes the definition visible again.

A new internal chore_archive_periods table tracks archived date ranges. The frontend does not need to interact directly with it.

Todo integration, historical statistics and dashboard integration are still outstanding.

Backend update — Chore tracker stage 9: Todo integration

The following frontend API functions are now available:

```ts
exportChoresToTodos(
  startDate: string,
  endDate: string
): Promise<ChoreExportResult>

exportChoreDayToTodos(
  date: string
): Promise<ChoreExportResult>

exportChoreWeekToTodos(
  weekStart: string,
  weekEnd: string
): Promise<ChoreExportResult>

cleanupExpiredChoreTodos(): Promise<number>
```

New TypeScript type:

```ts
type ChoreExportResult = {
  eligible: number;
  created: number;
  skipped: number;
};
```

Export functionality:
- The calendar toolbar has an Export week to Todo button immediately left of Vacation mode. It exports the entire selected non-past week and reports how many todos were created or already linked. Todo loads the updated list when opened.
- Each day header has a small Export day to Todo button that appears when hovering over the day or focusing the button with the keyboard. It uses the same rules as the weekly export.
- Use week.week_start and week.week_end for weekly exports.
- Dates must be YYYY-MM-DD.
- Date ranges are inclusive and must belong to one calendar week.
- Previous weeks cannot be exported.
- The backend excludes completed, skipped, archived and vacation-affected chores.
- Outstanding chores from previous weeks must be rescheduled before exporting.
- Repeated exports cannot create duplicate todos.
- skipped in the export response indicates eligible occurrences that already have linked todos.
- Display export results using the existing notification/toast system.

Todo synchronization:
- Completion and undo synchronization is handled entirely by database triggers.
- Completing a todo completes its linked chore occurrence.
- Completing a chore completes its linked todo.
- Completing a completion-based chore through todos also generates the next occurrence.
- Undoing completion in either feature restores both.
- Deleting a todo never deletes or modifies its chore.
- Skipping a chore deletes its linked todo.
- Undoing a skip does not automatically recreate the todo.
- Deleting a chore cascade-deletes linked todos.
- Changing a chore's name or duration updates its linked todos.
- Editing a todo's title or duration does not modify the chore definition.
- Do not implement manual synchronization through additional frontend mutations.
- Existing todo completion and deletion API functions remain unchanged.

Todo presentation:
- A todo with a non-null chore_occurrence_id is linked to a chore.
- Optionally display a small chore or link indicator.
- Ordinary todos behave as before.

Expired todo cleanup:
- getTodos must call cleanupExpiredChoreTodos before retrieving todos.
- Cleanup removes unfinished linked fixed-schedule todos from previous weeks.
- Completed todos, ordinary todos and completion-based todos are preserved.
- The cleanup function returns the number of deleted todos.

Data fetching:
- Invalidate/refetch both todo and chore queries after completion or undo mutations in either feature.
- Refetch todos after exporting, skipping, archiving or deleting chores.
- Completion-based actions can affect future weeks.
- Use the existing notification and error-handling patterns.

No new tables or database columns are required.

Remaining backend stages are history, historical statistics, historical entry deletion and dashboard integration.

Backend update — Chore tracker stage 10: History and statistics

The following frontend API functions are now available:

```ts
getChoreHistory(
  choreId: string
): Promise<ChoreHistory>

getChoreStatistics(
  choreId: string
): Promise<ChoreStatistics>

getChoreWeeklyStatistics(
  weekStart: string,
  weekCount?: number
): Promise<ChoreWeeklyStatistics[]>

deleteChoreHistoryEntry(
  occurrenceId: string
): Promise<void>
```

New types:
- ChoreHistoryEntry
- ChoreHistory
- ChoreStatistics
- ChoreWeeklyStatistics

Individual history:
- Use the chore definition ID to retrieve history and statistics.
- History contains completed, skipped, expired and past vacation-affected occurrences.
- Entries are ordered by display date, newest first.
- History includes calculated fixed occurrences from weeks that were never visited.
- Calculated occurrences have id: null and is_generated: false.
- Persisted occurrences have is_generated: true.
- Navigate to and fetch the corresponding calendar week to materialize a calculated active fixed occurrence before interacting with it.
- Completion-based and one-off chores include their pending occurrence separately.
- Existing completion date editing and undo APIs remain available.

Individual statistics:
- Total completions.
- First and latest completion dates.
- Number of skipped, expired and vacation occurrences.
- Average number of days between actual completions.
- Estimated completed workload.
- Next due and planned dates for completion-based and one-off chores.
- Average completion interval is null until at least two completions exist.
- Individual historical completion percentage is based on completed and expired occurrences.

Weekly statistics:
- weekStart must be a Monday.
- weekCount defaults to 12 and supports up to 104 weeks.
- Response includes all requested weeks, including empty weeks.
- Statistics do not depend on which weeks have previously been opened.
- Completed occurrences count toward their actual completion week.
- Skipped and vacation-affected tasks are excluded from completion percentage.
- Expired tasks count as unfinished.
- Overall completion percentage must be calculated from combined counts, not by averaging weekly percentages.
- Estimated durations are used rather than actual tracked time.
- Category-specific statistics are not needed.

Historical entry deletion:
- Use deleteChoreHistoryEntry with the occurrence ID.
- Only completed or manually skipped entries can be removed.
- Removing fixed history restores the occurrence to unfinished.
- Removing the latest completion-based history restores the original occurrence and deletes its successor.
- Removing older completion-based history deletes that record without changing the next due date.
- Removing a one-off completion restores it to pending.
- Associated todos are removed.
- Some archive-related actions require unarchiving first.
- Require confirmation before deleting history.
- Do not offer deletion for calculated entries with null IDs.

Refetch/invalidate history, statistics, calendar, outstanding chores and todo queries after historical mutations.

No new database tables or columns are required.

The remaining planned backend stage is dashboard integration.

Backend update — Chore tracker stage 11: Dashboard integration

The existing get_dashboard RPC has been extended to include a chores property. All previous dashboard fields remain unchanged.

New TypeScript types:
- ChoreDashboardSummary
- ChoreDashboardToday
- ChoreDashboardWeek
- ChoreDashboardOutstanding
- ChoreDashboard

The existing Dashboard type must include:

chores: ChoreDashboard;

The chores property contains four sections:

today:
- date
- total
- completed
- remaining
- skipped
- vacation
- completed_minutes
- remaining_minutes
- completion_percentage
- items: ChoreCalendarItem[]

week:
- week_start
- week_end
- total
- completed
- remaining
- skipped
- vacation
- completed_minutes
- remaining_minutes
- completion_percentage

overdue_this_week:
- count
- remaining_minutes
- items: ChoreCalendarItem[]

outstanding:
- count
- remaining_minutes
- items: ChoreCalendarItem[]

Behaviour:
- Today's occurrences are grouped according to display_date.
- Completed occurrences are included.
- Skipped and vacation-affected tasks are excluded from actionable totals and completion percentages.
- overdue_this_week contains unfinished tasks from earlier days within the current week.
- outstanding contains unfinished completion-based and one-off occurrences from previous weeks.
- These overdue sections do not overlap.
- Weekly progress represents the entire current week, including upcoming tasks.
- A completion percentage of null indicates that no relevant tasks exist.
- Workload is expressed in estimated minutes.

Frontend integration:
- The Dashboard has a collapsible Chores widget linked to the full calendar. It shows today's chores, weekly progress, overdue chores from this week, and outstanding chores from earlier weeks. Completion actions refresh the shared dashboard data without collapsing the widget. If the refresh fails, the Dashboard keeps the last loaded data and shows a retry notice above the widgets. The calendar and Todo read fresh data when opened.
- The existing getDashboard API function does not need changing.
- An optional getChoreDashboard(): Promise of ChoreDashboard function can retrieve the chore widget independently.
- Reuse existing completeChore and undoChoreCompletion APIs for dashboard actions.
- Reuse existing chore task components where appropriate.
- Refetch/invalidate dashboard, calendar and todo queries after chore mutations.
- Refetch/invalidate chore and dashboard data after linked todo mutations.
- Provide navigation from the dashboard chore widget to the full chore calendar.

Expired linked todo cleanup is now performed inside the dashboard RPC. A separate cleanup call before getDashboard is no longer necessary.

The original dashboard backend implementation has been preserved as get_dashboard_base. The frontend should continue calling get_dashboard.

All eleven planned backend stages have now been supplied.