/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { Children, isValidElement, type ReactNode } from "react";
import * as jsxRuntime from "react/jsx-runtime";
import * as chakra from "@chakra-ui/react";
import moment from "moment";
import ts from "typescript";
import type { ChoreStatisticsPage } from "../ChoreStatisticsPage.tsx";
import type { Chore, ChoreHistory, ChoreHistoryEntry, ChoreStatistics, ChoreWeeklyStatistics } from "../types.ts";

const code = ts.transpileModule(
  readFileSync(new URL("../ChoreStatisticsPage.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

type Props = { children?: ReactNode; [key: string]: unknown };
function elements(node: ReactNode): Props[] {
  if (!isValidElement<Props>(node)) return [];
  return [node.props, ...Children.toArray(node.props.children).flatMap(elements)];
}

const chore: Chore = {
  id: "chore", name: "Clean oven", user_id: "owner", category_id: null, description: null, duration_minutes: 15,
  archived: true, recurrence_type: "FIXED", created_at: "", updated_at: "",
};

function mount(server: Partial<typeof import("../server.ts")>) {
  const states: unknown[] = [];
  const effects: { dependencies: unknown[]; cleanup: () => void }[] = [];
  let index = 0;
  const exports: { ChoreStatisticsPage?: typeof ChoreStatisticsPage } = {};
  const modules: Record<string, unknown> = {
    react: {
      useState: (initial: unknown) => {
        const key = index++;
        if (!(key in states)) states[key] = initial;
        return [states[key], (next: unknown) => {
          states[key] = typeof next === "function" ? next(states[key]) : next;
        }];
      },
      useEffect: (effect: () => () => void, dependencies: unknown[]) => {
        const key = index++;
        const previous = effects[key];
        if (previous && dependencies.every((value, i) => value === previous.dependencies[i])) return;
        previous?.cleanup();
        effects[key] = { dependencies, cleanup: effect() };
      },
    },
    "react/jsx-runtime": jsxRuntime,
    "@chakra-ui/react": chakra,
    "@/components/Message": { Message: () => null },
    moment: (date = "2026-12-10", format = "YYYY-MM-DD") => moment(date, format),
    "./server": { getChoreStatisticsOptions: async () => [chore], ...server },
  };
  runInNewContext(code, {
    exports,
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
  const Page = exports.ChoreStatisticsPage;
  assert.ok(Page);
  const render = () => {
    index = 0;
    return Page();
  };
  return {
    render,
    select(filter: number, value: string) {
      const { onChange } = elements(render()).filter((props) => typeof props.onChange === "function")[filter];
      assert.ok(typeof onChange === "function");
      onChange({ currentTarget: { value } });
      render();
    },
  };
}

function metric(node: ReactNode, label: string) {
  const summary = elements(node).find((props) => Array.isArray(props.values));
  assert.ok(Array.isArray(summary?.values));
  return new Map(summary.values).get(label);
}

const settled = () => new Promise<void>((resolve) => setImmediate(resolve));

test("the all-chores period reloads weekly statistics and weights completion by combined counts", async () => {
  const requests: [string, number | undefined][] = [];
  const week = {
    skipped: 12, vacation: 8, expired: 0, completed_minutes: 15, remaining_minutes: 0, expired_minutes: 0,
  };
  const weeks: ChoreWeeklyStatistics[] = [
    { ...week, week_start: "2026-11-30", week_end: "2026-12-06", completed: 1, remaining: 0, completion_percentage: 100 },
    { ...week, week_start: "2026-12-07", week_end: "2026-12-13", completed: 1, remaining: 6, expired: 2, completion_percentage: 11 },
  ];
  const page = mount({ getChoreWeeklyStatistics: async (start, count) => { requests.push([start, count]); return weeks; } });
  page.render();
  await settled();
  page.select(1, "4");
  await settled();
  assert.deepEqual(requests, [["2026-09-21", 12], ["2026-11-16", 4]]);
  const view = elements(page.render()).find((props) => props.weeks === weeks);
  assert.ok(view);
  const weeklyView = Children.toArray(page.render().props.children).find(
    (node) => isValidElement<Props>(node) && node.props.weeks === weeks,
  );
  assert.ok(isValidElement<Props>(weeklyView) && typeof weeklyView.type === "function");
  const totals = Reflect.apply(weeklyView.type, undefined, [weeklyView.props]) as ReactNode;
  assert.equal(metric(totals, "Completed"), 2);
  assert.equal(metric(totals, "Completion rate"), "20%");
});

test("single-chore periods filter history by actual completion dates and use the endpoint for all time", async () => {
  const entry = {
    id: "entry", chore_id: chore.id, schedule_rule_id: "rule", recurrence_type: "FIXED",
    sequence_number: 1, due_date: "2026-11-10", planned_date: "2026-11-10",
    duration_minutes: 15, is_expired: false, is_vacation: false, is_generated: true,
  } as const;
  const history: ChoreHistory = { chore, pending_occurrence: null, history: [
    { ...entry, status: "COMPLETED", completed_date: "2026-11-15", display_date: "2026-11-15" },
    { ...entry, status: "COMPLETED", completed_date: "2026-11-17", display_date: "2026-11-17" },
    { ...entry, status: "COMPLETED", completed_date: "2026-12-01", display_date: "2026-12-01" },
    { ...entry, status: "PENDING", completed_date: null, display_date: "2026-12-02", is_expired: true },
    { ...entry, status: "PENDING", completed_date: null, display_date: "2026-12-03", is_expired: true, is_vacation: true },
  ] satisfies ChoreHistoryEntry[] };
  const lifetime: ChoreStatistics = {
    chore_id: chore.id, completed_count: 21, skipped_count: 3, expired_count: 7, vacation_count: 1,
    first_completed_date: "2026-01-02", last_completed_date: "2026-12-01", average_interval_days: 5,
    completed_minutes: 315, completion_percentage: 75, next_due_date: null, next_planned_date: null,
  };
  const requests: string[][] = [];
  const page = mount({
    getChoreWeeklyStatistics: async () => [],
    getChoreHistory: async (id) => { requests.push(["history", id]); return history; },
    getChoreStatistics: async (id) => { requests.push(["lifetime", id]); return lifetime; },
  });
  page.render();
  await settled();
  page.select(1, "4");
  page.select(0, chore.id);
  await settled();
  const view = page.render();
  assert.equal(metric(view, "Completed"), 2);
  assert.equal(metric(view, "Completion rate"), "67%");
  assert.equal(metric(view, "Vacation"), 1);
  assert.equal(metric(view, "First completion"), "17 Nov 2026");
  assert.equal(metric(view, "Average completion interval"), "14 days");
  page.select(1, "all");
  await settled();
  assert.equal(metric(page.render(), "Completed"), 21);
  assert.deepEqual(requests, [["history", chore.id], ["lifetime", chore.id]]);
  page.select(0, "");
  const selects = elements(page.render()).filter((props) => typeof props.onChange === "function");
  assert.equal(selects[1].value, "12");
});

test("late requests cannot replace a different selection, and a failed request can be retried", async () => {
  let finishInitial!: (result: "ERROR") => void;
  const initial = new Promise<"ERROR">((resolve) => { finishInitial = resolve; });
  let calls = 0;
  const page = mount({ getChoreWeeklyStatistics: async () => {
    calls++;
    return calls === 1 ? initial : calls === 2 ? "ERROR" : [];
  } });
  page.render();
  page.select(1, "26");
  await settled();
  const message = elements(page.render()).find((props) => typeof props.onRetry === "function");
  assert.ok(typeof message?.onRetry === "function");
  message.onRetry();
  page.render();
  await settled();
  finishInitial("ERROR");
  await settled();
  assert.equal(calls, 3);
  assert.ok(elements(page.render()).some((props) => props.children === "No statistics for this period."));
});
