/// <reference types="node" />

import assert from "node:assert/strict";
import { test } from "node:test";
import { matchPath } from "react-router-dom";
import { loadNavigation } from "./navigation.test-support.ts";
import { routes } from "./routes.ts";

const owner = { id: "owner", email: "" };
const otherUser = { id: "another-user", email: "" };

test("scene access and menu visibility respect the configured disabled and allowed-user policies", () => {
  const { sceneConfig, canAccessScene, getVisibleMenuItems } = loadNavigation("owner");
  for (const user of [null, undefined, "ERROR", otherUser] as const) {
    assert.equal(canAccessScene(sceneConfig.javaZone, user), false);
    assert.equal(canAccessScene(sceneConfig.todo, user), false);
    assert.equal(canAccessScene(sceneConfig.chores, user), false);
    assert.deepEqual(Array.from(getVisibleMenuItems(user), ({ label }) => label), ["Home"]);
  }
  assert.equal(canAccessScene(sceneConfig.profile, otherUser), true);
  assert.equal(canAccessScene(sceneConfig.profile, null), false);
  assert.deepEqual(
    Array.from(getVisibleMenuItems(owner), ({ label }) => label),
    ["Home", "To-do", "Chores", "Products", "Workouts", "Meals"],
  );
  assert.equal(canAccessScene(sceneConfig.chores, owner), true);
  assert.equal(getVisibleMenuItems(owner).find(({ label }) => label === "Chores")?.path, routes.CHORES.CALENDAR);
});

test("Home links to the dashboard and is only active at the root", () => {
  const { getVisibleMenuItems } = loadNavigation("owner");
  const home = getVisibleMenuItems(null)[0];
  assert.equal(home.path, routes.HOME);
  assert.ok(matchPath(home.match, routes.HOME));
  assert.equal(matchPath(home.match, routes.PRODUCTS), null);
});

test("disabled scenes deny everyone and disappear from navigation, including public scenes", () => {
  const { sceneConfig, canAccessScene, getVisibleMenuItems } = loadNavigation("owner");
  Object.assign(sceneConfig.javaZone, { enabled: false });
  Object.assign(sceneConfig.products, { enabled: false });
  for (const user of [owner, otherUser, null]) {
    assert.equal(canAccessScene(sceneConfig.javaZone, user, routes.JAVAZONE.PROGRAM), false);
    assert.equal(canAccessScene(sceneConfig.products, user), false);
    assert.ok(!getVisibleMenuItems(user).some(({ label }) => label === "JavaZone" || label === "Products"));
  }
});

test("hiding a menu item does not disable its route", () => {
  const { sceneConfig, canAccessScene, getVisibleMenuItems } = loadNavigation("owner");
  Object.assign(sceneConfig.products.menu, { enabled: false });
  assert.equal(canAccessScene(sceneConfig.products, owner), true);
  assert.ok(!getVisibleMenuItems(owner).some(({ label }) => label === "Products"));
});

test("nested route policies cannot bypass the scene policy or remain linked when disabled", () => {
  const { sceneConfig, canAccessScene, getVisibleMenuItems } = loadNavigation("owner");
  const planner = sceneConfig.meals.children.find(({ path }) => path === routes.MEALS.PLANNER);
  assert.ok(planner);
  Object.assign(planner, { enabled: false });
  assert.equal(canAccessScene(sceneConfig.meals, owner, routes.MEALS.PLANNER), false);
  assert.equal(canAccessScene(sceneConfig.meals, owner, `${routes.MEALS.PLANNER}/`), false);
  assert.equal(canAccessScene(sceneConfig.meals, owner, routes.MEALS.RECIPES), true);
  assert.equal(canAccessScene(sceneConfig.meals, otherUser, routes.MEALS.RECIPES), false);
  assert.ok(!getVisibleMenuItems(owner).some(({ label }) => label === "Meals"));

  Object.assign(sceneConfig.javaZone, { enabled: true });
  assert.equal(canAccessScene(sceneConfig.javaZone, null, routes.JAVAZONE.PROGRAM), true);
  const favorites = sceneConfig.javaZone.children.find(({ path }) => path === routes.JAVAZONE.FAVORITES);
  assert.ok(favorites);
  Object.assign(favorites, { access: "allowed-user" });
  assert.equal(canAccessScene(sceneConfig.javaZone, null, routes.JAVAZONE.FAVORITES), false);
  assert.equal(canAccessScene(sceneConfig.javaZone, owner, routes.JAVAZONE.FAVORITES), true);
});

test("missing configuration keeps public scenes available but never grants allowed-user access", () => {
  for (const id of [undefined, ""]) {
    const { sceneConfig, canAccessScene, getVisibleMenuItems } = loadNavigation(id);
    assert.equal(canAccessScene(sceneConfig.todo, owner), false);
    assert.equal(canAccessScene(sceneConfig.profile, otherUser), true);
    assert.equal(canAccessScene(sceneConfig.login, null), true);
    assert.deepEqual(Array.from(getVisibleMenuItems(owner), ({ label }) => label), ["Home"]);
  }
});
