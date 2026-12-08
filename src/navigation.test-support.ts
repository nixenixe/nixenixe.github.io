/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as icons from "react-icons/lu";
import { matchPath } from "react-router-dom";
import ts from "typescript";
import { routes } from "./routes.ts";

function execute(file: string, exports: object, modules: Record<string, unknown>, allowedUserId?: string) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8")
    .replace("import.meta.env", "environment");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  runInNewContext(code, {
    exports,
    environment: { VITE_TODOIST_ALLOWED_USER_ID: allowedUserId },
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
}

export function loadNavigation(allowedUserId?: string) {
  const access: Partial<typeof import("./access.ts")> = {};
  execute("./access.ts", access, {}, allowedUserId);
  assert.ok(access.canAccess);
  assert.ok(access.isAllowedUser);

  const navigation: Partial<typeof import("./navigation.ts")> = {};
  execute("./navigation.ts", navigation, {
    "./access": access,
    "./routes": { routes },
    "react-router-dom": { matchPath },
    "react-icons/lu": icons,
  });
  assert.ok(navigation.sceneConfig);
  assert.ok(navigation.canAccessScene);
  assert.ok(navigation.getVisibleMenuItems);
  return {
    canAccess: access.canAccess,
    isAllowedUser: access.isAllowedUser,
    sceneConfig: navigation.sceneConfig,
    canAccessScene: navigation.canAccessScene,
    getVisibleMenuItems: navigation.getVisibleMenuItems,
  };
}
