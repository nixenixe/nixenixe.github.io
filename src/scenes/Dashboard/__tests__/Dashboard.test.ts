/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createContext, isValidElement, useContext, type ComponentPropsWithoutRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as jsxRuntime from "react/jsx-runtime";
import * as chakra from "@chakra-ui/react";
import * as icons from "react-icons/lu";
import ts from "typescript";
import moment from "moment";
import { routes } from "../../../routes.ts";
import type { Dashboard } from "../types.ts";
import type { ChoreCalendarItem } from "../../Chores/types.ts";
import type { DashboardPage } from "../DashboardPage.tsx";
import type { DashboardWidgets } from "../DashboardWidgets.tsx";
import { loadNavigation } from "../../../navigation.test-support.ts";

const navigation = loadNavigation("owner");
const WidgetUserContext = createContext({ user: { id: "owner", email: "" } });

function load<T>(file: string, modules: Record<string, unknown>): T {
  const code = ts.transpileModule(
    readFileSync(new URL(file, import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
  ).outputText;
  const exports = {};
  runInNewContext(code, {
    exports,
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
  return exports as T;
}

function loadWidgets(expanded = false) {
  return load<{ DashboardWidgets: typeof DashboardWidgets }>(
  "../DashboardWidgets.tsx",
  {
    react: { useContext },
    "@chakra-ui/react": expanded ? {
      ...chakra,
      Collapsible: {
        ...chakra.Collapsible,
        Root: (props: chakra.CollapsibleRootProps) =>
          jsxRuntime.jsx(chakra.Collapsible.Root, { ...props, open: true }),
      },
    } : chakra,
    "react/jsx-runtime": jsxRuntime,
    "react-icons/lu": icons,
    "react-router-dom": {
      Link: ({ to, ...props }: { to: string } & Omit<ComponentPropsWithoutRef<"a">, "href">) =>
        jsxRuntime.jsx("a", { ...props, href: to }),
    },
    "@/components/PageHeader": {
      PageHeader: ({ title }: { title: string }) => jsxRuntime.jsx("h1", { children: title }),
    },
    "@/components/Message": load("../../../components/Message.tsx", {
      "@chakra-ui/react": chakra,
      "react/jsx-runtime": jsxRuntime,
    }),
    "../Chores/ChoreCalendarCard": {
      ChoreCalendarCard: ({ item, showDates, completionOnly }: {
        item: ChoreCalendarItem; showDates?: boolean; completionOnly?: boolean;
      }) => jsxRuntime.jsx("li", {
        "data-occurrence-id": item.id, "data-show-dates": showDates, "data-completion-only": completionOnly,
        children: item.chore.name,
      }),
    },
    "@/routes": { routes },
    "@/types": { UserContext: WidgetUserContext },
    "@/navigation": navigation,
    moment,
  },
);
}

const { DashboardWidgets: Widgets } = loadWidgets();
const { DashboardWidgets: ExpandedWidgets } = loadWidgets(true);

function emptyDashboard(): Dashboard {
  const summary = {
    total: 0, completed: 0, remaining: 0, skipped: 0, vacation: 0,
    completed_minutes: 0, remaining_minutes: 0, completion_percentage: null,
  };
  return {
    date: "2026-12-08",
    week_start: "2026-12-07",
    todos: { total: 0, completed: 0, remaining: 0, remaining_minutes: 0, items: [] },
    meal_plan: { today: [], upcoming: [] },
    shopping_list: { total: 0, checked: 0, remaining: 0, items: [] },
    products: { threshold_days: 14, count: 0, running_low: [] },
    workouts: { count: 0, total_minutes: 0, distance_km: 0, elevation_m: 0 },
    chores: {
      today: { ...summary, date: "2026-12-08", items: [] },
      week: { ...summary, week_start: "2026-12-07", week_end: "2026-12-13" },
      overdue_this_week: { count: 0, remaining_minutes: 0, items: [] },
      outstanding: { count: 0, remaining_minutes: 0, items: [] },
    },
  };
}

function render(dashboard: Dashboard, expanded = false, choresRefreshFailed = false) {
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem,
    children: jsxRuntime.jsx(expanded ? ExpandedWidgets : Widgets, {
      dashboard, onChoresChanged: () => {}, choresRefreshFailed,
    }),
  }));
  const text = html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  return { html, text };
}

test("a failed refresh exposes the dashboard alert and Retry above the collapsed widgets", () => {
  const { html } = render(emptyDashboard(), false, true);
  const alert = html.match(/<div[^>]*role="alert"[^>]*>[\s\S]*?<\/button>/)?.[0];
  assert.ok(alert);
  assert.match(alert, /The displayed data may be out of date\./);
  assert.match(alert, /<button[^>]*>Retry<\/button>/);
  assert.ok(html.indexOf(alert) < html.indexOf('aria-label="Toggle To-do widget"'));
  assert.ok(!render(emptyDashboard()).html.includes('role="alert"'));
});

test("widgets show returned summaries, details, zero quantities, and missing estimates", () => {
  const dashboard = emptyDashboard();
  dashboard.todos = {
    total: 3, completed: 1, remaining: 2, remaining_minutes: 1500,
    items: [{ id: "task", title: "Plan the garden", duration_minutes: 1500 }],
  };
  dashboard.meal_plan = {
    today: [{ id: "meal", meal_date: dashboard.date, recipe_id: "recipe", title: null, recipe_name: "Pasta", servings: 2 }],
    upcoming: [{ id: "next", meal_date: "2026-12-09", recipe_id: null, title: "Dinner out", recipe_name: "", servings: 1 }],
  };
  dashboard.shopping_list = {
    total: 4, checked: 2, remaining: 2,
    items: [
      { id: "milk", name: "Milk", category: "Dairy", quantity: 0, unit: "l" },
      { id: "apples", name: "Apples", category: "Fruit", quantity: null, unit: null },
    ],
  };
  dashboard.products = {
    threshold_days: 10, count: 2,
    running_low: [
      { id: "soap", name: "Soap", brand: null, category: "Bathroom", stock: 0, days_until_next_opening: 0, average_lifetime: 20 },
      { id: "shampoo", name: "Shampoo", brand: null, category: "Bathroom", stock: 1, days_until_next_opening: 5, average_lifetime: null },
    ],
  };
  dashboard.workouts = { count: 3, total_minutes: 90, distance_km: 7.5, elevation_m: 120 };
  const { html, text } = render(dashboard, true);
  for (const expected of [
    "2 remaining", "1 of 3 completed", `${(1500).toLocaleString()} min left`, "Plan the garden",
    "Pasta", "Dinner out", "Servings: 2", "2 to pick up", "2 of 4 checked off",
    "Milk", "0 l", "Quantity not specified", "2 running low", "Next opening within 10 days",
    "Stock: 0", "Next opening due today", "Average lifespan: 20 days",
    "Next opening in 5 days", "Average lifespan unavailable",
    "3 workouts", "90 min", "7.5 km", "120 m",
  ]) {
    assert.ok(text.includes(expected), `Missing dashboard content: ${expected}`);
  }
  for (const href of [routes.TODO, routes.MEALS.PLANNER, routes.PRODUCTS, routes.WORKOUTS]) {
    assert.ok(html.includes(`href="${href}"`), `Missing navigation to ${href}`);
  }
  assert.ok(html.includes(dashboard.week_start));
});

for (const [weekStart, weekEnd, weekNumber] of [
  ["2026-12-07", "2026-12-13", 50],
  ["2026-12-28", "2027-01-03", 53],
  ["2024-12-30", "2025-01-05", 1],
] as const) {
  test(`dashboard heading shows ISO week ${weekNumber} and the full range starting ${weekStart}`, () => {
    const dashboard = emptyDashboard();
    dashboard.week_start = weekStart;
    const { html, text } = render(dashboard);
    const dates = [weekStart, weekEnd].map((date) =>
      new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
        month: "short", day: "numeric", year: "numeric",
      }),
    );
    assert.ok(text.includes(`Dashboard Week ${weekNumber} · ${dates[0]} - ${dates[1]}`));
    assert.ok(html.includes(`dateTime="${weekStart}"`));
    assert.ok(html.includes(`dateTime="${weekEnd}"`));
    assert.ok(!text.includes("Week of"));
  });
}

test("overdue product openings display the elapsed days rather than a negative countdown", () => {
  const dashboard = emptyDashboard();
  dashboard.products.count = 1;
  dashboard.products.running_low = [{
    id: "soap", name: "Soap", brand: null, category: "Bathroom", stock: 1,
    days_until_next_opening: -3, average_lifetime: null,
  }];
  const { text } = render(dashboard, true);
  assert.ok(text.includes("Next opening overdue by 3 days"));
  assert.ok(!text.includes("Next opening in -3 days"));
});

test("widgets start collapsed with independent controls and accessible navigation links", () => {
  const { html, text } = render(emptyDashboard());
  const buttons = [...html.matchAll(/<button\b[^>]*>/g)].map(([button]) => button);
  const contentIds = new Set<string>();
  for (const title of ["To-do", "Chores", "Meals", "Shopping list", "Products", "Workouts"]) {
    const trigger = buttons.find((button) => button.includes(`aria-label="Toggle ${title} widget"`));
    assert.ok(trigger, `Missing toggle for ${title}`);
    assert.ok(trigger.includes('aria-expanded="false"'));
    const contentId = trigger.match(/aria-controls="([^"]+)"/)?.[1];
    assert.ok(contentId, `Missing content relationship for ${title}`);
    contentIds.add(contentId);
    assert.ok(html.includes(`aria-label="Open ${title}"`));
  }
  assert.equal(contentIds.size, 6);
  assert.ok(!text.includes("No tasks yet."));
  assert.ok(text.includes("No meals planned for today."));
  assert.ok(!text.includes("No products running low."));
});

test("collapsed widgets keep summaries and today's meals while hiding their details", () => {
  const dashboard = emptyDashboard();
  dashboard.todos.remaining = 2;
  dashboard.todos.items = [{ id: "task", title: "Hidden task details", duration_minutes: 15 }];
  dashboard.shopping_list.remaining = 3;
  dashboard.products.count = 4;
  dashboard.workouts.count = 5;
  dashboard.meal_plan = {
    today: [{ id: "today", meal_date: dashboard.date, recipe_id: null, title: "Pasta tonight", recipe_name: "", servings: 2 }],
    upcoming: [{ id: "next", meal_date: "2026-12-09", recipe_id: null, title: "Tomorrow's dinner", recipe_name: "", servings: 1 }],
  };
  const { text } = render(dashboard);
  for (const summary of ["2 remaining", "3 to pick up", "4 running low", "5 workouts", "Pasta tonight"]) {
    assert.ok(text.includes(summary), `Missing collapsed summary: ${summary}`);
  }
  assert.ok(!text.includes("Hidden task details"));
  assert.ok(!text.includes("Upcoming"));
  assert.ok(!text.includes("Tomorrow"));
  assert.ok(!text.includes("Training time"));
  assert.ok(!text.includes("Servings: 2"));
});

test("empty widgets explain their state without fake items or invalid totals", () => {
  const { html, text } = render(emptyDashboard(), true);
  for (const title of ["To-do", "Chores", "Meals", "Shopping list", "Products", "Workouts"]) {
    assert.ok(html.includes(`aria-label="Open ${title}"`));
    assert.ok(!text.includes(`Open ${title}`));
  }
  for (const expected of [
    "No tasks yet.", "No chores scheduled for today.", "No overdue chores this week.",
    "No outstanding chores from previous weeks.", "No meals planned for today.", "No upcoming meals planned.",
    "Nothing left to buy.", "No products running low.", "No workouts recorded for this week.",
    "0 min", "0 km", "0 m",
  ]) {
    assert.ok(text.includes(expected), `Missing empty state: ${expected}`);
  }
  assert.ok(!text.includes("NaN"));
  assert.ok(!text.includes("undefined"));
  assert.ok(!text.includes("null%"));
});

function choreOccurrence(id: string, name: string, date: string, status: ChoreCalendarItem["status"] = "PENDING"): ChoreCalendarItem {
  return {
    id, user_id: "owner", chore_id: "chore", schedule_rule_id: "rule", recurrence_type: "ONE_OFF", sequence_number: 1,
    due_date: date, planned_date: date, completed_date: status === "COMPLETED" ? date : null, status,
    sort_order: 0, created_at: "", updated_at: "", display_date: date, is_overdue: false, is_expired: false, is_vacation: false,
    chore: {
      id: "chore", user_id: "owner", name, category_id: null, description: null, duration_minutes: 15,
      recurrence_type: "ONE_OFF", archived: false, created_at: "", updated_at: "",
    },
    category: null,
    schedule_rule: {
      id: "rule", user_id: "owner", chore_id: "chore", recurrence_type: "ONE_OFF", interval_value: null,
      interval_unit: null, weekdays: [], start_date: date, effective_from: date, effective_until: null, created_at: "",
    },
  };
}

test("the chore widget shows backend counts and all three occurrence groups with calendar navigation", () => {
  const dashboard = emptyDashboard();
  Object.assign(dashboard.chores.today, {
    total: 3, completed: 1, remaining: 2, remaining_minutes: 30, completion_percentage: 33.3,
    items: [choreOccurrence("done", "Watered plants", dashboard.date, "COMPLETED")],
  });
  Object.assign(dashboard.chores.week, { completed: 3, remaining: 1, remaining_minutes: 15, completion_percentage: 75 });
  dashboard.chores.overdue_this_week = {
    count: 1, remaining_minutes: 15,
    items: [choreOccurrence("overdue", "Clean stove", "2026-12-07")],
  };
  dashboard.chores.outstanding = {
    count: 1, remaining_minutes: 25,
    items: [choreOccurrence("outstanding", "Clean oven", "2026-11-30")],
  };
  assert.ok(render(dashboard).text.includes("2 remaining today"));
  const { html, text } = render(dashboard, true);
  for (const value of ["Watered plants", "75% complete", "Clean stove", "1 overdue", "Clean oven", "1 outstanding"]) {
    assert.ok(text.includes(value), `Missing chore widget content: ${value}`);
  }
  assert.ok(html.includes(`href="${routes.CHORES.CALENDAR}"`));
  assert.ok(html.includes('data-occurrence-id="done" data-completion-only="true"'));
  assert.ok(html.includes('data-occurrence-id="outstanding" data-show-dates="true"'));
});

test("disabled scenes do not expose dashboard widgets or page links", () => {
  Object.assign(navigation.sceneConfig.products, { enabled: false });
  try {
    const { html, text } = render(emptyDashboard());
    assert.ok(!text.includes("Products"));
    assert.ok(!html.includes('aria-label="Open Products"'));
    assert.ok(html.includes('aria-label="Open To-do"'));
  } finally {
    Object.assign(navigation.sceneConfig.products, { enabled: true });
  }
});

function mountPage(responses: Array<Promise<Dashboard | "ERROR">>, allowedUser = true) {
  const states: unknown[] = [];
  let stateIndex = 0;
  let previousDependencies: unknown[] | undefined;
  let cleanup: (() => void) | undefined;
  let calls = 0;
  const Spinner = () => null;
  const Message = () => null;
  const UnderConstruction = "section";
  const { DashboardPage: Page } = load<{ DashboardPage: typeof DashboardPage }>("../DashboardPage.tsx", {
    react: {
      useContext: () => ({ user: { id: "user" } }),
      useState: (initial: unknown) => {
        const index = stateIndex++;
        if (!(index in states)) states[index] = initial;
        return [states[index], (value: unknown) => {
          states[index] = typeof value === "function" ? value(states[index]) : value;
        }];
      },
      useEffect: (effect: () => (() => void) | undefined, dependencies: unknown[]) => {
        if (previousDependencies && dependencies.every((value, index) => Object.is(value, previousDependencies?.[index]))) return;
        cleanup?.();
        previousDependencies = dependencies;
        cleanup = effect();
      },
    },
    "react/jsx-runtime": jsxRuntime,
    "@chakra-ui/react": { Heading: "h1" },
    "@/components/NarrowCenteredPage": { NarrowCenteredPage: UnderConstruction },
    "@/components/FullPageSpinner": { FullPageSpinner: Spinner },
    "@/components/Message": { Message },
    "@/access": { isAllowedUser: () => allowedUser },
    "@/types": { UserContext: {} },
    "./DashboardWidgets": { DashboardWidgets: Widgets },
    "./server": {
      getDashboard: () => {
        const response = responses[calls++];
        assert.ok(response, "Unexpected dashboard request");
        return response;
      },
    },
  });

  return {
    Spinner, Message, UnderConstruction,
    calls: () => calls,
    setAllowedUser: (allowed: boolean) => { allowedUser = allowed; },
    unmount: () => cleanup?.(),
    render() {
      stateIndex = 0;
      return Page();
    },
  };
}

test("non-allowed users see under construction without requesting dashboard data", async () => {
  const page = mountPage([], false);
  const construction = page.render();
  assert.equal(construction.type, page.UnderConstruction);
  const html = renderToStaticMarkup(construction);
  assert.ok(html.includes('alt="Under Construction"'));
  assert.ok(html.includes("<h1>"));
  await Promise.resolve();
  assert.equal(page.calls(), 0);
});

test("losing access hides widgets and ignores an in-flight dashboard response", async () => {
  let finish: ((dashboard: Dashboard) => void) | undefined;
  const pending = new Promise<Dashboard>((resolve) => { finish = resolve; });
  const page = mountPage([pending]);
  assert.equal(page.render().type, page.Spinner);
  page.setAllowedUser(false);
  assert.equal(page.render().type, page.UnderConstruction);
  assert.ok(finish);
  finish(emptyDashboard());
  await Promise.resolve();
  assert.equal(page.render().type, page.UnderConstruction);
  assert.equal(page.calls(), 1);
});

test("dashboard shows loading, reports a failed request, and retries successfully", async () => {
  const dashboard = emptyDashboard();
  const page = mountPage([Promise.resolve("ERROR"), Promise.resolve(dashboard)]);
  assert.equal(page.render().type, page.Spinner);
  await Promise.resolve();
  const error = page.render();
  assert.equal(error.type, page.Message);
  assert.ok(isValidElement<{ type: string; onRetry: () => void }>(error));
  assert.equal(error.props.type, "error");
  error.props.onRetry();
  assert.equal(page.render().type, page.Spinner);
  await Promise.resolve();
  const loaded = page.render();
  assert.equal(loaded.type, Widgets);
  assert.ok(isValidElement<{ dashboard: Dashboard }>(loaded));
  assert.equal(loaded.props.dashboard, dashboard);
  assert.equal(page.calls(), 2);
});

test("rejected requests show an error and late results after unmount are ignored", async () => {
  const rejected = mountPage([Promise.reject(new Error("Network unavailable"))]);
  rejected.render();
  await Promise.resolve();
  assert.equal(rejected.render().type, rejected.Message);

  let finish: ((dashboard: Dashboard) => void) | undefined;
  const pending = new Promise<Dashboard>((resolve) => { finish = resolve; });
  const page = mountPage([pending]);
  page.render();
  page.unmount();
  assert.ok(finish);
  finish(emptyDashboard());
  await Promise.resolve();
  assert.equal(page.render().type, page.Spinner);
});

test("chore changes refresh in place, keep stale content on failure, and can retry", async () => {
  const original = emptyDashboard();
  const updated = emptyDashboard();
  updated.chores.today.completed = 1;
  const page = mountPage([Promise.resolve(original), Promise.resolve("ERROR"), Promise.resolve(updated)]);
  page.render();
  await Promise.resolve();
  const widgetProps = () => {
    const widget = page.render();
    assert.equal(widget.type, Widgets);
    assert.ok(isValidElement<Parameters<typeof Widgets>[0]>(widget));
    return widget.props;
  };
  widgetProps().onChoresChanged();
  assert.equal(widgetProps().dashboard, original);
  assert.equal(widgetProps().choresRefreshing, true);
  await Promise.resolve();
  assert.equal(widgetProps().choresRefreshFailed, true);
  assert.equal(widgetProps().dashboard, original);
  widgetProps().onChoresChanged();
  assert.equal(widgetProps().choresRefreshing, true);
  await Promise.resolve();
  assert.equal(widgetProps().dashboard, updated);
  assert.equal(widgetProps().choresRefreshFailed, false);
  assert.equal(page.calls(), 3);
});
