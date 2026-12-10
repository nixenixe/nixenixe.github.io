/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const code = ts.transpileModule(
  readFileSync(new URL("../server.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS } },
).outputText;

function server(
  data: unknown,
  error: object | null = null,
  calls: { name: string; parameters: unknown }[] = [],
  choreQuery?: { selection?: string; filters: unknown[][] },
) {
  const response = Promise.resolve({ data, error });
  const orderedQuery = Object.assign(response, {
    eq: (column: string, value: unknown) => {
      choreQuery?.filters.push(["eq", column, value]);
      return orderedQuery;
    },
    or: (filter: string) => {
      choreQuery?.filters.push(["or", filter]);
      return orderedQuery;
    },
  });
  const modules: Record<string, unknown> = {
    "@/supabaseClient": {
      supabase: {
        from: () => ({
          select: (selection: string) => {
            if (choreQuery) choreQuery.selection = selection;
            return {
              eq: (column: string, value: unknown) => {
                choreQuery?.filters.push(["eq", column, value]);
                return { order: () => orderedQuery };
              },
              gte: () => ({ order: () => ({ limit: () => ({ maybeSingle: () => response }) }) }),
              lt: () => ({ order: () => response }),
              lte: (column: string, value: string) => {
                choreQuery?.filters.push(["lte", column, value]);
                return {
                  gte: (column: string, value: string) => {
                    choreQuery?.filters.push(["gte", column, value]);
                    return response;
                  },
                };
              },
            };
          },
          delete: () => ({ eq: () => response }),
        }),
        rpc: (name: string, parameters: unknown) => {
          calls.push({ name, parameters });
          return response;
        },
      },
    },
    "../Dashboard/server": { formatDateForApi: () => "2026-12-09" },
  };
  const exports: Partial<typeof import("../server.ts")> = {};
  runInNewContext(code, {
    exports,
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
  return exports;
}

test("chore queries return data on success and ERROR for database errors", async () => {
  const chores = [{ id: "chore" }];
  const success = server(chores);
  assert.ok(success.getChores);
  assert.equal(await success.getChores(), chores);

  const failure = server(null, { message: "Database unavailable" });
  assert.ok(failure.getChores);
  assert.equal(await failure.getChores(), "ERROR");
});

test("the active chores query excludes only completed one-offs; the archived query is unchanged", async () => {
  const active: { selection?: string; filters: unknown[][] } = { filters: [] };
  const archived: typeof active = { filters: [] };
  const activeServer = server([], null, [], active);
  const archivedServer = server([], null, [], archived);
  assert.ok(activeServer.getChores);
  assert.ok(archivedServer.getChores);
  await activeServer.getChores();
  await archivedServer.getChores(true);
  assert.match(active.selection ?? "", /completed_occurrences:chore_occurrences\(\)/);
  assert.deepEqual(active.filters, [
    ["eq", "archived", false],
    ["eq", "completed_occurrences.status", "COMPLETED"],
    ["or", "recurrence_type.neq.ONE_OFF,completed_occurrences.is.null"],
  ]);
  assert.doesNotMatch(archived.selection ?? "", /chore_occurrences/);
  assert.deepEqual(archived.filters, [["eq", "archived", true]]);
});

test("outstanding chores return calendar items or ERROR for database errors", async () => {
  const items = [{ id: "outstanding-occurrence" }];
  const success = server(items);
  assert.ok(success.getOverdueChores);
  assert.equal(await success.getOverdueChores(), items);
  const error = { message: "Outstanding chores unavailable" };
  const failure = server(null, error);
  assert.ok(failure.getOverdueChores);
  assert.equal(await failure.getOverdueChores(), "ERROR");
});

test("the vacation week query includes periods that overlap either boundary or span the entire week", async () => {
  const query = { filters: [] as unknown[][] };
  const periods = [{ start_date: "2026-11-29", end_date: "2026-12-15" }];
  const success = server(periods, null, [], query);
  const failure = server(null, { message: "Vacation query failed" });
  assert.ok(success.getChoreVacationsForWeek);
  assert.ok(failure.getChoreVacationsForWeek);
  assert.equal(await success.getChoreVacationsForWeek("2026-12-07", "2026-12-13"), periods);
  assert.deepEqual(query.filters, [
    ["lte", "start_date", "2026-12-13"],
    ["gte", "end_date", "2026-12-07"],
  ]);
  assert.equal(await failure.getChoreVacationsForWeek("2026-12-07", "2026-12-13"), "ERROR");
});

test("reordering forwards the full occurrence order and returns SUCCESS or ERROR", async () => {
  const calls: { name: string; parameters: unknown }[] = [];
  const ids = ["occurrence-c", "occurrence-a", "occurrence-b"];
  const success = server(null, null, calls);
  assert.ok(success.reorderChores);
  assert.equal(await success.reorderChores(ids), "SUCCESS");
  assert.equal(calls[0]?.name, "reorder_chores");
  assert.equal((calls[0]?.parameters as { p_occurrence_ids: string[] }).p_occurrence_ids, ids);
  const error = { message: "Order could not be saved" };
  const failure = server(null, error);
  assert.ok(failure.reorderChores);
  assert.equal(await failure.reorderChores(ids), "ERROR");
});

test("rescheduling forwards the occurrence ID and date and returns the ID or ERROR", async () => {
  const calls: { name: string; parameters: unknown }[] = [];
  const success = server("occurrence-id", null, calls);
  assert.ok(success.rescheduleChore);
  assert.equal(await success.rescheduleChore("occurrence-id", "2026-12-11"), "occurrence-id");
  assert.equal(calls[0]?.name, "reschedule_chore");
  const parameters = calls[0]?.parameters as { p_occurrence_id: string; p_planned_date: string };
  assert.equal(parameters.p_occurrence_id, "occurrence-id");
  assert.equal(parameters.p_planned_date, "2026-12-11");
  const error = { message: "Move could not be saved" };
  const failure = server(null, error);
  assert.ok(failure.rescheduleChore);
  assert.equal(await failure.rescheduleChore("occurrence-id", "2026-12-11"), "ERROR");
});

test("chore creation preserves the returned ID and returns ERROR for RPC errors", async () => {
  const values = {
    name: "Clean kitchen",
    duration_minutes: 15,
    start_date: "2026-12-09",
    recurrence_type: "ONE_OFF",
  } as const;
  const success = server("chore-id");
  assert.ok(success.createChore);
  assert.equal(await success.createChore(values), "chore-id");

  const failure = server(null, { message: "RPC failed" });
  assert.ok(failure.createChore);
  assert.equal(await failure.createChore(values), "ERROR");
});

test("chore, category and vacation deletion return explicit SUCCESS or ERROR results", async () => {
  const success = server(null);
  const failure = server(null, { message: "Delete failed" });
  for (const name of ["deleteChore", "deleteChoreCategory", "deleteChoreVacation"] as const) {
    const remove = success[name];
    const failedRemove = failure[name];
    assert.ok(remove);
    assert.ok(failedRemove);
    assert.equal(await remove("id"), "SUCCESS");
    assert.equal(await failedRemove("id"), "ERROR");
  }
});

test("vacation queries preserve data, including no active vacation, and return ERROR for database errors", async () => {
  const vacation = { id: "vacation-id", start_date: "2026-12-20", end_date: "2026-12-27" };
  for (const data of [vacation, null]) {
    const success = server(data);
    assert.ok(success.getChoreVacation);
    assert.equal(await success.getChoreVacation(), data);
  }
  const history = [vacation];
  const success = server(history);
  assert.ok(success.getChoreVacationHistory);
  assert.equal(await success.getChoreVacationHistory(), history);
  const failure = server(null, { message: "Vacation query failed" });
  assert.ok(failure.getChoreVacation);
  assert.ok(failure.getChoreVacationHistory);
  assert.equal(await failure.getChoreVacation(), "ERROR");
  assert.equal(await failure.getChoreVacationHistory(), "ERROR");
});

test("saving a vacation forwards its dates and returns the vacation ID or ERROR", async () => {
  const calls: { name: string; parameters: unknown }[] = [];
  const success = server("vacation-id", null, calls);
  assert.ok(success.saveChoreVacation);
  assert.equal(await success.saveChoreVacation("2026-12-20", "2026-12-27"), "vacation-id");
  assert.equal(calls[0]?.name, "save_chore_vacation");
  const parameters = calls[0]?.parameters as { p_start_date: string; p_end_date: string };
  assert.equal(parameters.p_start_date, "2026-12-20");
  assert.equal(parameters.p_end_date, "2026-12-27");
  const failure = server(null, { message: "Vacation could not be saved" });
  assert.ok(failure.saveChoreVacation);
  assert.equal(await failure.saveChoreVacation("2026-12-20", "2026-12-27"), "ERROR");
});

test("completion and skip actions preserve returned IDs and return ERROR for RPC errors", async () => {
  const success = server("occurrence-id");
  const failure = server(null, { message: "RPC failed" });
  for (const name of [
    "completeChore",
    "undoChoreCompletion",
    "updateChoreCompletionDate",
    "skipChore",
    "undoChoreSkip",
  ] as const) {
    const action = success[name];
    const failedAction = failure[name];
    assert.ok(action);
    assert.ok(failedAction);
    assert.equal(await action("id", "2026-12-09"), "occurrence-id");
    assert.equal(await failedAction("id", "2026-12-09"), "ERROR");
  }
});
