/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { isValidElement } from "react";
import * as jsxRuntime from "react/jsx-runtime";
import ts from "typescript";
import { matchPath } from "react-router-dom";
import { loadNavigation } from "./navigation.test-support.ts";
import type { PrivateRoute } from "./PrivateRoute.tsx";
import type { UserInfo } from "./User.context.tsx";
import type { SceneDefinition } from "./navigation.ts";
import type { AccessUser } from "./access.ts";
import { routes } from "./routes.ts";

function policy(allowedUserId?: string) {
  return loadNavigation(allowedUserId).isAllowedUser;
}

test("restricted features require the configured signed-in user", () => {
  const allowed = policy("owner");
  assert.equal(allowed({ id: "owner", email: "" }), true);
  assert.equal(allowed({ id: "another-user", email: "" }), false);
  assert.equal(allowed(null), false);
  assert.equal(allowed(undefined), false);
  assert.equal(allowed("ERROR"), false);
});

test("missing and empty configuration deny restricted features", () => {
  for (const configuredId of [undefined, ""]) {
    const allowed = policy(configuredId);
    assert.equal(allowed({ id: "owner", email: "" }), false);
    assert.equal(allowed({ id: "", email: "" }), false);
    assert.equal(allowed(null), false);
  }
});

const guardCode = ts.transpileModule(
  readFileSync(new URL("./PrivateRoute.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

function guardResult(
  user: UserInfo | null | "ERROR" | undefined,
  allowedUserOnly: boolean,
  allowedUserId: string | undefined,
  enabled = true,
) {
  const navigation = loadNavigation(allowedUserId);
  const scene = allowedUserOnly ? navigation.sceneConfig.todo : navigation.sceneConfig.profile;
  Object.assign(scene, { enabled });
  return sceneGuardResult(navigation, scene, user);
}

function sceneGuardResult(
  navigation: ReturnType<typeof loadNavigation>,
  scene: SceneDefinition,
  user: AccessUser,
  pathname = scene.path,
) {
  const Navigate = () => null;
  const modules: Record<string, unknown> = {
    react: { useContext: () => ({ user }) },
    "react/jsx-runtime": jsxRuntime,
    "react-router-dom": { matchPath, Navigate, useLocation: () => ({ pathname }) },
    "./types": { UserContext: {} },
    "./navigation": navigation,
    "./routes": { routes: { HOME: "/" } },
  };
  const exports: { PrivateRoute?: typeof PrivateRoute } = {};
  runInNewContext(guardCode, {
    exports,
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
  assert.ok(exports.PrivateRoute);
  const result = exports.PrivateRoute({ children: "page", scene });
  if (result === "page") return result;
  assert.ok(isValidElement<{ to: string; replace: boolean }>(result));
  assert.equal(result.type, Navigate);
  assert.equal(result.props.replace, true);
  return result.props.to;
}

test("account routes allow every signed-in user regardless of feature configuration", () => {
  for (const configuredId of ["owner", undefined, ""]) {
    for (const id of ["owner", "another-user"]) {
      assert.equal(guardResult({ id, email: "" }, false, configuredId), "page");
    }
    for (const user of [null, undefined, "ERROR"] as const) {
      assert.equal(guardResult(user, false, configuredId), "/");
    }
  }
});

test("restricted routes redirect everyone except the configured user to the Dashboard", () => {
  const owner = { id: "owner", email: "" };
  assert.equal(guardResult(owner, true, "owner"), "page");
  assert.equal(
    guardResult({ id: "another-user", email: "" }, true, "owner"),
    "/",
  );
  for (const user of [null, undefined, "ERROR"] as const) {
    assert.equal(guardResult(user, true, "owner"), "/");
  }
  for (const configuredId of [undefined, ""]) {
    assert.equal(guardResult(owner, true, configuredId), "/");
  }
});

test("disabled routes redirect even the configured user to the Dashboard", () => {
  for (const allowedUserOnly of [false, true]) {
    assert.equal(guardResult({ id: "owner", email: "" }, allowedUserOnly, "owner", false), "/");
  }
});

for (const [sceneKey, root, destination, nestedPath, user] of [
  ["javaZone", "/javazone", routes.JAVAZONE.PROGRAM, routes.JAVAZONE.FAVORITES, null],
  ["meals", "/meals", routes.MEALS.PLANNER, routes.MEALS.RECIPES, { id: "owner", email: "" }],
  ["chores", "/chores", routes.CHORES.CALENDAR, routes.CHORES.LIST, { id: "owner", email: "" }],
] as const) {
  test(`entering ${root} redirects to its default before rendering the scene`, () => {
    const navigation = loadNavigation("owner");
    const scene = navigation.sceneConfig[sceneKey];
    Object.assign(scene, { enabled: true });
    for (const pathname of [root, `${root}/`]) {
      assert.equal(sceneGuardResult(navigation, scene, user, pathname), destination);
    }
    assert.equal(sceneGuardResult(navigation, scene, user, destination), "page");
    assert.equal(sceneGuardResult(navigation, scene, user, nestedPath), "page");
  });

  test(`${root} redirects home instead when its default child is disabled`, () => {
    const navigation = loadNavigation("owner");
    const scene = navigation.sceneConfig[sceneKey];
    Object.assign(scene, { enabled: true });
    const child = scene.children.find(({ path }) => path === destination);
    assert.ok(child);
    Object.assign(child, { enabled: false });
    assert.equal(sceneGuardResult(navigation, scene, user, root), "/");
  });
}

test("a section default redirect cannot bypass the parent access policy", () => {
  const navigation = loadNavigation("owner");
  assert.equal(sceneGuardResult(navigation, navigation.sceneConfig.meals, null, "/meals"), "/");
  for (const user of [null, { id: "owner", email: "" }, { id: "another-user", email: "" }]) {
    for (const pathname of ["/javazone", routes.JAVAZONE.PROGRAM, routes.JAVAZONE.FAVORITES, routes.JAVAZONE.CALENDAR]) {
      assert.equal(sceneGuardResult(navigation, navigation.sceneConfig.javaZone, user, pathname), "/");
    }
  }
});

test("the Statistics route inherits the Chores access policy", () => {
  const navigation = loadNavigation("owner");
  const scene = navigation.sceneConfig.chores;
  assert.equal(sceneGuardResult(navigation, scene, { id: "owner", email: "" }, routes.CHORES.STATISTICS), "page");
  assert.equal(sceneGuardResult(navigation, scene, { id: "another-user", email: "" }, routes.CHORES.STATISTICS), "/");
  assert.equal(sceneGuardResult(navigation, scene, null, routes.CHORES.STATISTICS), "/");
});
