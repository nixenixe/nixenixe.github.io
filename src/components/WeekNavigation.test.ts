/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import * as chakra from "@chakra-ui/react";
import * as jsxRuntime from "react/jsx-runtime";
import * as icons from "react-icons/lu";
import moment, { type Moment } from "moment";
import ts from "typescript";
import type { WeekNavigation } from "./WeekNavigation.tsx";
import type { ChoreCalendarPage } from "../scenes/Chores/ChoreCalendarPage.tsx";
import { getCategoryColors } from "../scenes/Chores/categoryColor.ts";

const today = moment("2026-12-10T12:00:00");
const clock = () => today.clone();

function execute(file: string, exports: object, modules: Record<string, unknown>) {
  const code = ts.transpileModule(
    readFileSync(new URL(file, import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
  ).outputText;
  runInNewContext(code, {
    exports,
    require: (name: string) => {
      assert.ok(name in modules, `Unexpected import: ${name}`);
      return modules[name];
    },
  });
}

function calendar() {
  const navigation: { WeekNavigation?: typeof WeekNavigation } = {};
  execute("./WeekNavigation.tsx", navigation, {
    "react/jsx-runtime": jsxRuntime,
    "@chakra-ui/react": { Button: "button", HStack: "nav", IconButton: "button" },
    "react-icons/lu": icons,
    moment: clock,
    "./WeekPicker": { WeekPicker: "week-picker" },
  });
  assert.ok(navigation.WeekNavigation);
  const Navigation = navigation.WeekNavigation;
  let selectedWeek: Moment | undefined;
  let stateIndex = 0;
  const exports: { ChoreCalendarPage?: typeof ChoreCalendarPage } = {};
  execute("../scenes/Chores/ChoreCalendarPage.tsx", exports, {
    "react/jsx-runtime": jsxRuntime,
    moment: clock,
    "@/components/WeekNavigation": { WeekNavigation: Navigation },
    "@/components/Message": { Message: () => null },
    "@/components/ui/toaster-store": { toaster: { create: () => {} } },
    "@dnd-kit/react": { DragDropProvider: () => null },
    "@dnd-kit/react/sortable": { isSortable: () => false },
    "react-icons/lu": icons,
    "./ChoreCalendarCard": { ChoreCalendarCard: () => null },
    "./categoryColor": { getCategoryColors },
    "./ChoreVacationDialog": { ChoreVacationDialog: () => null },
    "./server": {
      getChoreCategories: () => Promise.resolve([]),
      getChoreWeek: () => Promise.resolve("ERROR"),
      getOverdueChores: () => Promise.resolve([]),
      getChoreVacationsForWeek: () => Promise.resolve([]),
    },
    "@chakra-ui/react": chakra,
    react: {
      useEffect: () => {},
      useState: (initialize: unknown) => {
        if (stateIndex++ !== 0) return [initialize, () => {}];
        assert.ok(typeof initialize === "function");
        selectedWeek ??= initialize();
        return [selectedWeek, (week: Moment) => { selectedWeek = week; }];
      },
    },
  });
  assert.ok(exports.ChoreCalendarPage);
  const Component = exports.ChoreCalendarPage;
  const Page = () => {
    stateIndex = 0;
    return Component();
  };

  function controls() {
    const page = Page();
    assert.ok(isValidElement<{ children: ReactNode }>(page));
    const navigation = elements(page).find((element) => element.type === Navigation);
    assert.ok(isValidElement<{
      weekStart: Moment;
      onWeekChange: (week: Moment) => void;
    }>(navigation));
    return Children.toArray(Navigation(navigation.props).props.children);
  }
  return {
    render: Page,
    picker() {
      const picker = controls().find((element) => isValidElement(element) && element.type === "week-picker");
      assert.ok(isValidElement<{ weekStart: Moment; onWeekChange: (week: Moment) => void }>(picker));
      return picker.props;
    },
    button(label: string) {
      const button = controls().find((element) =>
        isValidElement<{ "aria-label"?: string; children?: string }>(element) &&
        (element.props["aria-label"] === label || element.props.children === label),
      );
      assert.ok(isValidElement<{ disabled?: boolean; onClick: () => void }>(button));
      return button.props;
    },
  };
}

test("the chores calendar starts on Monday of this week and arrows navigate without mutating dates", () => {
  const page = calendar();
  const initial = page.picker().weekStart;
  assert.equal(initial.format("YYYY-MM-DD"), "2026-12-07");
  assert.equal(page.button("This week").disabled, true);
  page.button("Previous week").onClick();
  assert.equal(page.picker().weekStart.format("YYYY-MM-DD"), "2026-11-30");
  assert.equal(initial.format("YYYY-MM-DD"), "2026-12-07");
  assert.equal(page.button("This week").disabled, false);
  page.button("Next week").onClick();
  assert.equal(page.picker().weekStart.format("YYYY-MM-DD"), "2026-12-07");
});

test("the week picker and arrows work across ISO year boundaries", () => {
  const page = calendar();
  page.picker().onWeekChange(moment("2026-12-28"));
  assert.equal(page.picker().weekStart.isoWeek(), 53);
  page.button("Next week").onClick();
  assert.equal(page.picker().weekStart.format("YYYY-MM-DD"), "2027-01-04");
  assert.equal(page.picker().weekStart.isoWeek(), 1);
  page.button("Previous week").onClick();
  assert.equal(page.picker().weekStart.format("YYYY-MM-DD"), "2026-12-28");
});

test("This week returns from a selected past or future week", () => {
  const page = calendar();
  for (const date of ["2026-01-05", "2027-01-04"]) {
    page.picker().onWeekChange(moment(date));
    assert.equal(page.button("This week").disabled, false);
    page.button("This week").onClick();
    assert.equal(page.picker().weekStart.format("YYYY-MM-DD"), "2026-12-07");
    assert.equal(page.button("This week").disabled, true);
  }
});

type ElementProps = { children?: ReactNode; [key: string]: unknown };

function elements(node: ReactNode): ReactElement<ElementProps>[] {
  if (!isValidElement<ElementProps>(node)) return [];
  return [
    node,
    ...Children.toArray(node.props.children).flatMap(elements),
  ];
}

test("the empty calendar displays seven Monday to Sunday columns and marks today", () => {
  const page = calendar();
  const nodes = elements(page.render());
  const dates = nodes.filter((node) => node.type === "time");
  assert.deepEqual(dates.map((node) => node.props.dateTime), [
    "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10",
    "2026-12-11", "2026-12-12", "2026-12-13",
  ]);
  assert.equal(nodes.filter((node) => node.props.as === "li").length, 7);
  assert.deepEqual(
    dates.filter((node) => node.props["aria-current"] === "date").map((node) => node.props.dateTime),
    ["2026-12-10"],
  );
  const region = nodes.find((node) => node.props.role === "region");
  assert.ok(region);
  assert.equal(region.props.tabIndex, 0);
  assert.equal(region.props.overflowX, "auto");
});

test("calendar column dates follow navigation across months and years", () => {
  const page = calendar();
  page.picker().onWeekChange(moment("2026-12-28"));
  const dates = elements(page.render()).filter((node) => node.type === "time");
  assert.deepEqual(dates.map((node) => node.props.dateTime), [
    "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31",
    "2027-01-01", "2027-01-02", "2027-01-03",
  ]);
  assert.ok(dates.every((node) => node.props["aria-current"] === undefined));
  page.button("Next week").onClick();
  const nextDates = elements(page.render()).filter((node) => node.type === "time");
  assert.equal(nextDates[0].props.dateTime, "2027-01-04");
  assert.equal(nextDates[6].props.dateTime, "2027-01-10");
});
