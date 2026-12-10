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
import type { DeleteChoreCategoryPopover } from "../DeleteChoreCategoryPopover.tsx";
import type { DeleteChorePopover } from "../DeleteChorePopover.tsx";

const code = ts.transpileModule(
  readFileSync(new URL("../DeleteChoreCategoryPopover.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;
const choreCode = ts.transpileModule(
  readFileSync(new URL("../DeleteChorePopover.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

function confirmation(element: ReactNode): (() => Promise<void>) | undefined {
  if (!isValidElement<{ children: ReactNode; onClick?: () => Promise<void> }>(element)) return;
  if (element.props.onClick) return element.props.onClick;
  for (const child of Children.toArray(element.props.children)) {
    const action = confirmation(child);
    if (action) return action;
  }
}

function popover(response: Promise<"SUCCESS" | "ERROR">, kind: "category" | "chore") {
  let open = false;
  let deleting = false;
  let index = 0;
  let refreshed = 0;
  const ids: string[] = [];
  const notifications: Array<{ type: string }> = [];
  const modules: Record<string, unknown> = {
    react: {
      useState: () => index++ === 0
        ? [open, (value: boolean) => { open = value; }]
        : [deleting, (value: boolean) => { deleting = value; }],
    },
    "react/jsx-runtime": jsxRuntime,
    "@chakra-ui/react": chakra,
    "react-icons/lu": icons,
    "@/components/ui/toaster-store": { toaster: { create: (notice: { type: string }) => notifications.push(notice) } },
    "./server": {
      [kind === "category" ? "deleteChoreCategory" : "deleteChore"]: (id: string) => {
        ids.push(id);
        return response;
      },
    },
  };
  const exports: {
    DeleteChoreCategoryPopover?: typeof DeleteChoreCategoryPopover;
    DeleteChorePopover?: typeof DeleteChorePopover;
  } = {};
  runInNewContext(kind === "category" ? code : choreCode, {
    exports,
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
  const Category = exports.DeleteChoreCategoryPopover;
  const Chore = exports.DeleteChorePopover;
  const render = () => {
    index = 0;
    const category = { id: kind, name: "Kitchen", user_id: "owner", created_at: "", updated_at: "" };
    const onDeleted = () => { refreshed++; };
    if (kind === "category") {
      assert.ok(Category);
      return Category({ category, onDeleted });
    }
    assert.ok(Chore);
    return Chore({
      chore: {
        ...category, category_id: null, description: null, duration_minutes: 15,
        recurrence_type: "FIXED", archived: false,
      },
      onDeleted,
    });
  };
  return {
    ids, notifications, render,
    refreshed: () => refreshed,
    async confirm() {
      const action = confirmation(render());
      assert.ok(action);
      await action();
    },
  };
}

for (const kind of ["category", "chore"] as const) {
test(`opening confirmation does not delete, and confirming deletes the ${kind} and refreshes`, async () => {
  const action = popover(Promise.resolve("SUCCESS"), kind);
  action.render().props.onOpenChange?.({ open: true });
  assert.deepEqual(action.ids, []);
  await action.confirm();
  assert.deepEqual(action.ids, [kind]);
  assert.equal(action.render().props.open, false);
  assert.equal(action.refreshed(), 1);
  assert.equal(action.notifications[0].type, "success");
});

for (const rejected of [false, true]) {
  test(`${kind} ${rejected ? "network" : "database"} delete errors retain confirmation and report failure`, async () => {
    const action = popover(rejected
      ? Promise.reject(new Error("Network unavailable"))
      : Promise.resolve("ERROR"), kind);
    action.render().props.onOpenChange?.({ open: true });
    await action.confirm();
    assert.equal(action.render().props.open, true);
    assert.equal(action.refreshed(), 0);
    assert.equal(action.notifications[0].type, "error");
    assert.equal(action.render().props.closeOnEscape, true);
  });
}

test(`${kind} confirmation cannot be dismissed during deletion`, async () => {
  let finish: ((result: "SUCCESS") => void) | undefined;
  const action = popover(new Promise<"SUCCESS">((resolve) => { finish = resolve; }), kind);
  action.render().props.onOpenChange?.({ open: true });
  const pending = action.confirm();
  const saving = action.render();
  assert.equal(saving.props.closeOnEscape, false);
  assert.equal(saving.props.closeOnInteractOutside, false);
  saving.props.onOpenChange?.({ open: false });
  assert.equal(action.render().props.open, true);
  assert.ok(finish);
  finish("SUCCESS");
  await pending;
});
}
