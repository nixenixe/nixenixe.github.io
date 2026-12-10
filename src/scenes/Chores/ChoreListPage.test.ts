/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { Children, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as jsxRuntime from "react/jsx-runtime";
import * as chakra from "@chakra-ui/react";
import ts from "typescript";
import type { ChoreListPage } from "./ChoreListPage.tsx";
import type { ChoreCategoriesPanel } from "./ChoreCategoriesPanel.tsx";
import { recurrenceLabels, type ChoreCategory, type ChoreWithDetails } from "./types.ts";

const code = ts.transpileModule(
  readFileSync(new URL("./ChoreListPage.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;
const categoryCode = ts.transpileModule(
  readFileSync(new URL("./ChoreCategoriesPanel.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

function mount(
  responses: Array<Promise<ChoreWithDetails[] | ChoreCategory[] | "ERROR">>,
  name: "ChoreListPage" | "ChoreCategoriesPanel" = "ChoreListPage",
) {
  const states: unknown[] = [];
  let index = 0;
  let attempt: unknown;
  let cleanup: (() => void) | undefined;
  let calls = 0;
  let categoryChanges = 0;
  const Spinner = () => null;
  const Message = () => null;
  const getResponse = () => {
    const response = responses[calls++];
    assert.ok(response, "Unexpected request");
    return response;
  };
  const modules: Record<string, unknown> = {
    react: {
      useState: (initial: unknown) => {
        const position = index++;
        if (!(position in states)) states[position] = initial;
        return [states[position], (value: unknown) => {
          states[position] = typeof value === "function" ? value(states[position]) : value;
        }];
      },
      useEffect: (effect: () => () => void, dependencies: unknown[]) => {
        if (attempt === dependencies[0]) return;
        cleanup?.();
        attempt = dependencies[0];
        cleanup = effect();
      },
    },
    "react/jsx-runtime": jsxRuntime,
    "@chakra-ui/react": chakra,
    "@/components/FullPageSpinner": { FullPageSpinner: Spinner },
    "@/components/Message": { Message },
    "./ChoreCategoriesPanel": {
      ChoreCategoriesPanel: () => jsxRuntime.jsx("section", { "aria-label": "Categories" }),
    },
    "./AddChoreCategoryDialog": { AddChoreCategoryDialog: () => null },
    "./ArchivedChoresDialog": { ArchivedChoresDialog: () => null },
    "./AddChoreDialog": {
      AddChoreDialog: ({ chore }: { chore?: ChoreWithDetails }) => chore
        ? jsxRuntime.jsx("button", { "aria-label": `Edit ${chore.name}` })
        : null,
    },
    "./DeleteChoreCategoryPopover": { DeleteChoreCategoryPopover: () => null },
    "./DeleteChorePopover": {
      DeleteChorePopover: ({ chore }: { chore: ChoreWithDetails }) =>
        jsxRuntime.jsx("button", { "aria-label": `Delete ${chore.name}` }),
    },
    "./types": { recurrenceLabels },
    "./server": {
      getChores: getResponse,
      getChoreCategories: getResponse,
    },
  };
  const exports: {
    ChoreListPage?: typeof ChoreListPage;
    ChoreCategoriesPanel?: typeof ChoreCategoriesPanel;
  } = {};
  runInNewContext(name === "ChoreListPage" ? code : categoryCode, {
    exports,
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
  const Component = exports[name];
  assert.ok(Component);
  const renderPage = () => {
    index = 0;
    return Component({ onCategoriesChanged: () => { categoryChanges++; } });
  };
  return {
    Spinner, Message,
    calls: () => calls,
    categoryChanges: () => categoryChanges,
    unmount: () => cleanup?.(),
    renderPage,
    render() {
      const page = renderPage();
      assert.ok(isValidElement<{ children: ReactNode }>(page));
      const children = Children.toArray(page.props.children);
      const content = children[name === "ChoreListPage" ? 0 : 1];
      assert.ok(isValidElement<{ children: ReactNode }>(content));
      if (name === "ChoreCategoriesPanel") return content;
      const chores = Children.toArray(content.props.children).at(-1);
      assert.ok(isValidElement(chores));
      return chores;
    },
  };
}

function chore(id: string, name: string): ChoreWithDetails {
  return {
    id, name, user_id: "owner", category_id: null, description: null,
    duration_minutes: 0, recurrence_type: "ONE_OFF", archived: false,
    created_at: "", updated_at: "", chore_categories: null, chore_schedule_rules: [],
  };
}

test("loaded chores each have a box with their details, including uncategorized chores", async () => {
  const kitchen = chore("kitchen", "Clean kitchen");
  kitchen.description = "Wipe the counters";
  kitchen.duration_minutes = 15;
  kitchen.recurrence_type = "FIXED";
  kitchen.chore_categories = {
    id: "category", name: "Kitchen", user_id: "owner", created_at: "", updated_at: "",
  };
  const page = mount([Promise.resolve([kitchen, chore("plant", "Water plant")])]);
  assert.equal(page.render().type, page.Spinner);
  await Promise.resolve();
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: page.render(),
  }));
  assert.equal((html.match(/role="listitem"/g) ?? []).length, 2);
  for (const text of ["Clean kitchen", "Water plant", "Kitchen", "15 min", "0 min", "Fixed schedule", "One-off", "Wipe the counters"]) {
    assert.ok(html.includes(text), `Missing chore detail: ${text}`);
  }
  assert.equal(page.calls(), 1);
  assert.ok(html.includes('aria-label="Edit Clean kitchen"'));
  assert.ok(!html.includes('aria-label="Edit Water plant"'));
  assert.ok(!html.includes('aria-label="Delete Clean kitchen"'));
  assert.ok(html.includes('aria-label="Delete Water plant"'));
});

test("completion-based chores have edit icons while one-off chores do not", async () => {
  const oven = chore("oven", "Clean oven");
  oven.recurrence_type = "COMPLETION_BASED";
  const page = mount([Promise.resolve([oven, chore("plant", "Water plant")])]);
  page.render();
  await Promise.resolve();
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: page.render(),
  }));
  assert.ok(html.includes('aria-label="Edit Clean oven"'));
  assert.ok(!html.includes('aria-label="Edit Water plant"'));
});

test("an empty result shows an explicit empty state", async () => {
  const page = mount([Promise.resolve([])]);
  page.render();
  await Promise.resolve();
  const empty = page.render();
  assert.ok(isValidElement<{ role: string; children: string }>(empty));
  assert.equal(empty.props.role, "status");
  assert.equal(empty.props.children, "No chores yet.");
});

test("database errors show a retry control and a retry can load chores", async () => {
  const page = mount([Promise.resolve("ERROR"), Promise.resolve([])]);
  page.render();
  await Promise.resolve();
  const error = page.render();
  assert.equal(error.type, page.Message);
  assert.ok(isValidElement<{ type: string; onRetry: () => void }>(error));
  assert.equal(error.props.type, "error");
  error.props.onRetry();
  assert.equal(page.render().type, page.Spinner);
  await Promise.resolve();
  assert.notEqual(page.render().type, page.Message);
  assert.equal(page.calls(), 2);
});

test("rejected requests show an error and late responses after unmount are ignored", async () => {
  const rejected = mount([Promise.reject(new Error("Network unavailable"))]);
  rejected.render();
  await Promise.resolve();
  assert.equal(rejected.render().type, rejected.Message);

  let resolve: ((chores: ChoreWithDetails[]) => void) | undefined;
  const pending = new Promise<ChoreWithDetails[]>((finish) => { resolve = finish; });
  const page = mount([pending]);
  page.render();
  page.unmount();
  assert.ok(resolve);
  resolve([]);
  await Promise.resolve();
  assert.equal(page.render().type, page.Spinner);
});

test("categories are listed even when they are not assigned to a chore", async () => {
  const categories: ChoreCategory[] = [
    { id: "kitchen", name: "Kitchen", user_id: "owner", created_at: "", updated_at: "" },
    { id: "garden", name: "Garden", user_id: "owner", created_at: "", updated_at: "" },
  ];
  const page = mount([Promise.resolve(categories)], "ChoreCategoriesPanel");
  assert.equal(page.render().type, page.Spinner);
  await Promise.resolve();
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: page.renderPage(),
  }));
  assert.ok(html.includes("Categories"));
  assert.ok(html.includes("Kitchen"));
  assert.ok(html.includes("Garden"));
  assert.equal((html.match(/<li\b/g) ?? []).length, 2);
});

test("categories have an independent empty state and failed requests can be retried", async () => {
  const page = mount([Promise.resolve("ERROR"), Promise.resolve([])], "ChoreCategoriesPanel");
  page.render();
  await Promise.resolve();
  const error = page.render();
  assert.equal(error.type, page.Message);
  assert.ok(isValidElement<{ onRetry: () => void }>(error));
  error.props.onRetry();
  assert.equal(page.render().type, page.Spinner);
  await Promise.resolve();
  const empty = page.render();
  assert.ok(isValidElement<{ children: string }>(empty));
  assert.equal(empty.props.children, "No categories yet.");
  assert.equal(page.calls(), 2);
});

test("the categories section and separator remain present when chores are empty", async () => {
  const page = mount([Promise.resolve([])]);
  page.render();
  await Promise.resolve();
  const layout = page.renderPage();
  assert.ok(isValidElement<{ children: ReactNode }>(layout));
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: layout,
  }));
  assert.ok(html.includes("No chores yet."));
  assert.ok(html.includes('aria-label="Categories"'));
  assert.ok(html.includes('aria-orientation="vertical"'));
});

test("adding a category reloads the categories section", async () => {
  const page = mount([Promise.resolve([]), Promise.resolve([])], "ChoreCategoriesPanel");
  page.render();
  await Promise.resolve();
  const panel = page.renderPage();
  assert.ok(isValidElement<{ children: ReactNode }>(panel));
  const header = Children.toArray(panel.props.children)[0];
  assert.ok(isValidElement<{ children: ReactNode }>(header));
  const dialog = Children.toArray(header.props.children)[1];
  assert.ok(isValidElement<{ onAdded: () => void }>(dialog));
  dialog.props.onAdded();
  assert.equal(page.render().type, page.Spinner);
  await Promise.resolve();
  page.render();
  assert.equal(page.calls(), 2);
  assert.equal(page.categoryChanges(), 1);
});

test("category changes reload chore boxes to remove stale category names", async () => {
  const kitchen = chore("kitchen", "Clean counters");
  kitchen.chore_categories = {
    id: "category", name: "Kitchen", user_id: "owner", created_at: "", updated_at: "",
  };
  const updated = { ...kitchen, chore_categories: null };
  const page = mount([Promise.resolve([kitchen]), Promise.resolve([updated])]);
  page.render();
  await Promise.resolve();
  const layout = page.renderPage();
  assert.ok(isValidElement<{ children: ReactNode }>(layout));
  const sidebar = Children.toArray(layout.props.children).at(-1);
  assert.ok(isValidElement<{ children: ReactNode }>(sidebar));
  const categories = sidebar.props.children;
  assert.ok(isValidElement<{ onCategoriesChanged: () => void }>(categories));
  categories.props.onCategoriesChanged();
  assert.equal(page.render().type, page.Spinner);
  await Promise.resolve();
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: page.render(),
  }));
  assert.ok(html.includes("Clean counters"));
  assert.ok(!html.includes("Kitchen"));
  assert.equal(page.calls(), 2);
});

test("adding a chore reloads the definitions list", async () => {
  const page = mount([Promise.resolve([]), Promise.resolve([chore("new", "Clean kitchen")])]);
  page.render();
  await Promise.resolve();
  const layout = page.renderPage();
  assert.ok(isValidElement<{ children: ReactNode }>(layout));
  const main = Children.toArray(layout.props.children)[0];
  assert.ok(isValidElement<{ children: ReactNode }>(main));
  const toolbar = Children.toArray(main.props.children)[0];
  assert.ok(isValidElement<{ children: ReactNode }>(toolbar));
  const [dialog] = Children.toArray(toolbar.props.children);
  assert.ok(isValidElement<{ onAdded: () => void }>(dialog));
  dialog.props.onAdded();
  assert.equal(page.render().type, page.Spinner);
  await Promise.resolve();
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: page.render(),
  }));
  assert.ok(html.includes("Clean kitchen"));
  assert.equal(page.calls(), 2);
});

test("unarchiving from the archived chores dialog reloads the active list", async () => {
  const restored = { ...chore("restored", "Clean kitchen"), recurrence_type: "FIXED" as const };
  const page = mount([Promise.resolve([]), Promise.resolve([restored])]);
  page.render();
  await Promise.resolve();
  const root = page.renderPage();
  assert.ok(isValidElement<{ children: ReactNode }>(root));
  const [main] = Children.toArray(root.props.children);
  assert.ok(isValidElement<{ children: ReactNode }>(main));
  const [toolbar] = Children.toArray(main.props.children);
  assert.ok(isValidElement<{ children: ReactNode }>(toolbar));
  const [, archived] = Children.toArray(toolbar.props.children);
  assert.ok(isValidElement<{ onUnarchived: () => void }>(archived));
  archived.props.onUnarchived();
  assert.equal(page.render().type, page.Spinner);
  await Promise.resolve();
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: page.render(),
  }));
  assert.ok(html.includes("Clean kitchen"));
});

test("deleting a one-off chore from its card refreshes the boxes and removes the deleted definition", async () => {
  const page = mount([Promise.resolve([chore("plant", "Water plant")]), Promise.resolve([])]);
  page.render();
  await Promise.resolve();
  const boxes = page.render();
  assert.ok(isValidElement<{ children: ReactNode }>(boxes));
  const box = Children.toArray(boxes.props.children)[0];
  assert.ok(isValidElement<{ children: ReactNode }>(box));
  const stack = box.props.children;
  assert.ok(isValidElement<{ children: ReactNode }>(stack));
  const header = Children.toArray(stack.props.children)[0];
  assert.ok(isValidElement<{ children: ReactNode }>(header));
  const actions = Children.toArray(header.props.children)[1];
  assert.ok(isValidElement<{ children: ReactNode }>(actions));
  const remove = Children.toArray(actions.props.children).at(-1);
  assert.ok(isValidElement<{ onDeleted: () => void }>(remove));
  remove.props.onDeleted();
  assert.equal(page.render().type, page.Spinner);
  await Promise.resolve();
  const empty = page.render();
  assert.ok(isValidElement<{ children: string }>(empty));
  assert.equal(empty.props.children, "No chores yet.");
  assert.equal(page.calls(), 2);
});
