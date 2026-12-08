/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { isValidElement } from "react";
import * as jsxRuntime from "react/jsx-runtime";
import ts from "typescript";
import type { AccessUser } from "../../access.ts";
import type { Menu } from "./Menu.tsx";

let currentUser: AccessUser;
const modules: Record<string, unknown> = {
  react: { useContext: () => currentUser === undefined ? undefined : { user: currentUser } },
  "react/jsx-runtime": jsxRuntime,
  "@chakra-ui/react": { Box: "div", Flex: "header" },
  "@/types": { UserContext: {} },
  "./MobileMenu": { MobileMenu: () => null },
  "./MenuItems": { MenuItems: () => null },
  "./ProfileIconPopover": { ProfileIconPopover: () => null },
};
const code = ts.transpileModule(
  readFileSync(new URL("./Menu.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;
const exports: { Menu?: typeof Menu } = {};
runInNewContext(code, {
  exports,
  require: (name: string) => {
    assert.ok(name in modules, `Unexpected import: ${name}`);
    return modules[name];
  },
});
assert.ok(exports.Menu);
const Component = exports.Menu;

test("logged-out users have no Home, profile, or empty mobile navigation controls", () => {
  for (const user of [null, undefined, "ERROR"] as const) {
    currentUser = user;
    assert.equal(Component(), null);
  }
});

test("navigation remains available to signed-in users and disappears after logout", () => {
  for (const id of ["owner", "another-user"]) {
    currentUser = { id, email: "" };
    assert.ok(isValidElement(Component()));
    currentUser = null;
    assert.equal(Component(), null);
  }
});
