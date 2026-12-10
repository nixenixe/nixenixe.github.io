/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { Children, isValidElement, type ReactNode } from "react";
import * as jsxRuntime from "react/jsx-runtime";
import * as chakra from "@chakra-ui/react";
import * as icons from "react-icons/lu";
import moment from "moment";
import ts from "typescript";
import type { ChoreVacationDialog } from "../ChoreVacationDialog.tsx";
import type { ChoreVacation } from "../types.ts";

const code = ts.transpileModule(
  readFileSync(new URL("../ChoreVacationDialog.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

type Dates = { startDate: string; endDate: string };
type Props = { children?: ReactNode; [key: string]: unknown };
function elements(node: ReactNode): Props[] {
  if (!isValidElement<Props>(node)) return [];
  return [node.props, ...Children.toArray(node.props.children).flatMap(elements)];
}

function mount(
  load: () => Promise<ChoreVacation | "ERROR" | null>,
  save: () => Promise<string>,
  loadHistory: () => Promise<ChoreVacation[] | "ERROR"> = async () => [],
  remove: (id: string) => Promise<"SUCCESS" | "ERROR"> = () => assert.fail("Unexpected vacation deletion"),
) {
  let index = 0;
  const states: unknown[] = [];
  const effects: { dependencies: unknown[]; cleanup: (() => void) | undefined }[] = [];
  let values: Dates = { startDate: "", endDate: "" };
  let refreshed = 0;
  let busy = false;
  const calls: string[][] = [];
  const notices: string[] = [];
  const validation: Partial<Record<keyof Dates, (value: string) => boolean | string>> = {};
  const reset = (dates: Dates) => { values = dates; };
  const Message = () => null;
  const modules: Record<string, unknown> = {
    react: {
      useState: (initial: unknown) => {
        const key = index++;
        if (!(key in states)) states[key] = initial;
        return [states[key], (next: unknown) => {
          states[key] = typeof next === "function" ? next(states[key]) : next;
        }];
      },
      useEffect: (effect: () => (() => void) | undefined, next: unknown[]) => {
        const key = index++;
        const previous = effects[key];
        if (previous && next.every((value, i) => value === previous.dependencies[i])) return;
        previous?.cleanup?.();
        effects[key] = { dependencies: next, cleanup: effect() };
      },
    },
    "react/jsx-runtime": jsxRuntime,
    "@chakra-ui/react": chakra,
    "react-icons/lu": icons,
    moment,
    "react-hook-form": {
      useForm: () => ({
        register: (name: keyof Dates, { validate }: { validate: (value: string) => boolean | string }) => {
          validation[name] = validate;
          return { name };
        },
        getValues: (name: keyof Dates) => values[name],
        handleSubmit: (callback: (dates: Dates) => Promise<void>) => async () => {
          if (validation.startDate?.(values.startDate) !== true || validation.endDate?.(values.endDate) !== true) return;
          busy = true;
          try {
            await callback(values);
          } finally {
            busy = false;
          }
        },
        reset,
        formState: { errors: {}, isSubmitting: busy },
      }),
    },
    "@/components/Message": { Message },
    "@/components/ui/toaster-store": { toaster: { create: ({ type }: { type: string }) => notices.push(type) } },
    "./server": {
      getChoreVacation: load,
      getChoreVacationHistory: loadHistory,
      saveChoreVacation: (...dates: string[]) => { calls.push(dates); return save(); },
      deleteChoreVacation: remove,
    },
  };
  const exports: { ChoreVacationDialog?: typeof ChoreVacationDialog } = {};
  runInNewContext(code, {
    exports,
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
  const Dialog = exports.ChoreVacationDialog;
  assert.ok(Dialog);
  const render = () => {
    index = 0;
    return elements(Dialog({ onSaved: () => { refreshed++; } }));
  };
  return {
    render, calls, notices, values: () => values, refreshed: () => refreshed,
    open: (open: boolean) => {
      const { onOpenChange } = render()[0];
      assert.equal(typeof onOpenChange, "function");
      if (typeof onOpenChange === "function") onOpenChange({ open });
    },
    async submit(dates: Dates) {
      values = dates;
      const form = render().find((props) => props.noValidate);
      assert.ok(typeof form?.onSubmit === "function");
      await form.onSubmit();
    },
  };
}

const settled = () => new Promise<void>((resolve) => setImmediate(resolve));
const dates = { startDate: "2026-12-20", endDate: "2026-12-20" };

test("the vacation dialog prefills the existing range, rejects invalid dates, and saves an inclusive single day", async () => {
  const form = mount(async () => ({
    id: "vacation", user_id: "owner", start_date: "2026-12-20", end_date: "2026-12-27",
    created_at: "", updated_at: "",
  }), async () => "vacation");
  assert.ok(form.render().some((props) => props["aria-label"] === "Vacation mode"));
  form.open(true);
  assert.ok(form.render().some((props) => props["aria-label"] === "Loading vacation"));
  await settled();
  assert.equal(form.values().startDate, "2026-12-20");
  assert.equal(form.values().endDate, "2026-12-27");
  await form.submit({ startDate: "", endDate: dates.endDate });
  await form.submit({ startDate: dates.startDate, endDate: "2026-12-19" });
  assert.deepEqual(form.calls, []);
  await form.submit(dates);
  assert.deepEqual(form.calls, [[dates.startDate, dates.endDate]]);
  assert.equal(form.render()[0].open, false);
  assert.equal(form.refreshed(), 1);
  assert.deepEqual(form.notices, ["success"]);
});

test("a failed vacation save preserves dates and leaves the dialog open for retry", async () => {
  let finish!: (value: string) => void;
  const form = mount(async () => null, () => new Promise((resolve) => { finish = resolve; }));
  form.open(true);
  form.render();
  await settled();
  const saving = form.submit(dates);
  assert.equal(form.render()[0].closeOnEscape, false);
  form.open(false);
  assert.equal(form.render()[0].open, true);
  finish("ERROR");
  await saving;
  assert.deepEqual(form.values(), dates);
  assert.equal(form.render()[0].open, true);
  assert.equal(form.refreshed(), 0);
  assert.deepEqual(form.notices, ["error"]);
});

test("a failed vacation lookup blocks saving until a retry succeeds", async () => {
  let loads = 0;
  const form = mount(async () => ++loads === 1 ? "ERROR" : null, async () => "vacation");
  form.open(true);
  form.render();
  await settled();
  const error = form.render().find((props) => typeof props.onRetry === "function");
  assert.ok(typeof error?.onRetry === "function");
  assert.ok(form.render().some((props) => props.type === "submit" && props.disabled === true));
  error.onRetry();
  form.render();
  await settled();
  assert.equal(loads, 2);
  assert.ok(form.render().some((props) => props.type === "submit" && props.disabled === false));
});

test("the history shows past date ranges in returned order without waiting to enable the form", async () => {
  let finishHistory!: (history: ChoreVacation[]) => void;
  const form = mount(async () => null, async () => "vacation",
    () => new Promise((resolve) => { finishHistory = resolve; }));
  form.open(true);
  form.render();
  await settled();
  assert.ok(form.render().some((props) => props["aria-label"] === "Loading vacation history"));
  assert.ok(form.render().some((props) => props.type === "submit" && props.disabled === false));
  const details = { user_id: "owner", created_at: "", updated_at: "" };
  finishHistory([
    { ...details, id: "recent", start_date: "2026-11-06", end_date: "2026-11-09" },
    { ...details, id: "older", start_date: "2026-08-03", end_date: "2026-08-12" },
  ]);
  await settled();
  const dates = form.render().filter((props) => props.dateTime);
  assert.deepEqual(dates.map((props) => props.children), ["6 Nov 2026", "9 Nov 2026", "3 Aug 2026", "12 Aug 2026"]);
  assert.ok(!form.render().some((props) => props.children === "Delete vacation"));
});

test("the saved vacation is labeled current through its end date or upcoming before its start date", async () => {
  const today = moment().startOf("day");
  for (const [label, start, end] of [
    ["Current vacation", today.clone().subtract(1, "day"), today],
    ["Upcoming vacation", today.clone().add(1, "day"), today.clone().add(2, "days")],
  ] as const) {
    const start_date = start.format("YYYY-MM-DD");
    const end_date = end.format("YYYY-MM-DD");
    const form = mount(async () => ({
      id: "saved", user_id: "owner", start_date, end_date, created_at: "", updated_at: "",
    }), async () => "saved");
    form.open(true);
    form.render();
    await settled();
    const nodes = form.render();
    assert.ok(nodes.some((props) => props.children === label));
    assert.deepEqual(nodes.flatMap((props) => props.dateTime ? [props.dateTime] : []), [start_date, end_date]);
    assert.ok(nodes.some((props) => props.children === "No past vacations."));
  }
});

test("a failed history request retries independently and can show an empty history", async () => {
  let loads = 0;
  let historyLoads = 0;
  const form = mount(
    async () => { loads++; return null; },
    async () => "vacation",
    async () => ++historyLoads === 1 ? "ERROR" : [],
  );
  form.open(true);
  form.render();
  await settled();
  const error = form.render().find((props) => typeof props.onRetry === "function");
  assert.match(String(error?.children), /Couldn't load vacation history/);
  assert.ok(typeof error?.onRetry === "function");
  error.onRetry();
  form.render();
  await settled();
  assert.ok(form.render().some((props) => props.children === "No past vacations."));
  assert.equal(historyLoads, 2);
  assert.equal(loads, 1);
});

test("deletion requires confirmation and retries failed requests without changing the saved vacation", async () => {
  const deletedIds: string[] = [];
  let finishDelete!: (result: "SUCCESS" | "ERROR") => void;
  const form = mount(async () => ({
    id: "saved-vacation", user_id: "owner", start_date: dates.startDate, end_date: dates.endDate,
    created_at: "", updated_at: "",
  }), async () => "saved", undefined, (id) => {
    deletedIds.push(id);
    return new Promise((resolve) => { finishDelete = resolve; });
  });
  form.open(true);
  form.render();
  await settled();
  const confirmation = () => {
    const root = form.render().find((props) => props.positioning);
    assert.ok(typeof root?.onOpenChange === "function");
    return { open: root.open, setOpen: root.onOpenChange };
  };
  const confirm = () => {
    const button = form.render().find((props) => props.children === "Delete");
    assert.ok(typeof button?.onClick === "function");
    return button.onClick();
  };
  assert.ok(form.render().some((props) => props.children === "Delete vacation"));
  confirmation().setOpen({ open: true });
  confirmation().setOpen({ open: false });
  assert.equal(confirmation().open, false);
  assert.deepEqual(deletedIds, []);

  confirmation().setOpen({ open: true });
  const failed = confirm();
  form.open(false);
  confirmation().setOpen({ open: false });
  assert.equal(form.render()[0].open, true);
  assert.equal(confirmation().open, true);
  assert.ok(form.render().some((props) => props.type === "submit" && props.disabled === true));
  finishDelete("ERROR");
  await failed;
  assert.equal(confirmation().open, true);
  assert.equal(form.refreshed(), 0);
  assert.deepEqual(form.notices, ["error"]);
  assert.equal(form.values().startDate, dates.startDate);
  assert.equal(form.values().endDate, dates.endDate);

  const saved = confirm();
  finishDelete("SUCCESS");
  await saved;
  assert.deepEqual(deletedIds, ["saved-vacation", "saved-vacation"]);
  assert.equal(form.render()[0].open, false);
  assert.equal(form.refreshed(), 1);
  assert.deepEqual(form.notices, ["error", "success"]);
});
