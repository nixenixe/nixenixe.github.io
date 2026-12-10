/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { Children, isValidElement, type ReactNode } from "react";
import * as jsxRuntime from "react/jsx-runtime";
import ts from "typescript";
import { matchPath } from "react-router-dom";
import * as icons from "react-icons/lu";
import { routes } from "../../../routes.ts";
import { loadNavigation } from "../../../navigation.test-support.ts";
import type { ChoresPage } from "../ChoresPage.tsx";

let pathname = routes.CHORES.CALENDAR;
const destinations: string[] = [];
const modules: Record<string, unknown> = {
  react: { useContext: () => ({ user: { id: "owner", email: "" } }) },
  "react/jsx-runtime": jsxRuntime,
  "react-icons/lu": icons,
  "@chakra-ui/react": { Box: "div", VisuallyHidden: "hidden-heading", Tabs: { Root: "tabs", List: "list", Trigger: "trigger" } },
  "react-router-dom": {
    useMatch: (path: string) => matchPath(path, pathname),
    useNavigate: () => (path: string) => destinations.push(path),
  },
  "@/routes": { routes },
  "@/types": { UserContext: {} },
  "@/navigation": loadNavigation("owner"),
  "./ChoresRouter": { ChoresRouter: () => null },
};
const code = ts.transpileModule(
  readFileSync(new URL("../ChoresPage.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;
const exports: { ChoresPage?: typeof ChoresPage } = {};
runInNewContext(code, {
  exports,
  require: (name: string) => {
    assert.ok(name in modules, `Unexpected import: ${name}`);
    return modules[name];
  },
});
assert.ok(exports.ChoresPage);
const Component = exports.ChoresPage;

function countTabLists(node: ReactNode): number {
  if (!isValidElement<{ children?: ReactNode }>(node)) return 0;
  return Number(node.type === "list") + Children.toArray(node.props.children)
    .reduce<number>((count, child) => count + countTabLists(child), 0);
}

for (const [path, selected, next, destination] of [
  [routes.CHORES.CALENDAR, "calendar", "list", routes.CHORES.LIST],
  [routes.CHORES.CALENDAR, "calendar", "statistics", routes.CHORES.STATISTICS],
  [routes.CHORES.LIST, "list", "calendar", routes.CHORES.CALENDAR],
  [routes.CHORES.STATISTICS, "statistics", "calendar", routes.CHORES.CALENDAR],
] as const) {
  test(`${path} selects its tab and switching tabs navigates to ${destination}`, () => {
    pathname = path;
    destinations.length = 0;
    const page = Component();
    assert.ok(isValidElement<{ children: ReactNode }>(page));
    const tabs = Children.toArray(page.props.children).find(
      (child) => isValidElement(child) && child.type === "tabs",
    );
    assert.ok(isValidElement<{
      children?: ReactNode;
      value: string;
      onValueChange: (details: { value: string }) => void;
    }>(tabs));
    assert.equal(tabs.props.value, selected);
    const router = Children.toArray(tabs.props.children).find(
      (child) => isValidElement<{ calendarTabs?: ReactNode }>(child) && "calendarTabs" in child.props,
    );
    assert.ok(isValidElement<{ calendarTabs: ReactNode }>(router));
    assert.ok(isValidElement<{ children: ReactNode }>(router.props.calendarTabs));
    assert.equal(router.props.calendarTabs.type, "list");
    const triggers = Children.toArray(router.props.calendarTabs.props.children);
    for (const [value, label] of [["list", "Chores list"], ["statistics", "Statistics"]]) {
      const trigger = triggers.find(
        (child) => isValidElement<{ value: string }>(child) && child.props.value === value,
      );
      assert.ok(isValidElement<{ children: ReactNode }>(trigger));
      assert.ok(Children.toArray(trigger.props.children).includes(label));
    }
    assert.equal(countTabLists(tabs), selected === "calendar" ? 0 : 1);
    assert.ok(Children.toArray(page.props.children).some(
      (child) => isValidElement(child) && child.type === "hidden-heading",
    ));
    tabs.props.onValueChange({ value: next });
    assert.deepEqual(destinations, [destination]);
  });
}
