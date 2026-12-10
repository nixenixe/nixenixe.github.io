/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { Children, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as jsxRuntime from "react/jsx-runtime";
import * as chakra from "@chakra-ui/react";
import * as icons from "react-icons/lu";
import moment from "moment";
import ts from "typescript";
import type { AddChoreDialog } from "../AddChoreDialog.tsx";
import {
  recurrenceLabels, type ChoreCategory, type ChoreDetailsInput, type ChoreWithDetails,
  type CompletionBasedScheduleInput, type CreateChoreInput, type FixedScheduleInput, type Weekday,
} from "../types.ts";

const code = ts.transpileModule(
  readFileSync(new URL("../AddChoreDialog.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

const serverCode = ts.transpileModule(
  readFileSync(new URL("../server.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS } },
).outputText;
const scheduleHelpers: Partial<typeof import("../server.ts")> = {};
runInNewContext(serverCode, {
  exports: scheduleHelpers,
  require: (name: string) => {
    if (name === "@/supabaseClient") return { supabase: {} };
    assert.equal(name, "../Dashboard/server");
    return { formatDateForApi: () => "2026-12-09" };
  },
});
assert.ok(scheduleHelpers.getLatestScheduleRule);
assert.ok(scheduleHelpers.getActiveScheduleRule);

type Value = string | number | Weekday[];
type Rules = {
  validate?: (value: Value) => boolean | string;
  onChange?: () => void;
};

function dialog(
  response: Promise<string | "ERROR"> = Promise.resolve("chore-id"),
  categoryResponse: Promise<ChoreCategory[] | "ERROR"> = Promise.resolve([]),
  options: {
    chore?: ChoreWithDetails;
    detailFailure?: "ERROR" | Error;
    scheduleFailure?: "ERROR" | Error;
    archiveResponse?: (id: string, archived: boolean) => Promise<"SUCCESS" | "ERROR">;
  } = {},
) {
  const states: unknown[] = [];
  let index = 0;
  let previousDependencies: unknown[] | undefined;
  let cleanup: (() => void) | undefined;
  let values: Record<string, Value> = {};
  let submit: ((values: Record<string, Value>) => Promise<void>) | undefined;
  let added = 0;
  let categoryCalls = 0;
  let busy = false;
  let scheduleFailure = options.scheduleFailure;
  const inputs: CreateChoreInput[] = [];
  const details: { id: string; values: ChoreDetailsInput }[] = [];
  const schedules: { id: string; values: FixedScheduleInput }[] = [];
  const completionSchedules: { id: string; values: CompletionBasedScheduleInput }[] = [];
  const errors: Record<string, { message: string }> = {};
  const rules: Record<string, Rules> = {};
  const notifications: Array<{ type: string; title: string }> = [];
  type WeekdayControllerProps = {
    render: (props: { field: {
      value: Weekday[];
      onChange: (days: Weekday[]) => void;
      onBlur: () => void;
      ref: () => void;
    } }) => ReactNode;
  };
  const Controller = ({ render }: WeekdayControllerProps) => {
    assert.ok(Array.isArray(values.weekdays));
    return render({ field: {
      value: values.weekdays,
      onChange: (days) => { values.weekdays = days; },
      onBlur: () => {},
      ref: () => {},
    } });
  };
  const modules: Record<string, unknown> = {
    react: {
      useState: (initial: unknown) => {
        const position = index++;
        if (!(position in states)) states[position] = initial;
        return [states[position], (value: unknown) => {
          states[position] = typeof value === "function" ? value(states[position]) : value;
        }];
      },
      useEffect: (effect: () => (() => void) | undefined, dependencies: unknown[]) => {
        if (previousDependencies && dependencies.every((value, i) => Object.is(value, previousDependencies?.[i]))) return;
        cleanup?.();
        previousDependencies = dependencies;
        cleanup = effect();
      },
    },
    "react/jsx-runtime": jsxRuntime,
    "@chakra-ui/react": chakra,
    "react-icons/lu": icons,
    moment,
    "react-hook-form": {
      Controller,
      useWatch: ({ name }: { name: string }) => values[name],
      useForm: ({ defaultValues }: { defaultValues: Record<string, Value> }) => {
        if (Object.keys(values).length === 0) values = { ...defaultValues };
        return {
          register: (name: string, options: Rules = {}) => { rules[name] = options; return { name }; },
          control: {},
          handleSubmit: (callback: typeof submit) => { submit = callback; return () => {}; },
          reset: (defaults: Record<string, Value>) => { values = { ...defaults }; },
          getValues: (name: string) => values[name],
          setValue: (name: string, value: Value) => { values[name] = value; },
          setError: (name: string, error: { message: string }) => { errors[name] = error; },
          clearErrors: (names: string | string[]) => {
            for (const name of typeof names === "string" ? [names] : names) delete errors[name];
          },
          formState: { errors, isSubmitting: busy },
        };
      },
    },
    "@/components/Message": { Message: () => null },
    "@/components/ui/toaster-store": { toaster: { create: (notice: { type: string; title: string }) => notifications.push(notice) } },
    "../Dashboard/server": { formatDateForApi: () => "2026-12-09" },
    "./types": { recurrenceLabels },
    "./DeleteChorePopover": { DeleteChorePopover: () => null },
    "./server": {
      createChore: (input: CreateChoreInput) => { inputs.push(input); return response; },
      getChoreCategories: () => { categoryCalls++; return categoryResponse; },
      getLatestScheduleRule: scheduleHelpers.getLatestScheduleRule,
      getActiveScheduleRule: scheduleHelpers.getActiveScheduleRule,
      setChoreArchived: options.archiveResponse ?? (() => assert.fail("Unexpected archive request")),
      updateChore: (id: string, values: ChoreDetailsInput) => {
        details.push({ id, values });
        return options.detailFailure instanceof Error
          ? Promise.reject(options.detailFailure)
          : Promise.resolve(options.detailFailure ?? options.chore);
      },
      updateFixedChoreSchedule: (id: string, values: FixedScheduleInput) => {
        schedules.push({ id, values });
        return scheduleFailure instanceof Error
          ? Promise.reject(scheduleFailure)
          : Promise.resolve(scheduleFailure ?? "rule-id");
      },
      updateCompletionBasedChoreSchedule: (id: string, values: CompletionBasedScheduleInput) => {
        completionSchedules.push({ id, values });
        return scheduleFailure instanceof Error
          ? Promise.reject(scheduleFailure)
          : Promise.resolve(scheduleFailure ?? "rule-id");
      },
    },
  };
  const exports: { AddChoreDialog?: typeof AddChoreDialog } = {};
  runInNewContext(code, {
    exports,
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
  assert.ok(exports.AddChoreDialog);
  const Component = exports.AddChoreDialog;
  function collect(element: ReactNode) {
    if (!isValidElement<{ children: ReactNode; name: string; rules: Rules }>(element)) return;
    if (element.type === Controller) rules[element.props.name] = element.props.rules;
    for (const child of Children.toArray(element.props.children)) collect(child);
  }
  const render = () => {
    index = 0;
    const root = Component({ onAdded: () => { added++; }, chore: options.chore });
    collect(root);
    return root;
  };
  return {
    inputs, details, schedules, completionSchedules, errors, notifications, render,
    values: () => ({ ...values }),
    setBusy: () => { busy = true; },
    retrySchedule: () => { scheduleFailure = undefined; },
    added: () => added,
    categoryCalls: () => categoryCalls,
    weekdays() {
      function weekdayGroup(node: ReactNode): ReactNode {
        if (!isValidElement<{ children: ReactNode }>(node)) return null;
        const children = Children.toArray(node.props.children);
        if (children.some((child) => isValidElement(child) && child.type === Controller)) return node;
        for (const child of children) {
          const group = weekdayGroup(child);
          if (group) return group;
        }
        return null;
      }
      render();
      values.interval_unit = "WEEKS";
      const group = weekdayGroup(render());
      assert.ok(isValidElement<{ children: ReactNode }>(group));
      const controller = Children.toArray(group.props.children).find(
        (child) => isValidElement(child) && child.type === Controller,
      );
      assert.ok(isValidElement<WeekdayControllerProps>(controller));
      const controls = Controller(controller.props);
      assert.ok(isValidElement<{ children: ReactNode }>(controls));
      return { group, controls: Children.toArray(controls.props.children) };
    },
    changeRecurrence(value: string) {
      values.recurrence_type = value;
      rules.recurrence_type.onChange?.();
      render();
    },
    async save(overrides: Record<string, Value>) {
      render();
      Object.assign(values, overrides);
      render();
      for (const [name, options] of Object.entries(rules)) {
        const result = options.validate?.(values[name]);
        if (typeof result === "string") errors[name] = { message: result };
        else delete errors[name];
      }
      if (Object.keys(errors).length > 0) return;
      assert.ok(submit);
      await submit(values);
    },
  };
}

test("weekday checkboxes have distinct inputs and correctly associated labels", () => {
  const form = dialog();
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: form.weekdays().group,
  }));
  const inputs = [...html.matchAll(/<input\b[^>]*type="checkbox"[^>]*>/g)];
  assert.equal(inputs.length, 7);
  const ids = inputs.map(([tag]) => tag.match(/\bid="([^"]+)"/)?.[1]);
  assert.ok(ids.every(Boolean));
  assert.equal(new Set(ids).size, 7);
  const labels = [...html.matchAll(/<label\b[^>]*\bfor="([^"]+)"[^>]*>/g)];
  for (const id of ids) {
    assert.equal(labels.filter(([, target]) => target === id).length, 1);
  }
});

test("weekdays other than Monday can be selected and toggled independently", () => {
  const form = dialog();
  const toggle = (index: number, checked: boolean) => {
    const checkbox = form.weekdays().controls[index];
    assert.ok(isValidElement<{ onCheckedChange: (details: { checked: boolean }) => void }>(checkbox));
    checkbox.props.onCheckedChange({ checked });
  };
  toggle(3, true);
  assert.deepEqual(Array.from(form.values().weekdays as Weekday[]), [4]);
  toggle(1, true);
  assert.deepEqual(Array.from(form.values().weekdays as Weekday[]), [2, 4]);
  toggle(3, false);
  assert.deepEqual(Array.from(form.values().weekdays as Weekday[]), [2]);
});

for (const [recurrence, unit, days] of [
  ["FIXED", "DAYS", []],
  ["FIXED", "WEEKS", [1, 5]],
  ["COMPLETION_BASED", "MONTHS", []],
  ["ONE_OFF", "DAYS", []],
] as const) {
  test(`creates a ${recurrence} chore with the correct ${unit} payload`, async () => {
    const form = dialog();
    form.render().props.onOpenChange?.({ open: true });
    await form.save({
      name: " Clean kitchen ", description: " Wipe counters ", recurrence_type: recurrence,
      interval_unit: unit, interval_value: 2, weekdays: [...days], duration_minutes: 0,
    });
    assert.equal(form.inputs.length, 1);
    const input = form.inputs[0];
    assert.equal(input.name, "Clean kitchen");
    assert.equal(input.description, "Wipe counters");
    assert.equal(input.category_id, null);
    assert.equal(input.duration_minutes, 0);
    assert.equal(input.start_date, "2026-12-09");
    assert.equal(input.recurrence_type, recurrence);
    if (input.recurrence_type === "ONE_OFF") {
      assert.ok(!("interval_value" in input));
      assert.ok(!("interval_unit" in input));
    } else {
      assert.equal(input.interval_unit, unit);
      assert.equal(input.interval_value, 2);
    }
    if (input.recurrence_type === "FIXED" && input.interval_unit === "WEEKS") {
      assert.deepEqual(Array.from(input.weekdays), [1, 5]);
    } else {
      assert.ok(!("weekdays" in input));
    }
    assert.equal(form.added(), 1);
    assert.equal(form.render().props.open, false);
  });
}

test("required fields, dates, duration, intervals and weekly weekdays are validated", async () => {
  const invalidValues: Record<string, Value>[] = [
    { name: " " }, { start_date: "2026-02-30" }, { duration_minutes: -1 },
    { duration_minutes: 1.5 }, { interval_value: 0 }, { interval_value: 1.5 },
    { interval_unit: "MONTHS" }, { interval_unit: "WEEKS", weekdays: [] },
  ];
  for (const overrides of invalidValues) {
    const form = dialog();
    await form.save({ name: "Clean kitchen", ...overrides });
    assert.equal(form.inputs.length, 0);
    assert.ok(Object.keys(form.errors).length > 0);
  }
});

test("switching recurrence clears unsupported units and ignores hidden weekly fields", async () => {
  const form = dialog();
  await form.save({ name: "Clean kitchen", interval_unit: "WEEKS", weekdays: [] });
  assert.ok(form.errors.weekdays);
  form.changeRecurrence("ONE_OFF");
  await form.save({ interval_value: 0 });
  assert.equal(form.inputs.length, 1);

  const monthly = dialog();
  await monthly.save({ name: "", recurrence_type: "COMPLETION_BASED", interval_unit: "MONTHS" });
  monthly.changeRecurrence("FIXED");
  await monthly.save({ name: "Clean kitchen" });
  assert.equal(monthly.inputs[0].recurrence_type, "FIXED");
  assert.equal(monthly.inputs[0].interval_unit, "DAYS");
});

test("categories load only when opening the dialog and an available category can be selected", async () => {
  const category: ChoreCategory = {
    id: "kitchen", name: "Kitchen", user_id: "owner", created_at: "", updated_at: "",
  };
  const form = dialog(Promise.resolve("id"), Promise.resolve([category]));
  form.render();
  assert.equal(form.categoryCalls(), 0);
  form.render().props.onOpenChange?.({ open: true });
  form.render();
  await Promise.resolve();
  await form.save({ name: "Clean kitchen", category_id: "kitchen" });
  assert.equal(form.categoryCalls(), 1);
  assert.equal(form.inputs[0].category_id, "kitchen");
});

for (const rejected of [false, true]) {
  test(`${rejected ? "network" : "database"} save errors keep the form open without refreshing`, async () => {
    const form = dialog(rejected ? Promise.reject(new Error("Network unavailable")) : Promise.resolve("ERROR"));
    form.render().props.onOpenChange?.({ open: true });
    await form.save({ name: "Clean kitchen" });
    assert.equal(form.render().props.open, true);
    assert.equal(form.added(), 0);
    assert.equal(form.notifications[0].type, "error");
  });
}

type ArchiveTestProps = { children?: ReactNode; [key: string]: unknown };

function dialogElements(node: ReactNode): ArchiveTestProps[] {
  if (!isValidElement<ArchiveTestProps>(node)) return [];
  return [node.props, ...Children.toArray(node.props.children).flatMap(dialogElements)];
}

test("archive is offered only for active recurring chores", () => {
  const fixed = fixedChore();
  for (const [chore, expected] of [
    [undefined, false],
    [fixed, true],
    [completionChore(), true],
    [{ ...fixed, archived: true }, false],
    [{ ...fixed, recurrence_type: "ONE_OFF" }, false],
  ] as const) {
    const form = dialog(undefined, undefined, { chore });
    assert.equal(dialogElements(form.render()).some((props) => props.children === "Archive chore"), expected);
  }
});

test("the edit footer places Delete chore after Archive chore and closes and refreshes after deletion", () => {
  const form = dialog(undefined, undefined, { chore: fixedChore() });
  form.render().props.onOpenChange?.({ open: true });
  const actions = dialogElements(form.render()).find((props) => props.marginEnd === "auto");
  assert.ok(actions);
  const [archive, remove] = Children.toArray(actions.children);
  assert.ok(dialogElements(archive).some((props) => props.children === "Archive chore"));
  assert.ok(isValidElement<ArchiveTestProps>(remove));
  assert.equal(remove.props.insideDialog, true);
  const { onDeleted, onDeletingChange } = remove.props;
  assert.ok(typeof onDeleted === "function" && typeof onDeletingChange === "function");
  onDeletingChange(true);
  assert.equal(form.render().props.closeOnEscape, false);
  assert.ok(dialogElements(form.render()).some((props) => props.children === "Archive chore" && props.disabled));
  onDeleted();
  onDeletingChange(false);
  assert.equal(form.render().props.open, false);
  assert.equal(form.added(), 1);
});

test("archiving requires confirmation, preserves the dialog on failure, and refreshes the list on success", async () => {
  const chore = fixedChore();
  const calls: [string, boolean][] = [];
  let finish!: (result: "SUCCESS" | "ERROR") => void;
  const form = dialog(undefined, undefined, {
    chore,
    archiveResponse: (id, archived) => {
      calls.push([id, archived]);
      return new Promise((resolve) => { finish = resolve; });
    },
  });
  form.render().props.onOpenChange?.({ open: true });
  const confirmation = () => {
    const popover = dialogElements(form.render()).find((props) => props.positioning);
    assert.ok(typeof popover?.onOpenChange === "function");
    return { open: popover.open, setOpen: popover.onOpenChange };
  };
  const confirm = () => {
    const button = dialogElements(form.render()).find((props) => props.children === "Archive");
    assert.ok(typeof button?.onClick === "function");
    return button.onClick();
  };
  confirmation().setOpen({ open: true });
  confirmation().setOpen({ open: false });
  assert.equal(confirmation().open, false);
  assert.deepEqual(calls, []);

  confirmation().setOpen({ open: true });
  const archiving = confirm();
  assert.ok(dialogElements(form.render()).some((props) => props.type === "submit" && props.disabled === true));
  form.render().props.onOpenChange?.({ open: false });
  assert.equal(form.render().props.open, true);
  finish("ERROR");
  await archiving;
  assert.equal(confirmation().open, true);
  assert.equal(form.added(), 0);
  assert.equal(form.notifications[0]?.type, "error");

  const retrying = confirm();
  finish("SUCCESS");
  await retrying;
  assert.deepEqual(calls, [[chore.id, true], [chore.id, true]]);
  assert.deepEqual(form.details, []);
  assert.deepEqual(form.schedules, []);
  assert.equal(form.render().props.open, false);
  assert.equal(form.added(), 1);
  assert.equal(form.notifications[1]?.type, "success");
});

function fixedChore(): ChoreWithDetails {
  return {
    id: "chore", user_id: "owner", name: "Clean kitchen", description: "Wipe counters",
    category_id: null, duration_minutes: 20, recurrence_type: "FIXED", archived: false,
    created_at: "", updated_at: "", chore_categories: null,
    chore_schedule_rules: [{
      id: "current", user_id: "owner", chore_id: "chore", recurrence_type: "FIXED",
      interval_value: 1, interval_unit: "WEEKS", weekdays: [1, 5], start_date: "2026-12-01",
      effective_from: "2026-12-01", effective_until: null, created_at: "",
    }],
  };
}

function elementText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (!isValidElement<{ children: ReactNode }>(node)) return "";
  return Children.toArray(node.props.children).map(elementText).join("");
}

test("editing prefills chore details and displays separate current and upcoming schedules", () => {
  const chore = fixedChore();
  chore.chore_schedule_rules[0].effective_until = "2026-12-14";
  chore.chore_schedule_rules.push({
    ...chore.chore_schedule_rules[0], id: "upcoming", interval_value: 2,
    weekdays: [2, 4], effective_from: "2026-12-14", effective_until: null,
  });
  const form = dialog(undefined, undefined, { chore });
  const root = form.render();
  assert.equal(form.values().name, chore.name);
  assert.equal(form.values().description, chore.description);
  assert.equal(form.values().duration_minutes, 20);
  assert.equal(form.values().interval_value, 2);
  assert.deepEqual(Array.from(form.values().weekdays as Weekday[]), [2, 4]);
  const text = elementText(root);
  assert.ok(text.includes("Current schedule: Every 1 weeks on Mon, Fri"));
  assert.ok(text.includes("Upcoming schedule from 2026-12-14: Every 2 weeks on Tue, Thu"));
  assert.ok(text.includes("Schedule changes take effect from the following week."));
  assert.ok(!text.includes("Recurrence type"));
  assert.ok(!text.includes("Start date"));
});

for (const unit of ["DAYS", "WEEKS"] as const) {
  test(`fixed chore edits update details and a changed ${unit} schedule`, async () => {
    const form = dialog(undefined, undefined, { chore: fixedChore() });
    form.render().props.onOpenChange?.({ open: true });
    await form.save({
      name: " Clean bathroom ", description: " Scrub sink ", duration_minutes: 30,
      interval_value: 3, interval_unit: unit, weekdays: [2, 4],
    });
    assert.equal(form.inputs.length, 0);
    assert.equal(form.details.length, 1);
    assert.equal(form.details[0].id, "chore");
    assert.equal(form.details[0].values.name, "Clean bathroom");
    assert.equal(form.details[0].values.description, "Scrub sink");
    assert.equal(form.details[0].values.duration_minutes, 30);
    assert.ok(!("start_date" in form.details[0].values));
    assert.equal(form.schedules.length, 1);
    assert.equal(form.schedules[0].id, "chore");
    assert.equal(form.schedules[0].values.interval_unit, unit);
    assert.equal(form.schedules[0].values.interval_value, 3);
    if (form.schedules[0].values.interval_unit === "WEEKS") {
      assert.deepEqual(Array.from(form.schedules[0].values.weekdays), [2, 4]);
    } else {
      assert.ok(!("weekdays" in form.schedules[0].values));
    }
    assert.equal(form.render().props.open, false);
    assert.equal(form.added(), 1);
  });
}

test("editing details without changing the schedule does not create a new schedule rule", async () => {
  const form = dialog(undefined, undefined, { chore: fixedChore() });
  await form.save({ name: "Clean bathroom", weekdays: [5, 1] });
  assert.equal(form.details.length, 1);
  assert.equal(form.schedules.length, 0);
  assert.equal(form.added(), 1);
});

test("a missing rule cannot silently save a default fixed schedule", async () => {
  const chore = fixedChore();
  chore.chore_schedule_rules = [];
  const form = dialog(undefined, undefined, { chore });
  assert.ok(elementText(form.render()).includes("Couldn't load the fixed schedule"));
  await form.save({ interval_value: 1 });
  assert.equal(form.details.length, 0);
  assert.equal(form.schedules.length, 0);
  assert.equal(form.notifications[0].type, "error");
});

for (const rejected of [false, true]) {
  test(`a ${rejected ? "network" : "database"} details error does not update the schedule`, async () => {
    const form = dialog(undefined, undefined, {
      chore: fixedChore(),
      detailFailure: rejected ? new Error("Network unavailable") : "ERROR",
    });
    form.render().props.onOpenChange?.({ open: true });
    await form.save({ interval_value: 2 });
    assert.equal(form.schedules.length, 0);
    assert.equal(form.render().props.open, true);
    assert.equal(form.added(), 0);
    assert.equal(form.notifications[0].type, "error");
  });

  test(`a ${rejected ? "network" : "database"} schedule error reports partial success and allows retry`, async () => {
    const form = dialog(undefined, undefined, {
      chore: fixedChore(),
      scheduleFailure: rejected ? new Error("Network unavailable") : "ERROR",
    });
    form.render().props.onOpenChange?.({ open: true });
    await form.save({ name: "Clean bathroom", interval_value: 2 });
    assert.equal(form.details.length, 1);
    assert.equal(form.schedules.length, 1);
    assert.equal(form.render().props.open, true);
    assert.equal(form.values().name, "Clean bathroom");
    assert.equal(form.added(), 0);
    assert.ok(form.notifications[0].title.includes("Chore details were saved"));
    assert.ok(elementText(form.render()).includes("The schedule has not been updated"));
    form.retrySchedule();
    await form.save({});
    assert.equal(form.schedules.length, 2);
    assert.equal(form.added(), 1);
    assert.equal(form.render().props.open, false);
  });
}

test("closing after a partial save refreshes the chore details", async () => {
  const form = dialog(undefined, undefined, { chore: fixedChore(), scheduleFailure: "ERROR" });
  form.render().props.onOpenChange?.({ open: true });
  await form.save({ interval_value: 2 });
  form.render().props.onOpenChange?.({ open: false });
  assert.equal(form.added(), 1);
});

test("category loading failures preserve an edited chore's existing category", async () => {
  const chore = fixedChore();
  chore.category_id = "kitchen";
  chore.chore_categories = {
    id: "kitchen", name: "Kitchen", user_id: "owner", created_at: "", updated_at: "",
  };
  const form = dialog(undefined, Promise.resolve("ERROR"), { chore });
  form.render().props.onOpenChange?.({ open: true });
  form.render();
  await Promise.resolve();
  await form.save({ name: "Clean bathroom" });
  assert.equal(form.details[0].values.category_id, "kitchen");
});

test("an edit cannot be dismissed while saving", () => {
  const form = dialog(undefined, undefined, { chore: fixedChore() });
  form.render().props.onOpenChange?.({ open: true });
  form.setBusy();
  const saving = form.render();
  assert.equal(saving.props.closeOnEscape, false);
  assert.equal(saving.props.closeOnInteractOutside, false);
  saving.props.onOpenChange?.({ open: false });
  assert.equal(form.render().props.open, true);
});

function completionChore(): ChoreWithDetails {
  const chore = fixedChore();
  chore.recurrence_type = "COMPLETION_BASED";
  chore.chore_schedule_rules[0] = {
    ...chore.chore_schedule_rules[0], recurrence_type: "COMPLETION_BASED",
    interval_value: 3, interval_unit: "MONTHS", weekdays: [],
  };
  return chore;
}

for (const unit of ["DAYS", "WEEKS", "MONTHS", "YEARS"] as const) {
  test(`completion-based edits use the completion-based API for ${unit} intervals`, async () => {
    const form = dialog(undefined, undefined, { chore: completionChore() });
    form.render().props.onOpenChange?.({ open: true });
    const text = elementText(form.render());
    assert.ok(text.includes("Current schedule: Every 3 months"));
    assert.ok(!text.includes("following week"));
    assert.ok(!text.includes("Weekdays"));
    assert.equal(form.values().interval_unit, "MONTHS");
    await form.save({
      name: " Clean oven ", description: " Scrub ", duration_minutes: 30,
      interval_value: 2, interval_unit: unit,
    });
    assert.equal(form.inputs.length, 0);
    assert.equal(form.details.length, 1);
    assert.equal(form.details[0].id, "chore");
    assert.equal(form.details[0].values.name, "Clean oven");
    assert.equal(form.details[0].values.description, "Scrub");
    assert.equal(form.details[0].values.duration_minutes, 30);
    assert.equal(form.schedules.length, 0);
    assert.equal(form.completionSchedules.length, 1);
    const schedule = form.completionSchedules[0];
    assert.equal(schedule.id, "chore");
    assert.equal(schedule.values.interval_value, 2);
    assert.equal(schedule.values.interval_unit, unit);
    assert.ok(!("weekdays" in schedule.values));
    assert.equal(form.render().props.open, false);
    assert.equal(form.added(), 1);
  });
}

test("completion-based detail-only edits leave the existing interval unchanged", async () => {
  const form = dialog(undefined, undefined, { chore: completionChore() });
  await form.save({ name: "Clean oven" });
  assert.equal(form.details.length, 1);
  assert.equal(form.schedules.length, 0);
  assert.equal(form.completionSchedules.length, 0);
  assert.equal(form.added(), 1);
});

for (const rejected of [false, true]) {
  test(`completion-based ${rejected ? "network" : "database"} schedule errors allow retry after a partial save`, async () => {
    const form = dialog(undefined, undefined, {
      chore: completionChore(),
      scheduleFailure: rejected ? new Error("Network unavailable") : "ERROR",
    });
    form.render().props.onOpenChange?.({ open: true });
    await form.save({ name: "Clean oven", interval_value: 6 });
    assert.equal(form.details.length, 1);
    assert.equal(form.schedules.length, 0);
    assert.equal(form.completionSchedules.length, 1);
    assert.equal(form.render().props.open, true);
    assert.equal(form.added(), 0);
    assert.ok(form.notifications[0].title.includes("Chore details were saved"));
    form.retrySchedule();
    await form.save({});
    assert.equal(form.completionSchedules.length, 2);
    assert.equal(form.added(), 1);
    assert.equal(form.render().props.open, false);
  });
}

test("completion-based details errors do not attempt a schedule change", async () => {
  const form = dialog(undefined, undefined, { chore: completionChore(), detailFailure: "ERROR" });
  form.render().props.onOpenChange?.({ open: true });
  await form.save({ interval_value: 6 });
  assert.equal(form.completionSchedules.length, 0);
  assert.equal(form.added(), 0);
  assert.equal(form.render().props.open, true);
});
