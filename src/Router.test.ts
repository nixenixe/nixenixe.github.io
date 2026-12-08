/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { Children, isValidElement, type ReactNode } from "react";
import * as jsxRuntime from "react/jsx-runtime";
import ts from "typescript";
import { routes } from "./routes.ts";
import type { Router } from "./Router.tsx";

const code = ts.transpileModule(
  readFileSync(new URL("./Router.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

const DashboardPage = () => null;
const Todo = () => null;
const PrivateRoute = () => null;
const modules: Record<string, unknown> = {
  react: {
    lazy: (load: () => Promise<unknown>) => load,
    useContext: () => ({ user: { id: "owner" } }),
  },
  "react/jsx-runtime": jsxRuntime,
  "react-router-dom": {
    Routes: () => null,
    Route: () => null,
    Navigate: () => null,
    useLocation: () => ({ pathname: "/" }),
  },
  "./routes": { routes },
  "./PrivateRoute": { PrivateRoute },
  "./components/RouteBoundary": { RouteBoundary: () => null },
  "./types": { UserContext: {} },
  "./access": { isAllowedUser: () => true },
  "./scenes/Dashboard/DashboardPage": { DashboardPage },
  "./scenes/Todo": { Todo },
};
const exports: { Router?: typeof Router } = {};
runInNewContext(code, {
  exports,
  require: (name: string) => {
    assert.ok(name in modules, `Unexpected import: ${name}`);
    return modules[name];
  },
});
assert.ok(exports.Router);
const Component = exports.Router;

function children(element: ReactNode) {
  assert.ok(isValidElement<{ children: ReactNode }>(element));
  return element.props.children;
}

for (const [path, page, restricted] of [
  ["/", DashboardPage, false],
  ["/todo", Todo, true],
] as const) {
  test(`${path} loads the correct page with ${restricted ? "restricted" : "dashboard-managed"} access`, async () => {
    const route = Children.toArray(children(children(Component()))).find(
      (element) => isValidElement<{ path: string }>(element) && element.props.path === path,
    );
    assert.ok(isValidElement<{ element: ReactNode }>(route));
    let content = route.props.element;
    if (restricted) {
      assert.ok(isValidElement<{ allowedUserOnly: boolean }>(content));
      assert.equal(content.type, PrivateRoute);
      assert.equal(content.props.allowedUserOnly, true);
      content = children(content);
    }
    assert.ok(isValidElement(content));
    const load: unknown = content.type;
    assert.ok(typeof load === "function");
    const loaded: unknown = await load();
    assert.ok(loaded && typeof loaded === "object" && "default" in loaded);
    assert.equal(loaded.default, page);
  });
}
