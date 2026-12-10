/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { Children, isValidElement, type ReactNode } from "react";
import * as jsxRuntime from "react/jsx-runtime";
import * as chakra from "@chakra-ui/react";
import * as icons from "react-icons/lu";
import ts from "typescript";
import type { ArchivedChoresDialog } from "../ArchivedChoresDialog.tsx";
import { recurrenceLabels, type ChoreWithDetails } from "../types.ts";

const code = ts.transpileModule(
  readFileSync(new URL("../ArchivedChoresDialog.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

type Props = { children?: ReactNode; [key: string]: unknown };
function elements(node: ReactNode): Props[] {
  if (!isValidElement<Props>(node)) return [];
  return [node.props, ...Children.toArray(node.props.children).flatMap(elements)];
}

function archivedChore(id: string, name: string): ChoreWithDetails {
  return {
    id, name, user_id: "owner", category_id: null, description: null, duration_minutes: 15,
    recurrence_type: "FIXED", archived: true, created_at: "", updated_at: "",
    chore_categories: null, chore_schedule_rules: [],
  };
}

function mount(
  responses: Promise<ChoreWithDetails[] | "ERROR">[],
  restore: () => Promise<"SUCCESS" | "ERROR"> = async () => "SUCCESS",
) {
  const states: unknown[] = [];
  let stateIndex = 0;
  let previousDependencies: unknown[] = [];
  let cleanup: (() => void) | undefined;
  let refreshes = 0;
  const requests: boolean[] = [];
  const restores: [string, boolean][] = [];
  const notices: string[] = [];
  const modules: Record<string, unknown> = {
    react: {
      useState: (initial: unknown) => {
        const index = stateIndex++;
        if (!(index in states)) states[index] = initial;
        return [states[index], (value: unknown) => {
          states[index] = typeof value === "function" ? value(states[index]) : value;
        }];
      },
      useEffect: (effect: () => (() => void) | undefined, dependencies: unknown[]) => {
        if (dependencies.length === previousDependencies.length
          && dependencies.every((value, i) => value === previousDependencies[i])) return;
        cleanup?.();
        previousDependencies = dependencies;
        cleanup = effect();
      },
    },
    "react/jsx-runtime": jsxRuntime,
    "@chakra-ui/react": chakra,
    "react-icons/lu": icons,
    "@/components/Message": { Message: () => null },
    "@/components/ui/toaster-store": { toaster: { create: ({ type }: { type: string }) => notices.push(type) } },
    "./types": { recurrenceLabels },
    "./server": {
      getChores: (archived: boolean) => {
        const response = responses[requests.length];
        assert.ok(response);
        requests.push(archived);
        return response;
      },
      setChoreArchived: (id: string, archived: boolean) => {
        restores.push([id, archived]);
        return restore();
      },
    },
  };
  const exports: { ArchivedChoresDialog?: typeof ArchivedChoresDialog } = {};
  runInNewContext(code, {
    exports,
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
  const Component = exports.ArchivedChoresDialog;
  assert.ok(Component);
  const render = () => {
    stateIndex = 0;
    return elements(Component({ onUnarchived: () => { refreshes++; } }));
  };
  return {
    render, requests, restores, notices, refreshes: () => refreshes,
    open(open: boolean) {
      const { onOpenChange } = render()[0];
      assert.ok(typeof onOpenChange === "function");
      onOpenChange({ open });
      return render();
    },
    button: (name: string) => render().find((props) => props["aria-label"] === `Unarchive ${name}`),
    unarchive(name: string) {
      const button = this.button(name);
      assert.ok(typeof button?.onClick === "function");
      return button.onClick();
    },
  };
}

test("the archive is loaded only when opened and can retry a failed load", async () => {
  const form = mount([Promise.resolve("ERROR"), Promise.resolve([])]);
  form.render();
  assert.deepEqual(form.requests, []);
  const loading = form.open(true);
  assert.ok(loading.some((props) => props["aria-label"] === "Loading archived chores"));
  await Promise.resolve();
  const error = form.render().find((props) => typeof props.onRetry === "function");
  assert.ok(typeof error?.onRetry === "function");
  error.onRetry();
  form.render();
  await Promise.resolve();
  assert.deepEqual(form.requests, [true, true]);
  assert.ok(form.render().some((props) => props.children === "No archived chores."));
});

test("unarchiving uses the definition ID, keeps failed rows, and refreshes the active list after success", async () => {
  let finish!: (result: "SUCCESS" | "ERROR") => void;
  const form = mount(
    [Promise.resolve([archivedChore("kitchen", "Clean kitchen"), archivedChore("oven", "Clean oven")])],
    () => new Promise((resolve) => { finish = resolve; }),
  );
  form.open(true);
  await Promise.resolve();
  const first = form.unarchive("Clean kitchen");
  assert.equal(form.button("Clean oven")?.disabled, true);
  assert.equal(form.open(false)[0].open, true);
  finish("ERROR");
  await first;
  assert.equal(form.button("Clean kitchen")?.disabled, false);
  assert.equal(form.refreshes(), 0);

  const retry = form.unarchive("Clean kitchen");
  finish("SUCCESS");
  await retry;
  assert.deepEqual(form.restores, [["kitchen", false], ["kitchen", false]]);
  assert.equal(form.button("Clean kitchen"), undefined);
  assert.ok(form.button("Clean oven"));
  assert.equal(form.refreshes(), 1);
  assert.deepEqual(form.notices, ["error", "success"]);
});
