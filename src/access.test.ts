/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { isValidElement } from "react";
import * as jsxRuntime from "react/jsx-runtime";
import ts from "typescript";
import type { isAllowedUser } from "./access.ts";
import type { PrivateRoute } from "./PrivateRoute.tsx";
import type { UserInfo } from "./User.context.tsx";

const source = readFileSync(new URL("./access.ts", import.meta.url), "utf8")
  .replace("import.meta.env", "environment");
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

function policy(allowedUserId?: string) {
  const exports: { isAllowedUser?: typeof isAllowedUser } = {};
  runInNewContext(code, {
    exports,
    environment: { VITE_TODOIST_ALLOWED_USER_ID: allowedUserId },
  });
  assert.ok(exports.isAllowedUser);
  return exports.isAllowedUser;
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
) {
  const Navigate = () => null;
  const modules: Record<string, unknown> = {
    react: { useContext: () => ({ user }) },
    "react/jsx-runtime": jsxRuntime,
    "react-router-dom": { Navigate },
    "./types": { UserContext: {} },
    "./access": { isAllowedUser: policy(allowedUserId) },
    "./routes": { routes: { LOGIN: "/login", JAVAZONE: { PROGRAM: "/javazone/program" } } },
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
  const result = exports.PrivateRoute({ children: "page", allowedUserOnly });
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
      assert.equal(guardResult(user, false, configuredId), "/login");
    }
  }
});

test("restricted routes redirect everyone except the configured user to JavaZone", () => {
  const owner = { id: "owner", email: "" };
  assert.equal(guardResult(owner, true, "owner"), "page");
  assert.equal(
    guardResult({ id: "another-user", email: "" }, true, "owner"),
    "/javazone/program",
  );
  for (const user of [null, undefined, "ERROR"] as const) {
    assert.equal(guardResult(user, true, "owner"), "/javazone/program");
  }
  for (const configuredId of [undefined, ""]) {
    assert.equal(guardResult(owner, true, configuredId), "/javazone/program");
  }
});
