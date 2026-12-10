/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { isValidElement } from "react";
import * as jsxRuntime from "react/jsx-runtime";
import * as chakra from "@chakra-ui/react";
import * as icons from "react-icons/lu";
import ts from "typescript";
import type { AddChoreCategoryDialog } from "../AddChoreCategoryDialog.tsx";
import type { ChoreCategory } from "../types.ts";

const code = ts.transpileModule(
  readFileSync(new URL("../AddChoreCategoryDialog.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

function dialog(response: Promise<ChoreCategory | "ERROR">, category?: ChoreCategory) {
  let open = false;
  let busy = false;
  let resets = 0;
  let added = 0;
  let submit: ((values: { name: string }) => Promise<void>) | undefined;
  let validate: ((name: string) => boolean | string) | undefined;
  const names: string[] = [];
  const updatedIds: string[] = [];
  let defaultName = "";
  const notifications: Array<{ type: string }> = [];
  const modules: Record<string, unknown> = {
    react: { useState: () => [open, (value: boolean) => { open = value; }] },
    "react/jsx-runtime": jsxRuntime,
    "@chakra-ui/react": chakra,
    "react-icons/lu": icons,
    "react-hook-form": {
      useForm: ({ defaultValues }: { defaultValues: { name: string } }) => {
        defaultName = defaultValues.name;
        return ({
        register: (_name: string, rules: { validate: typeof validate }) => {
          validate = rules.validate;
          return { name: "name" };
        },
        handleSubmit: (callback: typeof submit) => { submit = callback; return () => {}; },
        reset: () => { resets++; },
        formState: { errors: {}, isSubmitting: busy },
        });
      },
    },
    "@/components/ui/toaster-store": { toaster: { create: (notice: { type: string }) => notifications.push(notice) } },
    "./server": {
      createChoreCategory: (name: string) => { names.push(name); return response; },
      updateChoreCategory: (id: string, name: string) => {
        updatedIds.push(id);
        names.push(name);
        return response;
      },
    },
  };
  const exports: { AddChoreCategoryDialog?: typeof AddChoreCategoryDialog } = {};
  runInNewContext(code, {
    exports,
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
  assert.ok(exports.AddChoreCategoryDialog);
  const Component = exports.AddChoreCategoryDialog;
  const render = () => {
    const root = Component({ onAdded: () => { added++; }, category });
    assert.ok(isValidElement<{
      open: boolean;
      onOpenChange: (details: { open: boolean }) => void;
      closeOnEscape: boolean;
      closeOnInteractOutside: boolean;
    }>(root));
    return root.props;
  };
  return {
    names, updatedIds, notifications, render,
    defaultName: () => defaultName,
    added: () => added,
    resets: () => resets,
    setBusy: () => { busy = true; },
    async save(name: string) {
      assert.ok(validate);
      if (validate(name) !== true) return;
      assert.ok(submit);
      await submit({ name });
    },
  };
}

test("saving a category trims its name, closes the dialog, and refreshes categories", async () => {
  const category: ChoreCategory = {
    id: "category", name: "Kitchen", user_id: "owner", created_at: "", updated_at: "",
  };
  const form = dialog(Promise.resolve(category));
  form.render().onOpenChange({ open: true });
  assert.equal(form.render().open, true);
  await form.save(" Kitchen ");
  assert.deepEqual(form.names, ["Kitchen"]);
  assert.equal(form.render().open, false);
  assert.equal(form.added(), 1);
  assert.equal(form.resets(), 2);
  assert.equal(form.notifications[0].type, "success");
});

test("blank or whitespace-only category names are not submitted", async () => {
  const form = dialog(Promise.resolve("ERROR"));
  form.render();
  await form.save("");
  await form.save("   ");
  assert.deepEqual(form.names, []);
  assert.equal(form.added(), 0);
});

for (const rejected of [false, true]) {
  test(`${rejected ? "rejected requests" : "database errors"} keep the dialog open and report failure`, async () => {
    const response = rejected
      ? Promise.reject(new Error("Network unavailable"))
      : Promise.resolve("ERROR" as const);
    const form = dialog(response);
    form.render().onOpenChange({ open: true });
    await form.save("Kitchen");
    assert.equal(form.render().open, true);
    assert.equal(form.added(), 0);
    assert.equal(form.notifications[0].type, "error");
  });
}

test("the dialog cannot be dismissed while a category is being saved", () => {
  const form = dialog(Promise.resolve("ERROR"));
  form.render().onOpenChange({ open: true });
  form.setBusy();
  const saving = form.render();
  assert.equal(saving.closeOnEscape, false);
  assert.equal(saving.closeOnInteractOutside, false);
  saving.onOpenChange({ open: false });
  assert.equal(form.render().open, true);
});

test("editing prefills the category name and updates the selected category", async () => {
  const category: ChoreCategory = {
    id: "category", name: "Kitchen", user_id: "owner", created_at: "", updated_at: "",
  };
  const form = dialog(Promise.resolve({ ...category, name: "Garden" }), category);
  form.render().onOpenChange({ open: true });
  assert.equal(form.defaultName(), "Kitchen");
  await form.save(" Garden ");
  assert.deepEqual(form.updatedIds, ["category"]);
  assert.deepEqual(form.names, ["Garden"]);
  assert.equal(form.render().open, false);
  assert.equal(form.added(), 1);
  assert.equal(form.notifications[0].type, "success");
});
