/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import * as chakra from "@chakra-ui/react";
import * as router from "react-router-dom";
import * as userIcons from "react-icons/fa6";
import * as settingsIcons from "react-icons/io";
import ts from "typescript";
import type { UserContextType, UserInfo } from "../../User.context.tsx";
import type { ProfileIconPopover } from "./ProfileIconPopover.tsx";
import { loadNavigation } from "../../navigation.test-support.ts";

const UserContext = React.createContext<UserContextType | undefined>(undefined);
const modules: Record<string, unknown> = {
  react: React,
  "react/jsx-runtime": jsxRuntime,
  "@chakra-ui/react": chakra,
  "react-router-dom": router,
  "react-icons/fa6": userIcons,
  "react-icons/io": settingsIcons,
  "@/types": { UserContext },
  "@/routes": { routes: { LOGIN: "/login", PROFILE: "/profile" } },
  "@/navigation": loadNavigation("owner"),
  "../LogoutButton": { LogoutButton: () => null },
};
const code = ts.transpileModule(
  readFileSync(new URL("./ProfileIconPopover.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;
const exports: { ProfileIconPopover?: typeof ProfileIconPopover } = {};
runInNewContext(code, {
  exports,
  require: (name: string) => {
    assert.ok(name in modules, `Unexpected import: ${name}`);
    return modules[name];
  },
});
assert.ok(exports.ProfileIconPopover);
const Component = exports.ProfileIconPopover;

function controls(user: UserInfo | null | "ERROR" | undefined) {
  const value = user === undefined ? undefined : {
    user,
    profile: null,
    getProfileInfo: () => Promise.resolve(),
    getUserInfo: () => Promise.resolve(),
  };
  const markup = renderToStaticMarkup(React.createElement(
    chakra.ChakraProvider,
    {
      value: chakra.defaultSystem,
      children: React.createElement(
        router.MemoryRouter,
        null,
        React.createElement(UserContext.Provider, { value }, React.createElement(Component)),
      ),
    },
  ));
  return markup.match(/<(?:a|button)\b[^>]*>/g) ?? [];
}

test("visitors without a signed-in account have an accessible login link", () => {
  for (const user of [null, undefined, "ERROR"] as const) {
    const elements = controls(user);
    assert.ok(elements.some((tag) =>
      tag.startsWith("<a ") && tag.includes('aria-label="Log in"') && tag.includes('href="/login"'),
    ));
    assert.ok(!elements.some((tag) => tag.includes('aria-label="Open account menu"')));
  }
});

test("signed-in users keep the account menu and regain the login link after logout", () => {
  for (const id of ["owner", "another-user"]) {
    assert.ok(controls({ id, email: "" }).some((tag) =>
      tag.startsWith("<button ") && tag.includes('aria-label="Open account menu"'),
    ));
    assert.ok(controls(null).some((tag) =>
      tag.startsWith("<a ") && tag.includes('aria-label="Log in"') && tag.includes('href="/login"'),
    ));
  }
});
