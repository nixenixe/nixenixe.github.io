/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { isValidElement } from "react";
import * as jsxRuntime from "react/jsx-runtime";
import ts from "typescript";
import type { ThemeToggle } from "./ThemeToggle.tsx";

const code = ts.transpileModule(
  readFileSync(new URL("./ThemeToggle.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

function toggle(initialTheme: string | undefined) {
  let resolvedTheme = initialTheme;
  const selections: string[] = [];
  const modules: Record<string, unknown> = {
    "@chakra-ui/react": { IconButton: "button" },
    "react/jsx-runtime": jsxRuntime,
    "react-icons/lu": { LuMoon: () => null, LuSun: () => null },
    "next-themes": {
      useTheme: () => ({
        resolvedTheme,
        setTheme: (theme: string) => {
          resolvedTheme = theme;
          selections.push(theme);
        },
      }),
    },
  };
  const exports: { ThemeToggle?: typeof ThemeToggle } = {};
  runInNewContext(code, {
    exports,
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
  assert.ok(exports.ThemeToggle);
  const Component = exports.ThemeToggle;

  return {
    selections,
    render() {
      const element = Component();
      assert.ok(isValidElement<{
        role: string;
        "aria-checked": boolean;
        onClick: () => void;
      }>(element));
      assert.equal(element.props.role, "switch");
      return element.props;
    },
  };
}

test("theme switch reflects and changes the active mode in both directions", () => {
  const control = toggle("light");
  assert.equal(control.render()["aria-checked"], false);
  control.render().onClick();
  assert.equal(control.render()["aria-checked"], true);
  control.render().onClick();
  assert.equal(control.render()["aria-checked"], false);
  assert.deepEqual(control.selections, ["dark", "light"]);
});

test("theme switch respects an existing dark preference", () => {
  const control = toggle("dark");
  assert.equal(control.render()["aria-checked"], true);
  control.render().onClick();
  assert.deepEqual(control.selections, ["light"]);
});
