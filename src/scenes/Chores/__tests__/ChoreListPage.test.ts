/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as jsxRuntime from "react/jsx-runtime";
import * as chakra from "@chakra-ui/react";
import { LuSearch, LuTags } from "react-icons/lu";
import ts from "typescript";
import type { ChoreListPage } from "../ChoreListPage.tsx";
import type { ChoreCategoriesDialog } from "../ChoreCategoriesDialog.tsx";
import { getCategoryColors } from "../categoryColor.ts";
import { recurrenceIcons, recurrencePalettes } from "../recurrenceIcons.ts";
import { recurrenceLabels, type ChoreCategory, type ChoreWithDetails } from "../types.ts";

const AddCategoryDialog = () => null;

const code = ts.transpileModule(
  readFileSync(new URL("../ChoreListPage.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;
const categoryCode = ts.transpileModule(
  readFileSync(new URL("../ChoreCategoriesDialog.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

function mount(
  responses: Array<Promise<ChoreWithDetails[] | ChoreCategory[] | "ERROR">>,
  name: "ChoreListPage" | "ChoreCategoriesDialog" = "ChoreListPage",
) {
  const states: unknown[] = [];
  let index = 0;
  let attempt: unknown;
  let cleanup: (() => void) | undefined;
  let calls = 0;
  let categoryChanges = 0;
  const Spinner = () => null;
  const Message = () => null;
  const CategoriesDialog = () => jsxRuntime.jsx("button", { "aria-label": "Manage chore categories" });
  const ArchivedDialog = () => jsxRuntime.jsx("button", { "aria-label": "Archived chores" });
  const getResponse = () => {
    const response = responses[calls++];
    assert.ok(response, "Unexpected request");
    return response;
  };
  const modules: Record<string, unknown> = {
    react: {
      useRef: (initial: unknown) => ({ current: initial }),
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
    "react-icons/lu": { LuSearch, LuTags },
    "@/components/FullPageSpinner": { FullPageSpinner: Spinner },
    "@/components/Message": { Message },
    "./ChoreCategoriesDialog": {
      ChoreCategoriesDialog: CategoriesDialog,
    },
    "./AddChoreCategoryDialog": { AddChoreCategoryDialog: AddCategoryDialog },
    "./ArchivedChoresDialog": { ArchivedChoresDialog: ArchivedDialog },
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
    "./categoryColor": { getCategoryColors },
    "./recurrenceIcons": { recurrenceIcons, recurrencePalettes },
    "./server": {
      getChores: getResponse,
      getChoreCategories: getResponse,
    },
  };
  const exports: {
    ChoreListPage?: typeof ChoreListPage;
    ChoreCategoriesDialog?: typeof ChoreCategoriesDialog;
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
    return Component({ onCategoriesChanged: () => { categoryChanges++; }, onCategoriesLoaded: () => {} });
  };
  return {
    Spinner, Message,
    calls: () => calls,
    categoryChanges: () => categoryChanges,
    unmount: () => cleanup?.(),
    renderPage,
    loadCategories(categories: ChoreCategory[]) {
      const dialog = listToolbar(renderPage()).find((child) =>
        isValidElement(child) && child.type === CategoriesDialog);
      assert.ok(isValidElement<{ onCategoriesLoaded: (categories: ChoreCategory[]) => void }>(dialog));
      dialog.props.onCategoriesLoaded(categories);
    },
    render() {
      const page = renderPage();
      assert.ok(isValidElement<{ children: ReactNode }>(page));
      const children = name === "ChoreListPage"
        ? page.props.children
        : descendants(page).find((element) => element.type === chakra.Dialog.Body)?.props.children;
      const content = Children.toArray(children).at(-1);
      assert.ok(isValidElement<{ children: ReactNode }>(content));
      if (name === "ChoreListPage") return content;
      const categories = Children.toArray(content.props.children).at(-1);
      assert.ok(isValidElement(categories));
      return categories;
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

function descendants(node: ReactNode): ReactElement<{ children: ReactNode }>[] {
  if (!isValidElement<{ children: ReactNode }>(node)) return [];
  return [node, ...Children.toArray(node.props.children).flatMap(descendants)];
}

function listToolbar(root: ReactNode) {
  assert.ok(isValidElement<{ children: ReactNode }>(root));
  const [toolbar] = Children.toArray(root.props.children);
  assert.ok(isValidElement<{ children: ReactNode }>(toolbar));
  return Children.toArray(toolbar.props.children);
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
  const categories = [kitchen.chore_categories, { ...kitchen.chore_categories, id: "another-category" }];
  page.loadCategories(categories);
  const grid = page.render();
  assert.ok(isValidElement<{ children: ReactNode }>(grid));
  const [categorized, uncategorized] = Children.toArray(grid.props.children);
  assert.ok(isValidElement<{ borderLeftColor: string; borderLeftWidth: string; css: Record<string, string> }>(categorized));
  assert.ok(isValidElement<{ borderLeftColor: string }>(uncategorized));
  assert.equal(categorized.props.borderLeftWidth, "4px");
  assert.equal(categorized.props.borderLeftColor, "var(--chore-category-color)");
  assert.equal(categorized.props.css["--chore-category-color"], getCategoryColors(categories).get(kitchen.chore_categories.id));
  assert.equal(uncategorized.props.borderLeftColor, "border");
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: grid,
  }));
  assert.equal((html.match(/role="listitem"/g) ?? []).length, 2);
  assert.match(html, /background-color:var\(--chore-category-color\)/);
  const headings = html.match(/<h2\b[\s\S]*?<\/h2>/g) ?? [];
  assert.equal(headings.length, 2);
  for (const heading of headings) {
    assert.match(heading, /<svg [^>]*aria-hidden="true"[^>]*>[\s\S]*<\/svg><span>/);
  }
  for (const text of ["Clean kitchen", "Water plant", "Kitchen", "15 min", "0 min", "Fixed schedule", "One-off", "Wipe the counters"]) {
    assert.ok(html.includes(text), `Missing chore detail: ${text}`);
  }
  assert.equal(page.calls(), 1);
  assert.ok(html.includes('aria-label="Edit Clean kitchen"'));
  assert.ok(!html.includes('aria-label="Edit Water plant"'));
  assert.ok(!html.includes('aria-label="Delete Clean kitchen"'));
  assert.ok(html.includes('aria-label="Delete Water plant"'));
});

test("six categories have distinct palette colors independent of API order or category names", () => {
  const categories = Array.from({ length: 6 }, (_, index) => ({ id: `category-${index}`, name: `Room ${index}` }));
  const colors = getCategoryColors(categories);
  assert.equal(new Set(colors.values()).size, categories.length);
  assert.deepEqual(getCategoryColors(categories.map((category) => ({ ...category, name: "Renamed" })).reverse()), colors);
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

test("recurrence icons match the three color-coded badges", async () => {
  const page = mount([Promise.resolve([
    { ...chore("fixed", "Clean stove"), recurrence_type: "FIXED" },
    { ...chore("recurring", "Water plants"), recurrence_type: "COMPLETION_BASED" },
    chore("one-off", "Clean oven"),
  ])]);
  page.render();
  await Promise.resolve();
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: page.render(),
  }));
  const badges = [...html.matchAll(/<span class="([^"]+)"[^>]*>(Fixed schedule|Completion-based|One-off)<\/span>/g)];
  assert.equal(badges.length, 3);
  assert.equal(new Set(badges.map(([, className]) => className)).size, 3);
  const palettes = descendants(page.render()).flatMap((node: ReactNode) => {
    if (!isValidElement<chakra.IconProps>(node) || node.type !== chakra.Icon ||
      !Object.values(recurrenceIcons).some((icon) => node.props.as === icon)) return [];
    assert.equal(node.props.color, "colorPalette.fg");
    return [node.props.colorPalette];
  });
  assert.deepEqual(palettes.sort(), ["blue", "purple", "teal"]);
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

test("search filters the loaded chores by name, description, or category without refetching", async () => {
  const kitchen = chore("kitchen", "Wash dishes");
  kitchen.description = "Rinse the plates";
  kitchen.chore_categories = { id: "room", name: "Kitchen", user_id: "owner", created_at: "", updated_at: "" };
  const page = mount([Promise.resolve([kitchen, chore("plant", "Water plant")])]);
  page.render();
  await Promise.resolve();

  const search = (value: string) => {
    const group = listToolbar(page.renderPage()).find(
      (child) => isValidElement(child) && child.type === chakra.InputGroup,
    );
    assert.ok(isValidElement<{ children: ReactNode }>(group));
    const input = group.props.children;
    assert.ok(isValidElement<{ onChange: (event: { currentTarget: { value: string } }) => void }>(input));
    input.props.onChange({ currentTarget: { value } });
    const content = page.render();
    assert.ok(isValidElement<{ children: ReactNode }>(content));
    return content.props.children;
  };
  for (const query of ["  DISH ", "plates", "KITCHEN"]) {
    assert.deepEqual(Children.toArray(search(query)).map((card) =>
      isValidElement(card) && card.key), [".$kitchen"]);
  }
  assert.equal(search("laundry"), "No chores match your search.");
  assert.equal(Children.count(search("")), 2);
  assert.equal(page.calls(), 1);
});

test("the sort dropdown orders chores by name, category, or duration without refetching", async () => {
  const garden = { id: "garden", name: "Garden", user_id: "owner", created_at: "", updated_at: "" };
  const page = mount([Promise.resolve([
    { ...chore("water", "Water plants"), chore_categories: garden, duration_minutes: 20 },
    chore("dust", "Dust shelf"),
    { ...chore("mow", "Mow lawn"), chore_categories: garden, duration_minutes: 20 },
    {
      ...chore("clean", "Clean tiles"),
      chore_categories: { ...garden, id: "bathroom", name: "Bathroom" },
      duration_minutes: 15,
    },
  ])]);
  page.render();
  await Promise.resolve();

  const order = () => {
    const list = page.render();
    assert.ok(isValidElement<{ children: ReactNode }>(list));
    return Children.toArray(list.props.children).map((card) => isValidElement(card) && card.key);
  };
  assert.deepEqual(order(), [".$clean", ".$dust", ".$mow", ".$water"]);
  const select = listToolbar(page.renderPage()).find(
    (child) => isValidElement(child) && child.type === chakra.NativeSelect.Root,
  );
  assert.ok(isValidElement<{ children: ReactNode }>(select));
  const [field] = Children.toArray(select.props.children);
  assert.ok(isValidElement<{ onChange: (event: { currentTarget: { value: string } }) => void }>(field));
  for (const [value, expected] of [
    ["name-desc", [".$water", ".$mow", ".$dust", ".$clean"]],
    ["category", [".$clean", ".$mow", ".$water", ".$dust"]],
    ["duration", [".$dust", ".$clean", ".$mow", ".$water"]],
    ["duration-desc", [".$mow", ".$water", ".$clean", ".$dust"]],
  ] as const) {
    field.props.onChange({ currentTarget: { value } });
    assert.deepEqual(order(), expected);
  }
  assert.equal(page.calls(), 1);
});

test("category and recurrence filters combine, support uncategorized chores, and can be reset", async () => {
  const garden = { id: "garden", name: "Garden", user_id: "owner", created_at: "", updated_at: "" };
  const page = mount([Promise.resolve([
    { ...chore("water", "Water plants"), chore_categories: garden, recurrence_type: "FIXED" },
    { ...chore("mow", "Mow lawn"), chore_categories: garden },
    chore("dust", "Dust shelf"),
  ])]);
  page.render();
  await Promise.resolve();

  const setFilter = (label: string, value: string) => {
    const field = listToolbar(page.renderPage())
      .flatMap((element) => isValidElement<{ children: ReactNode }>(element) ? Children.toArray(element.props.children) : [])
      .find((element) => isValidElement<{ "aria-label": string }>(element) && element.props["aria-label"] === label);
    assert.ok(isValidElement<{ onChange: (event: { currentTarget: { value: string } }) => void }>(field));
    field.props.onChange({ currentTarget: { value } });
  };
  const content = () => {
    const list = page.render();
    assert.ok(isValidElement<{ children: ReactNode }>(list));
    const children = list.props.children;
    return typeof children === "string" ? children : Children.toArray(children).map((card) =>
      isValidElement(card) && card.key);
  };
  setFilter("Filter chores by category", "garden");
  assert.deepEqual(content(), [".$mow", ".$water"]);
  setFilter("Filter chores by recurrence type", "FIXED");
  assert.deepEqual(content(), [".$water"]);
  setFilter("Filter chores by category", "uncategorized");
  assert.equal(content(), "No chores match your filters.");
  setFilter("Filter chores by recurrence type", "");
  assert.deepEqual(content(), [".$dust"]);
  setFilter("Filter chores by category", "");
  assert.deepEqual(content(), [".$dust", ".$mow", ".$water"]);
  assert.equal(page.calls(), 1);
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
  const page = mount([Promise.resolve(categories)], "ChoreCategoriesDialog");
  assert.equal(page.render().type, page.Spinner);
  await Promise.resolve();
  const dialog = page.renderPage();
  const closed = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: dialog,
  }));
  assert.match(closed, /<button[^>]*aria-label="Manage chore categories"/);
  assert.ok(!closed.includes("Kitchen"));
  const title = descendants(dialog).find((element) => element.type === chakra.Dialog.Title);
  assert.equal(title?.props.children, "Chore categories");
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: page.render(),
  }));
  assert.ok(html.includes("Kitchen"));
  assert.ok(html.includes("Garden"));
  assert.equal((html.match(/<li\b/g) ?? []).length, 2);
});

test("categories have an independent empty state and failed requests can be retried", async () => {
  const page = mount([Promise.resolve("ERROR"), Promise.resolve([])], "ChoreCategoriesDialog");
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

test("the category manager icon follows Archived chores even when the list is empty", async () => {
  const page = mount([Promise.resolve([])]);
  page.render();
  await Promise.resolve();
  const layout = page.renderPage();
  assert.ok(isValidElement<{ children: ReactNode }>(layout));
  const html = renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
    value: chakra.defaultSystem, children: layout,
  }));
  assert.ok(html.includes("No chores yet."));
  const archived = html.indexOf('aria-label="Archived chores"');
  const categories = html.indexOf('aria-label="Manage chore categories"');
  assert.ok(archived >= 0 && categories > archived);
  assert.ok(!html.includes('aria-orientation="vertical"'));
});

test("adding a category reloads the categories dialog", async () => {
  const page = mount([Promise.resolve([]), Promise.resolve([])], "ChoreCategoriesDialog");
  page.render();
  await Promise.resolve();
  const dialog = descendants(page.renderPage()).find((element) => element.type === AddCategoryDialog);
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
  const [, , categories] = listToolbar(page.renderPage());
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
  const [dialog] = listToolbar(page.renderPage());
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
  const [, archived] = listToolbar(page.renderPage());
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
