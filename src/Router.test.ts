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
import { loadNavigation } from "./navigation.test-support.ts";
import type { AccessUser } from "./access.ts";

const code = ts.transpileModule(
  readFileSync(new URL("./Router.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

const DashboardPage = () => null;
const Todo = () => null;
const ChoresPage = () => null;
const PrivateRoute = () => null;
const Navigate = () => null;
const navigation = loadNavigation("owner");
let currentUser: AccessUser = { id: "owner", email: "" };
const modules: Record<string, unknown> = {
  react: {
    lazy: (load: () => Promise<unknown>) => load,
    useContext: () => ({ user: currentUser }),
  },
  "react/jsx-runtime": jsxRuntime,
  "react-router-dom": {
    Routes: () => null,
    Route: () => null,
    Navigate,
    useLocation: () => ({ pathname: "/" }),
  },
  "./routes": { routes },
  "./PrivateRoute": { PrivateRoute },
  "./navigation": navigation,
  "./types": { UserContext: {} },
  "./components/RouteBoundary": { RouteBoundary: () => null },
  "./scenes/Dashboard/DashboardPage": { DashboardPage },
  "./scenes/Todo": { Todo },
  "./scenes/Chores/ChoresPage": { ChoresPage },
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

function assertRedirect(element: ReactNode, destination: string) {
  assert.ok(isValidElement<{ to: string; replace: boolean }>(element));
  assert.equal(element.type, Navigate);
  assert.equal(element.props.to, destination);
  assert.equal(element.props.replace, true);
}

test("unknown top-level URLs always redirect to the Dashboard", () => {
  const fallback = Children.toArray(children(children(Component()))).find(
    (element) => isValidElement<{ path: string }>(element) && element.props.path === "*",
  );
  assert.ok(isValidElement<{ element: ReactNode }>(fallback));
  assertRedirect(fallback.props.element, "/");
});

test("Home redirects logged-out users to Login instead of loading the dashboard", () => {
  try {
    for (const user of [null, undefined, "ERROR"] as const) {
      currentUser = user;
      const home = Children.toArray(children(children(Component()))).find(
        (element) => isValidElement<{ path: string }>(element) && element.props.path === routes.HOME,
      );
      assert.ok(isValidElement<{ element: ReactNode }>(home));
      assertRedirect(home.props.element, routes.LOGIN);
    }
  } finally {
    currentUser = { id: "owner", email: "" };
  }
});

test("all configured scenes, including public ones, use the shared route guard", () => {
  const registered = Children.toArray(children(children(Component())));
  for (const scene of Object.values(navigation.sceneConfig)) {
    const route = registered.find((element) =>
      isValidElement<{ path: string }>(element) && element.props.path === scene.path,
    );
    assert.ok(isValidElement<{ element: ReactNode }>(route));
    const guard = route.props.element;
    assert.ok(isValidElement<{ scene: unknown }>(guard));
    assert.equal(guard.type, PrivateRoute);
    assert.equal(guard.props.scene, scene);
  }
});

for (const [file, name] of [
  ["./scenes/Meals/MealsRouter.tsx", "MealsRouter"],
  ["./scenes/JavaZone/JavaZoneRouter.tsx", "JavaZoneRouter"],
  ["./scenes/Chores/ChoresRouter.tsx", "ChoresRouter"],
] as const) {
  test(`${name} redirects unknown paths home`, () => {
    const exports: Record<string, (props: { sessions: [] }) => ReactNode> = {};
    const code = ts.transpileModule(
      readFileSync(new URL(file, import.meta.url), "utf8"),
      { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
    ).outputText;
    const nestedModules: Record<string, unknown> = {
      ...modules,
      "@chakra-ui/react": { Tabs: { Content: () => null } },
      "@/routes": { routes },
      "@/components/RouteBoundary": { RouteBoundary: () => null },
      "./ProgramPage": { ProgramPage: () => null },
      "./FavoritesPage": { FavoritesPage: () => null },
    };
    runInNewContext(code, {
      exports,
      require: (name: string) => {
        assert.ok(name in nestedModules, `Unexpected import: ${name}`);
        return nestedModules[name];
      },
    });
    const Component = exports[name];
    assert.ok(Component);
    const routeElements = Children.toArray(children(children(Component({ sessions: [] }))));
    const route = routeElements.find((element) =>
      isValidElement<{ path?: string }>(element) && element.props.path === "*",
    );
    assert.ok(isValidElement<{ element: ReactNode }>(route));
    assertRedirect(route.props.element, routes.HOME);
  });
}

for (const [path, page, restricted] of [
  ["/", DashboardPage, false],
  ["/todo", Todo, true],
  [routes.CHORES.ROOT, ChoresPage, true],
] as const) {
  test(`${path} loads the correct page with ${restricted ? "restricted" : "dashboard-managed"} access`, async () => {
    const route = Children.toArray(children(children(Component()))).find(
      (element) => isValidElement<{ path: string }>(element) && element.props.path === path,
    );
    assert.ok(isValidElement<{ element: ReactNode }>(route));
    let content = route.props.element;
    if (restricted) {
      assert.ok(isValidElement<{ scene: { path: string; access: string } }>(content));
      assert.equal(content.type, PrivateRoute);
      assert.equal(content.props.scene.path, path);
      assert.equal(content.props.scene.access, "allowed-user");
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
