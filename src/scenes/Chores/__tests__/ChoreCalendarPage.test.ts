/// <reference types="node" />

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { Children, isValidElement, useState, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as jsxRuntime from "react/jsx-runtime";
import * as chakra from "@chakra-ui/react";
import * as dnd from "@dnd-kit/react";
import * as sortable from "@dnd-kit/react/sortable";
import { Droppable } from "@dnd-kit/dom";
import { Sortable } from "@dnd-kit/dom/sortable";
import moment, { type MomentInput } from "moment";
import * as icons from "react-icons/lu";
import ts from "typescript";
import type { ChoreCalendarPage } from "../ChoreCalendarPage.tsx";
import type { ChoreCalendarCard } from "../ChoreCalendarCard.tsx";
import { getCategoryColors } from "../categoryColor.ts";
import { recurrenceIcons, recurrencePalettes } from "../recurrenceIcons.ts";
import type { FetchResult } from "../../../types.ts";
import { recurrenceLabels, type ChoreCalendarItem, type ChoreCategory, type ChoreExportResult, type ChoreVacation, type ChoreWeek } from "../types.ts";

type Props = { children?: ReactNode; [key: string]: unknown };
type Result = ChoreWeek | "ERROR";

const ChoreVacationDialog = () => null;
const AddNoteDialog = () => null;

function elements(node: ReactNode): ReactElement<Props>[] {
  if (!isValidElement<Props>(node)) return [];
  return [node, ...Children.toArray(node.props.children).flatMap(elements)];
}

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

const cardModules = {
  "react/jsx-runtime": jsxRuntime,
  "@chakra-ui/react": chakra,
  "@dnd-kit/react": dnd,
  "@dnd-kit/react/sortable": sortable,
  "./types": { recurrenceLabels },
  "./recurrenceIcons": { recurrenceIcons, recurrencePalettes },
  react: { useState },
  moment: (date?: MomentInput, format?: string, strict?: boolean) => date === undefined
    ? moment("2026-12-10T12:00:00") : moment(date, format, strict),
  "react-icons/lu": icons,
  "@/components/ui/toaster-store": { toaster: { create: () => {} } },
  "./server": {
    completeChore: () => assert.fail("Unexpected completion"),
    undoChoreCompletion: () => assert.fail("Unexpected undo"),
    updateChoreCompletionDate: () => assert.fail("Unexpected date update"),
    skipChore: () => assert.fail("Unexpected skip"),
    undoChoreSkip: () => assert.fail("Unexpected undo skip"),
    rescheduleChore: () => assert.fail("Unexpected rescheduling"),
  },
};

function mountCard(
  chore: ChoreCalendarItem,
  response: Promise<string> = Promise.resolve(chore.id),
  sortableIndex?: number,
  onMoveToToday?: () => void,
  onRefresh?: () => void,
  readOnly = false,
) {
  const states: unknown[] = [];
  let stateIndex = 0;
  let completed = 0;
  const calls: unknown[][] = [];
  const undoCalls: unknown[][] = [];
  const dateUpdates: unknown[][] = [];
  const skipCalls: unknown[][] = [];
  const undoSkipCalls: unknown[][] = [];
  const reschedules: unknown[][] = [];
  const notifications: { type: string; title: string }[] = [];
  const moves: number[] = [];
  const dayMoves: number[] = [];
  const sortableInputs: Parameters<typeof sortable.useSortable>[0][] = [];
  let isDragSource = false;
  const exports: { ChoreCalendarCard?: typeof ChoreCalendarCard } = {};
  execute("../ChoreCalendarCard.tsx", exports, {
    ...cardModules,
    "@dnd-kit/react/sortable": {
      useSortable: (input: typeof sortableInputs[number]) => {
        sortableInputs.push(input);
        return { ref: () => {}, handleRef: () => {}, isDragSource };
      },
    },
    react: {
      useState: (initial: unknown) => {
        const index = stateIndex++;
        if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
        return [states[index], (value: unknown) => { states[index] = value; }];
      },
    },
    "@/components/ui/toaster-store": {
      toaster: { create: (notification: typeof notifications[number]) => notifications.push(notification) },
    },
    "./server": {
      completeChore: (...args: unknown[]) => { calls.push(args); return response; },
      undoChoreCompletion: (...args: unknown[]) => { undoCalls.push(args); return response; },
      updateChoreCompletionDate: (...args: unknown[]) => { dateUpdates.push(args); return response; },
      skipChore: (...args: unknown[]) => { skipCalls.push(args); return response; },
      undoChoreSkip: (...args: unknown[]) => { undoSkipCalls.push(args); return response; },
      rescheduleChore: (...args: unknown[]) => { reschedules.push(args); return response; },
    },
  });
  const Card = exports.ChoreCalendarCard;
  assert.ok(Card);
  const render = () => {
    stateIndex = 0;
    const node = Card({
      item: chore,
      ...(readOnly ? { readOnly: true } : { onCompleted: () => { completed++; onRefresh?.(); } }),
      sortableIndex,
      onReorder: (direction) => moves.push(direction),
      onMoveDay: (direction) => dayMoves.push(direction),
      onMoveToToday,
    });
    if (!readOnly && sortableIndex !== undefined && chore.status === "PENDING") {
      assert.ok(typeof node.type === "function");
      return Reflect.apply(node.type, undefined, [node.props]) as ReactNode;
    }
    return node;
  };
  const button = () => elements(render()).find((element) => element.type === chakra.IconButton
    && (element.props["aria-label"] === `Mark ${chore.chore.name} as done`
      || element.props["aria-label"] === `Completion actions for ${chore.chore.name}`));
  const skipButton = () => elements(render()).find(
    (element) => element.type === chakra.IconButton && element.props["aria-label"] === `Skip ${chore.chore.name}`,
  );
  const undoSkipButton = () => elements(render()).find(
    (element) => element.type === chakra.IconButton && element.props["aria-label"] === `Undo skip for ${chore.chore.name}`,
  );
  const skipPopover = () => elements(render()).find((element) => element.type === chakra.Popover.Root);
  const datePicker = (label: string) => elements(render()).find((element) => element.type === chakra.DatePicker.Root
    && elements(element).some((child) => child.props["aria-label"] === label));
  const picker = () => datePicker(`Completion date for ${chore.chore.name}`);
  const reschedulePicker = () => datePicker(`Reschedule date for ${chore.chore.name}`);
  const rescheduleButton = () => elements(render()).find((element) => element.type === chakra.IconButton
    && element.props["aria-label"] === `Reschedule ${chore.chore.name}`);
  const rescheduleAction = (label: string) => elements(reschedulePicker()).find(
    (element) => element.type === chakra.Button && element.props.children === label,
  );
  const action = (label: string) => elements(picker() ?? render()).find(
    (element) => element.type === chakra.Button && element.props.children === label,
  );
  const skipAction = (label: string) => elements(skipPopover()).find(
    (element) => element.type === chakra.Button && element.props.children === label,
  );
  const setSkipOpen = (open: boolean) => {
    const onOpenChange = skipPopover()?.props.onOpenChange;
    assert.ok(typeof onOpenChange === "function");
    onOpenChange({ open });
  };
  const setOpen = (open: boolean) => {
    const onOpenChange = picker()?.props.onOpenChange;
    assert.ok(typeof onOpenChange === "function");
    onOpenChange({ open });
  };
  const setRescheduleOpen = (open: boolean) => {
    const onOpenChange = reschedulePicker()?.props.onOpenChange;
    assert.ok(typeof onOpenChange === "function");
    onOpenChange({ open });
  };
  return {
    calls, undoCalls, dateUpdates, skipCalls, undoSkipCalls, notifications, button, skipButton,
    moves, dayMoves, sortableInputs,
    setDragSource: (active: boolean) => { isDragSource = active; },
    undoSkipButton, skipPopover, skipAction, render, picker, action,
    reschedules, reschedulePicker, rescheduleButton, rescheduleAction,
    openReschedule: () => setRescheduleOpen(true),
    dismissReschedule: () => setRescheduleOpen(false),
    selectPlannedDate(date: string) {
      const onValueChange = reschedulePicker()?.props.onValueChange;
      assert.ok(typeof onValueChange === "function");
      onValueChange({ value: date ? [chakra.parseDate(date)] : [] });
    },
    async confirmReschedule() {
      const onClick = rescheduleAction("Confirm")?.props.onClick;
      assert.ok(typeof onClick === "function");
      await onClick();
    },
    cancelReschedule() {
      const onClick = rescheduleAction("Cancel")?.props.onClick;
      assert.ok(typeof onClick === "function");
      onClick();
    },
    completed: () => completed,
    open: () => setOpen(true),
    dismiss: () => setOpen(false),
    openSkip: () => setSkipOpen(true),
    dismissSkip: () => setSkipOpen(false),
    cancelSkip() {
      const onClick = skipAction("Cancel")?.props.onClick;
      assert.ok(typeof onClick === "function");
      onClick();
    },
    select(date: string) {
      const onValueChange = picker()?.props.onValueChange;
      assert.ok(typeof onValueChange === "function");
      onValueChange({ value: date ? [chakra.parseDate(date)] : [] });
    },
    async confirm() {
      const onClick = action(chore.status === "COMPLETED" ? "Save date" : "Confirm")?.props.onClick;
      assert.ok(typeof onClick === "function");
      await onClick();
    },
    async undo() {
      const onClick = action("Undo completion")?.props.onClick;
      assert.ok(typeof onClick === "function");
      await onClick();
    },
    async skip() {
      const onClick = skipAction("Skip chore")?.props.onClick;
      assert.ok(typeof onClick === "function");
      await onClick();
    },
    async undoSkip() {
      const onClick = skipAction("Undo skip")?.props.onClick;
      assert.ok(typeof onClick === "function");
      await onClick();
    },
    cancel() {
      const onClick = action("Cancel")?.props.onClick;
      assert.ok(typeof onClick === "function");
      onClick();
    },
    async complete() {
      const onClick = button()?.props.onClick;
      assert.ok(typeof onClick === "function");
      await onClick();
    },
  };
}

function mount(
  responses: Promise<Result>[],
  overdueResponses?: Promise<ChoreCalendarItem[] | "ERROR">[],
  reorderResponse: Promise<FetchResult> = Promise.resolve("SUCCESS"),
  moveResponse: Promise<string> = Promise.resolve("rescheduled"),
  vacationResponses?: Promise<ChoreVacation[] | "ERROR">[],
  exportResponse: () => Promise<ChoreExportResult | "ERROR"> = () => assert.fail("Unexpected export"),
  categories: ChoreCategory[] = [],
) {
  const states: unknown[] = [];
  let index = 0;
  const effects: { dependencies: unknown[]; cleanup: () => void }[] = [];
  let writes = 0;
  const requests: string[] = [];
  const vacationRequests: string[][] = [];
  let overdueCalls = 0;
  const reorders: string[][] = [];
  const reschedules: string[][] = [];
  const exportsToTodo: string[][] = [];
  const dayExportsToTodo: string[] = [];
  const dayTargets: Parameters<typeof dnd.useDroppable>[0][] = [];
  const notifications: { type: string; title: string; description?: string }[] = [];
  const Spinner = chakra.Spinner;
  const Message = () => null;
  const Navigation = () => null;
  const card: { ChoreCalendarCard?: typeof ChoreCalendarCard } = {};
  const shared = { "react/jsx-runtime": jsxRuntime, "@chakra-ui/react": chakra };
  execute("../ChoreCalendarCard.tsx", card, cardModules);
  const exports: { ChoreCalendarPage?: typeof ChoreCalendarPage } = {};
  execute("../ChoreCalendarPage.tsx", exports, {
    ...shared,
    "@dnd-kit/react": {
      ...dnd,
      useDroppable: (input: typeof dayTargets[number]) => {
        dayTargets.push(input);
        return dnd.useDroppable(input);
      },
    },
    "@dnd-kit/react/sortable": sortable,
    "@/components/ui/toaster-store": {
      toaster: { create: (notification: typeof notifications[number]) => notifications.push(notification) },
    },
    "react-icons/lu": icons,
    moment: cardModules.moment,
    "@/components/WeekNavigation": { WeekNavigation: Navigation },
    "@/components/Message": { Message },
    "./ChoreCalendarCard": card,
    "./categoryColor": { getCategoryColors },
    "./ChoreVacationDialog": { ChoreVacationDialog },
    "./AddChoreDialog": { AddChoreDialog: () => null },
    "./AddNoteDialog": { AddNoteDialog },
    "./server": {
      getChoreCategories: () => Promise.resolve(categories),
      exportChoreDayToTodos: (date: string) => {
        dayExportsToTodo.push(date);
        return exportResponse();
      },
      exportChoreWeekToTodos: (start: string, end: string) => {
        exportsToTodo.push([start, end]);
        return exportResponse();
      },
      reorderChores: (ids: string[]) => { reorders.push(Array.from(ids)); return reorderResponse; },
      rescheduleChore: (id: string, date: string) => { reschedules.push([id, date]); return moveResponse; },
      getChoreWeek: (date: string) => {
        const response = responses[requests.length];
        assert.ok(response, "Unexpected calendar request");
        requests.push(date);
        return response;
      },
      getOverdueChores: () => {
        const index = overdueCalls++;
        const response = overdueResponses ? overdueResponses[index] : Promise.resolve([]);
        assert.ok(response, "Unexpected outstanding chores request");
        return response;
      },
      getChoreVacationsForWeek: (start: string, end: string) => {
        const response = vacationResponses ? vacationResponses[vacationRequests.length] : Promise.resolve([]);
        assert.ok(response, "Unexpected vacation request");
        vacationRequests.push([start, end]);
        return response;
      },
    },
    react: {
      useState: (initial: unknown) => {
        const position = index++;
        if (!(position in states)) states[position] = typeof initial === "function" ? initial() : initial;
        return [states[position], (value: unknown) => {
          writes++;
          states[position] = typeof value === "function" ? value(states[position]) : value;
        }];
      },
      useEffect: (effect: () => () => void, next: unknown[]) => {
        const key = index++;
        const previous = effects[key];
        if (previous && next.length === previous.dependencies.length
          && next.every((value, i) => value === previous.dependencies[i])) return;
        previous?.cleanup();
        effects[key] = { dependencies: next, cleanup: effect() };
      },
    },
  });
  const Component = exports.ChoreCalendarPage;
  assert.ok(Component);
  const render = (tabs?: ReactNode) => { index = 0; return Component({ tabs }); };
  const drag = (sourceId: string, targetId: string | null, canceled = false, targetDate?: string, height?: number) => {
    const nodes = elements(render());
    const provider = nodes.find((element) => element.type === dnd.DragDropProvider);
    assert.ok(provider);
    const handler = height === undefined ? provider.props.onDragEnd : provider.props.onDragOver;
    assert.ok(typeof handler === "function");
    const occurrence = (id: string) => {
      const card = nodes.find((element) => element.props.item
        && (element.props.item as ChoreCalendarItem).id === id);
      assert.ok(card);
      const item = card.props.item as ChoreCalendarItem;
      return new Sortable({
        id,
        index: Number(card.props.sortableIndex ?? 0),
        group: item.display_date,
        data: { date: item.display_date },
        type: "chore-occurrence",
        accept: "chore-occurrence",
        plugins: [],
      }, undefined);
    };
    const source = occurrence(sourceId);
    if (height !== undefined) {
      Object.defineProperty(source.draggable, "element", {
        value: { getBoundingClientRect: () => ({ height }) },
      });
    }
    const target = targetDate !== undefined
      ? new Droppable({ id: `chore-day-${targetDate}`, data: { date: targetDate }, accept: "chore-occurrence" }, undefined)
      : targetId === null ? null : occurrence(targetId).droppable;
    return handler({ canceled, operation: { source: source.draggable, target } });
  };
  return {
    render, requests, vacationRequests, Spinner, Message, reorders, reschedules, dayTargets, notifications, drop: drag, exportsToTodo, dayExportsToTodo,
    hover: (source: string, target: string | null, height: number, date?: string) => drag(source, target, false, date, height),
    overdueCalls: () => overdueCalls,
    writes: () => writes,
    unmount: () => effects.forEach(({ cleanup }) => cleanup()),
    toggleOutstanding() {
      const toggle = elements(render()).find((node) => node.props["aria-controls"] === "outstanding-chores-panel");
      assert.ok(toggle);
      assert.ok(typeof toggle.props.onClick === "function");
      toggle.props.onClick();
    },
    dropOnDay: (sourceId: string, date: string, canceled = false) => drag(sourceId, null, canceled, date),
    navigate(date: string) {
      const navigation = elements(render()).find((element) => element.type === Navigation);
      assert.ok(navigation);
      const change = navigation.props.onWeekChange;
      assert.ok(typeof change === "function");
      change(moment(date));
    },
    retry() {
      const message = elements(render()).find((element) => element.type === Message);
      assert.ok(message);
      assert.ok(typeof message.props.onRetry === "function");
      message.props.onRetry();
    },
    refresh() {
      const card = elements(render()).find((element) => "onCompleted" in element.props);
      assert.ok(card);
      assert.ok(typeof card.props.onCompleted === "function");
      card.props.onCompleted();
    },
    html(node: ReactNode = render()) {
      return renderToStaticMarkup(jsxRuntime.jsx(chakra.ChakraProvider, {
        value: chakra.defaultSystem, children: node,
      }));
    },
  };
}

function vacation(start_date: string, end_date: string): ChoreVacation {
  return { id: start_date, user_id: "owner", start_date, end_date, created_at: "", updated_at: "" };
}

function vacationDays(node: ReactNode) {
  return elements(node).filter((day) => typeof day.props["data-date"] === "string"
    && elements(day).some((child) => child.type === icons.LuTreePalm))
    .map((day) => day.props["data-date"]);
}

test("changing a vacation from the toolbar refreshes vacation indicators, weekly chores, and outstanding chores", async () => {
  const page = mount(
    [Promise.resolve(week([])), Promise.resolve(week([]))], undefined, undefined, undefined,
    [Promise.resolve([vacation("2026-12-09", "2026-12-11")]), Promise.resolve([])],
  );
  page.render();
  await Promise.resolve();
  const initial = page.render();
  assert.deepEqual(vacationDays(initial), ["2026-12-09", "2026-12-10", "2026-12-11"]);
  const controls = elements(initial).find((node) => node.type === chakra.HStack
    && Children.toArray(node.props.children).some((child) =>
      isValidElement<Props>(child) && child.props["aria-label"] === "Collapse outstanding chores"));
  assert.ok(controls);
  const [exportButton, dialog, toggle] = Children.toArray(controls.props.children);
  assert.ok(isValidElement<Props>(exportButton) && exportButton.props["aria-label"] === "Export week to Todo");
  assert.ok(isValidElement<Props>(dialog) && dialog.type === ChoreVacationDialog);
  assert.ok(isValidElement<Props>(toggle) && toggle.props["aria-label"] === "Collapse outstanding chores");
  assert.equal(typeof dialog.props.onSaved, "function");
  if (typeof dialog.props.onSaved === "function") dialog.props.onSaved();
  page.render();
  assert.equal(page.requests.length, 2);
  assert.equal(page.overdueCalls(), 2);
  assert.deepEqual(page.vacationRequests, [["2026-12-07", "2026-12-13"], ["2026-12-07", "2026-12-13"]]);
  await Promise.resolve();
  assert.deepEqual(vacationDays(page.render()), []);
});

function exportButton(page: ReturnType<typeof mount>) {
  const button = elements(page.render()).find((node) => node.props["aria-label"] === "Export week to Todo");
  assert.ok(typeof button?.props.onClick === "function");
  return button.props;
}

test("the selected week exports its full date range once and reports created and already-linked todos", async () => {
  let finish!: (result: ChoreExportResult) => void;
  const page = mount(
    [Promise.resolve(week([]))], undefined, undefined, undefined, undefined,
    () => new Promise((resolve) => { finish = resolve; }),
  );
  assert.equal(exportButton(page).disabled, true);
  await Promise.resolve();
  const ready = exportButton(page);
  assert.ok(typeof ready.onClick === "function");
  const exporting = ready.onClick();
  const busy = exportButton(page);
  assert.equal(busy.loading, true);
  assert.equal(busy.disabled, true);
  assert.ok(typeof busy.onClick === "function");
  await busy.onClick();
  assert.deepEqual(page.exportsToTodo, [["2026-12-07", "2026-12-13"]]);
  finish({ eligible: 3, created: 2, skipped: 1 });
  await exporting;
  assert.equal(exportButton(page).disabled, false);
  assert.equal(page.notifications[0]?.type, "success");
  assert.equal(page.notifications[0]?.description, "2 added, 1 already linked.");
});

test("past weeks cannot be exported; future weeks can retry after export failure", async () => {
  let attempts = 0;
  const page = mount([
    Promise.resolve(week([])),
    Promise.resolve({ ...week([]), week_start: "2026-11-30", week_end: "2026-12-06" }),
    Promise.resolve({ ...week([]), week_start: "2026-12-14", week_end: "2026-12-20" }),
  ], undefined, undefined, undefined, undefined, async () =>
    ++attempts === 1 ? "ERROR" : { eligible: 0, created: 0, skipped: 0 });
  page.render();
  await Promise.resolve();
  page.navigate("2026-11-30");
  page.render();
  await Promise.resolve();
  const past = exportButton(page);
  assert.equal(past.disabled, true);
  assert.equal(dayExportButton(page, "2026-11-30").disabled, true);
  assert.ok(typeof past.onClick === "function");
  await past.onClick();
  assert.deepEqual(page.exportsToTodo, []);

  page.navigate("2026-12-14");
  page.render();
  await Promise.resolve();
  const future = exportButton(page);
  assert.equal(future.disabled, false);
  assert.ok(typeof future.onClick === "function");
  await future.onClick();
  assert.equal(page.notifications[0]?.type, "error");
  const retry = exportButton(page);
  assert.equal(retry.disabled, false);
  assert.ok(typeof retry.onClick === "function");
  await retry.onClick();
  assert.deepEqual(page.exportsToTodo, [["2026-12-14", "2026-12-20"], ["2026-12-14", "2026-12-20"]]);
  assert.equal(page.notifications[1]?.title, "No eligible chores to export.");
});

function dayExportButton(page: ReturnType<typeof mount>, date: string) {
  const day = elements(page.render()).find((node) => node.props["data-date"] === date);
  assert.ok(day);
  assert.equal(day.props.className, "group");
  const button = elements(day).find((node) => node.props.title === "Export day to Todo"
    || node.props.title === "Past weeks can't be exported to Todo");
  assert.ok(button);
  return button.props;
}

test("day export is revealed on column hover or keyboard focus and sends only the selected date", async () => {
  let finish!: (result: ChoreExportResult) => void;
  const page = mount(
    [Promise.resolve(week([]))], undefined, undefined, undefined, undefined,
    () => new Promise((resolve) => { finish = resolve; }),
  );
  page.render();
  await Promise.resolve();
  const day = dayExportButton(page, "2026-12-10");
  assert.equal(day.opacity, "0");
  assert.deepEqual({ ...day._groupHover as object }, { opacity: 1 });
  assert.deepEqual({ ...day._focusVisible as object }, { opacity: 1 });
  assert.equal(day["aria-label"], "Export Thursday, 10 Dec 2026 to Todo");
  assert.ok(typeof day.onClick === "function");
  const exporting = day.onClick();
  assert.deepEqual(page.dayExportsToTodo, ["2026-12-10"]);
  assert.deepEqual(page.exportsToTodo, []);
  assert.equal(dayExportButton(page, "2026-12-10").loading, true);
  assert.equal(dayExportButton(page, "2026-12-11").disabled, true);
  assert.equal(exportButton(page).disabled, true);
  finish({ eligible: 1, created: 1, skipped: 0 });
  await exporting;
  assert.equal(dayExportButton(page, "2026-12-10").disabled, false);
  assert.equal(page.notifications[0]?.description, "1 added, 0 already linked.");
});

test("covered days in an empty historical week use a tinted column and an italic heading with a palm icon", async () => {
  const historicalWeek = { ...week([]), week_start: "2026-11-30", week_end: "2026-12-06" };
  const page = mount(
    [Promise.resolve(week([])), Promise.resolve(historicalWeek)], undefined, undefined, undefined,
    [Promise.resolve([]), Promise.resolve([
      vacation("2026-11-28", "2026-12-01"),
      vacation("2026-12-06", "2026-12-06"),
    ])],
  );
  page.render();
  await Promise.resolve();
  page.navigate(historicalWeek.week_start);
  page.render();
  await Promise.resolve();
  const calendar = page.render();
  assert.deepEqual(vacationDays(calendar), ["2026-11-30", "2026-12-01", "2026-12-06"]);
  const days = elements(calendar).filter((node) => typeof node.props["data-date"] === "string");
  const monday = days.find((node) => node.props["data-date"] === "2026-11-30");
  const wednesday = days.find((node) => node.props["data-date"] === "2026-12-02");
  assert.ok(monday?.props.backgroundColor);
  assert.ok(wednesday);
  assert.equal(wednesday.props.backgroundColor, undefined);
  assert.equal(elements(wednesday).find((node) => node.type === chakra.Heading)?.props.fontStyle, undefined);

  const heading = elements(monday).find((node) => node.type === chakra.Heading);
  assert.equal(heading?.props.fontStyle, "italic");
  const [iconBox, label] = Children.toArray(heading?.props.children);
  assert.equal(label, "Monday");
  assert.ok(isValidElement<Props>(iconBox));
  assert.equal(iconBox.props.boxSize, "3");
  assert.ok(elements(iconBox).some((node) => node.type === icons.LuTreePalm && node.props["aria-hidden"] === "true"));
  assert.ok(elements(heading).some((node) => node.type === chakra.VisuallyHidden && node.props.children === ", vacation"));
  assert.ok(!elements(monday).some((node) => node.type === chakra.Badge));
  assert.deepEqual(page.vacationRequests[1], ["2026-11-30", "2026-12-06"]);
});

test("calendar tabs appear to the left of the week controls in the same toolbar", async () => {
  const page = mount([Promise.resolve(week([]))]);
  page.render();
  await Promise.resolve();
  const tabs = jsxRuntime.jsx("nav", { "aria-label": "Chore views", children: "Calendar / Chores" });
  const nodes = elements(page.render(tabs));
  const toolbar = nodes.find((node) => node.type === chakra.HStack
    && Children.toArray(node.props.children).some((child) =>
      isValidElement<Props>(child) && child.props["aria-label"] === "Chore views"));
  assert.ok(toolbar);
  const first = Children.toArray(toolbar.props.children)[0];
  assert.ok(isValidElement<Props>(first));
  assert.equal(first.props["aria-label"], "Chore views");
  assert.ok(elements(toolbar).some((node) => typeof node.props.onWeekChange === "function"));
  assert.equal(nodes.filter((node) => node.props["aria-label"] === "Chore views").length, 1);
});

function item(id: string, date: string): ChoreCalendarItem {
  return {
    id, user_id: "owner", chore_id: "shared-chore", schedule_rule_id: "rule",
    recurrence_type: "FIXED", sequence_number: 0,
    due_date: date, planned_date: date, completed_date: null, display_date: date,
    status: "PENDING", sort_order: 0, created_at: "", updated_at: "",
    is_overdue: false, is_expired: false, is_vacation: false,
    chore: {
      id: "shared-chore", user_id: "owner", name: `Chore ${id}`,
      category_id: null, description: null, duration_minutes: 15,
      recurrence_type: "FIXED", archived: false, created_at: "", updated_at: "",
    },
    category: null,
    schedule_rule: {
      id: "rule", user_id: "owner", chore_id: "shared-chore",
      recurrence_type: "FIXED", interval_value: 1, interval_unit: "DAYS",
      weekdays: [], start_date: "2026-12-01", effective_from: "2026-12-01",
      effective_until: null, created_at: "",
    },
  };
}

function week(items: ChoreCalendarItem[]): ChoreWeek {
  return { week_start: "2026-12-07", week_end: "2026-12-13", today: "2026-12-10", items, notes: [] };
}

test("the day note dialog can edit or confirm deletion for the selected date", async () => {
  const date = "2026-12-10";
  const savedNote = "First line\nSecond line";
  const editedNote = "Updated note";
  const states: boolean[] = [];
  let stateIndex = 0;
  const resets: string[] = [];
  const saves: [string, string][] = [];
  const deletes: string[] = [];
  let refreshes = 0;
  const exports: { AddNoteDialog?: typeof import("../AddNoteDialog.tsx").AddNoteDialog } = {};
  execute("../AddNoteDialog.tsx", exports, {
    ...cardModules,
    react: {
      useState: (initial: boolean) => {
        const index = stateIndex++;
        return [states[index] ?? initial, (value: boolean) => { states[index] = value; }];
      },
    },
    "react-hook-form": {
      useForm: () => ({
        register: () => ({}),
        handleSubmit: (submit: (values: { note: string }) => Promise<void>) => () => submit({ note: editedNote }),
        reset: ({ note }: { note: string }) => { resets.push(note); },
        formState: { errors: {}, isSubmitting: false },
      }),
    },
    "./server": {
      saveChoreDayNote: async (date: string, note: string) => {
        saves.push([date, note]);
        return { date, note };
      },
      deleteChoreDayNote: async (date: string) => {
        deletes.push(date);
        return deletes.length === 1 ? "ERROR" : "SUCCESS";
      },
    },
  });
  const Dialog = exports.AddNoteDialog;
  assert.ok(Dialog);
  const render = (savedNote?: string) => {
    stateIndex = 0;
    return Dialog({ date, savedNote, onSaved: () => { refreshes++; } });
  };
  const add = render();
  const rootChildren = Children.toArray(add.props.children).filter(isValidElement);
  assert.ok(rootChildren.some((node) => node.type === chakra.Dialog.Trigger));
  const overlay = elements(rootChildren.find((node) => node.type === chakra.Portal));
  assert.ok(overlay.some((node) => node.type === chakra.Dialog.Backdrop));
  assert.ok(overlay.some((node) => node.type === chakra.Dialog.Positioner));
  assert.ok(overlay.some((node) => node.type === chakra.Dialog.Title && node.props.children === "Add note"));
  const deleteIcon = (nodes: ReactElement<Props>[]) => nodes.find(
    (node) => node.type === chakra.IconButton && node.props["aria-label"] === "Delete note",
  );
  assert.equal(deleteIcon(elements(render())), undefined);

  const onOpenChange = elements(render(savedNote))[0].props.onOpenChange;
  assert.ok(typeof onOpenChange === "function");
  onOpenChange({ open: true });
  assert.deepEqual(resets, [savedNote]);

  const edit = elements(render(savedNote));
  assert.ok(edit.some((node) => node.type === chakra.IconButton && node.props["aria-label"] === "Edit note"));
  assert.ok(edit.some((node) => node.type === chakra.Dialog.Title && node.props.children === "Edit note"));
  assert.ok(edit.some((node) => node.type === chakra.Button && node.props.children === "Save changes"));
  const submit = edit.find((node) => node.type === "form")?.props.onSubmit;
  assert.ok(typeof submit === "function");
  await submit();
  assert.deepEqual(saves, [[date, editedNote]]);
  assert.equal(elements(render(savedNote))[0].props.open, false);
  assert.equal(refreshes, 1);

  onOpenChange({ open: true });
  assert.ok(deleteIcon(elements(render(editedNote))));
  const confirmation = () => elements(render(editedNote)).find((node) => node.type === chakra.Popover.Root);
  const openConfirmation = confirmation()?.props.onOpenChange;
  assert.ok(typeof openConfirmation === "function");
  openConfirmation({ open: true });
  assert.deepEqual(deletes, []);
  const confirm = elements(confirmation()).find((node) => node.type === chakra.Button && node.props.children === "Delete")?.props.onClick;
  assert.ok(typeof confirm === "function");
  await confirm();
  assert.equal(confirmation()?.props.open, true);
  assert.equal(refreshes, 1);
  await confirm();
  assert.deepEqual(deletes, [date, date]);
  assert.equal(confirmation()?.props.open, false);
  assert.equal(elements(render(editedNote))[0].props.open, false);
  assert.equal(refreshes, 2);
});

test("saved notes appear between the date and chore list, even on days without chores", async () => {
  const date = "2026-12-10";
  const emptyDate = "2026-12-11";
  const multilineNote = "Leave the keys out.\nCollect the parcel.";
  const emptyDayNote = "Away for the afternoon.";
  const page = mount([Promise.resolve({
    ...week([item("laundry", date)]),
    notes: [
      { id: "note1", user_id: "owner", date, note: multilineNote, created_at: "", updated_at: "" },
      { id: "note2", user_id: "owner", date: emptyDate, note: emptyDayNote, created_at: "", updated_at: "" },
    ],
  })]);
  page.render();
  await Promise.resolve();
  const days = elements(page.render());
  for (const [dayDate, note] of [[date, multilineNote], [emptyDate, emptyDayNote]]) {
    const day = elements(days.find((node) => node.props["data-date"] === dayDate));
    const dateIndex = day.findIndex((node) => node.type === "time" && node.props.dateTime === dayDate);
    const noteIndex = day.findIndex((node) => node.props.children === note);
    const listIndex = day.findIndex((node) => node.props.as === "ol");
    assert.ok(dateIndex >= 0 && dateIndex < noteIndex && noteIndex < listIndex);
    assert.equal(day[noteIndex]?.props.whiteSpace, "pre-wrap");
    assert.equal(day.find((node) => node.type === AddNoteDialog)?.props.savedNote, note);
  }
  const dayWithoutNote = elements(days.find((node) => node.props["data-date"] === "2026-12-12"));
  assert.ok(!dayWithoutNote.some((node) => node.props.as === "p"));
  assert.equal(dayWithoutNote.find((node) => node.type === AddNoteDialog)?.props.savedNote, undefined);
});

function completedItem(id: string, date = "2026-12-09"): ChoreCalendarItem {
  return { ...item(id, date), status: "COMPLETED", completed_date: date };
}

function cardIds(node: ReactNode) {
  return elements(node).filter((element) => "onCompleted" in element.props)
    .map((element) => (element.props.item as ChoreCalendarItem).id);
}

test("each day puts completed and skipped chores below pending chores, preserving both groups' order", async () => {
  const date = "2026-12-10";
  const skipped = { ...item("skipped", date), status: "SKIPPED" as const };
  const response = week([
    skipped, item("pending-b", date), completedItem("completed-a", date),
    completedItem("other-completed", "2026-12-11"), item("pending-a", date),
    completedItem("completed-b", date), item("other-pending", "2026-12-11"),
  ]);
  const originalIds = response.items.map((item) => item.id);
  Object.freeze(response.items);
  const page = mount([Promise.resolve(response)]);
  page.render();
  await Promise.resolve();
  const nodes = elements(page.render());
  const firstDay = nodes.find((node) => node.props["data-date"] === date);
  const secondDay = nodes.find((node) => node.props["data-date"] === "2026-12-11");
  assert.ok(firstDay);
  assert.ok(secondDay);
  assert.deepEqual(cardIds(firstDay), ["pending-b", "pending-a", "skipped", "completed-a", "completed-b"]);
  assert.deepEqual(cardIds(secondDay), ["other-pending", "other-completed"]);
  assert.deepEqual(response.items.map((item) => item.id), originalIds);
  assert.deepEqual(page.reorders, []);
});

test("completing or skipping moves a chore below pending chores and undo restores its pending order", async () => {
  for (const status of ["COMPLETED", "SKIPPED"] as const) {
    const date = "2026-12-10";
    const target = item("target", date);
    const other = item("other", date);
    const resolved = completedItem("resolved", date);
    const initial = week([target, other, resolved]);
    const updated = week([
      { ...target, status, completed_date: status === "COMPLETED" ? date : null }, other, resolved,
    ]);
    const page = mount([Promise.resolve(initial), Promise.resolve(updated), Promise.resolve(initial)]);
    page.render();
    await Promise.resolve();
    assert.deepEqual(cardIds(page.render()), ["target", "other", "resolved"]);
    page.refresh();
    page.render();
    await Promise.resolve();
    assert.deepEqual(cardIds(page.render()), ["other", "target", "resolved"]);
    page.refresh();
    page.render();
    await Promise.resolve();
    assert.deepEqual(cardIds(page.render()), ["target", "other", "resolved"]);
    assert.deepEqual(page.reorders, []);
    assert.deepEqual(page.reschedules, []);
  }
});

test("dropping a pending card saves every pending occurrence ID for that day and refreshes both queries", async () => {
  const date = "2026-12-10";
  const a = item("a", date);
  const b = item("b", date);
  const c = item("c", date);
  const done = completedItem("done", date);
  const skipped = { ...item("skipped", date), status: "SKIPPED" as const };
  const otherDay = item("other-day", "2026-12-11");
  const outstanding = item("outstanding", "2026-11-30");
  const initial = week([a, done, b, skipped, c, otherDay]);
  const saved = week([c, done, a, skipped, b, otherDay]);
  let resolveSave!: (result: FetchResult) => void;
  let resolveRefresh!: (result: Result) => void;
  const page = mount(
    [Promise.resolve(initial), new Promise((resolve) => { resolveRefresh = resolve; })],
    [Promise.resolve([outstanding]), Promise.resolve([])],
    new Promise((resolve) => { resolveSave = resolve; }),
  );
  page.render();
  await Promise.resolve();
  const saving = page.drop("c", "a");
  assert.deepEqual(page.reorders, [["c", "a", "b"]]);
  const duringSave = page.render();
  assert.deepEqual(cardIds(duringSave), ["c", "a", "b", "done", "skipped", "other-day", "outstanding"]);
  const cards = elements(duringSave).filter((element) => "onCompleted" in element.props);
  assert.ok(cards.every((card) => card.props.disabled === true));
  assert.deepEqual(cards.slice(0, 5).map((card) => (card.props.item as ChoreCalendarItem).sort_order), [0, 1, 2, 0, 0]);
  assert.ok(elements(duringSave).some((element) => element.type === page.Spinner));
  assert.ok(page.html(duringSave).includes('data-occurrence-id="c"'));
  await page.drop("b", "c");
  assert.equal(page.reorders.length, 1);
  resolveSave("SUCCESS");
  await saving;
  const refreshing = page.render();
  assert.equal(page.requests.length, 2);
  assert.equal(page.overdueCalls(), 2);
  assert.ok(elements(refreshing).some((element) => element.type === page.Spinner));
  assert.ok(cardIds(refreshing).includes("c"));
  resolveRefresh(saved);
  await Promise.resolve();
  const refreshed = page.render();
  assert.deepEqual(cardIds(refreshed), ["c", "a", "b", "done", "skipped", "other-day"]);
  assert.ok(!elements(refreshed).some((element) => element.type === page.Spinner));
});

test("canceled, unchanged, out-of-week, missing-target and resolved-card drops do not mutate chores", async () => {
  const date = "2026-12-10";
  const initial = week([
    item("a", date), item("b", date), completedItem("done", date),
    { ...item("skipped", date), status: "SKIPPED" },
    item("other-day", "2026-12-11"),
  ]);
  const page = mount([Promise.resolve(initial)]);
  page.render();
  await Promise.resolve();
  await page.drop("a", "b", true);
  await page.drop("a", "a");
  await page.drop("a", "other-day", true);
  await page.dropOnDay("a", "2026-12-14");
  await page.dropOnDay("a", date);
  await page.drop("a", null);
  await page.drop("done", "a");
  await page.drop("a", "skipped");
  assert.deepEqual(page.reorders, []);
  assert.deepEqual(page.reschedules, []);
  assert.deepEqual(cardIds(page.render()), initial.items.map((item) => item.id));
});

test("dropping on another day's card reschedules to its bottom without reordering and refreshes both queries", async () => {
  const source = item("moving", "2026-12-07");
  const destination = item("destination", "2026-12-10");
  const done = completedItem("done", "2026-12-10");
  const moved = { ...source, planned_date: "2026-12-10", display_date: "2026-12-10", sort_order: 2 };
  let resolveSave!: (id: string) => void;
  let resolveRefresh!: (result: Result) => void;
  const page = mount(
    [Promise.resolve(week([source, destination, done])), new Promise((resolve) => { resolveRefresh = resolve; })],
    undefined, undefined,
    new Promise((resolve) => { resolveSave = resolve; }),
  );
  page.render();
  await Promise.resolve();
  const saving = page.drop("moving", "destination");
  assert.deepEqual(page.reschedules, [["moving", "2026-12-10"]]);
  assert.deepEqual(page.reorders, []);
  const duringSave = page.render();
  const cards = elements(duringSave).filter((node) => "onCompleted" in node.props);
  assert.ok(cards.every((card) => card.props.disabled === true));
  assert.equal((cards[0].props.item as ChoreCalendarItem).display_date, "2026-12-07");
  assert.ok(elements(duringSave).some((node) => node.type === page.Spinner));
  page.html(duringSave);
  assert.ok(page.dayTargets.slice(-7).every((target) => target.disabled === true));
  await page.dropOnDay("moving", "2026-12-09");
  assert.equal(page.reschedules.length, 1);
  resolveSave(source.id);
  await saving;
  const refreshing = page.render();
  assert.equal(page.requests.length, 2);
  assert.equal(page.overdueCalls(), 2);
  assert.ok(elements(refreshing).some((node) => node.type === page.Spinner));
  assert.ok(cardIds(refreshing).includes("moving"));
  resolveRefresh(week([destination, done, moved]));
  await Promise.resolve();
  const refreshed = page.render();
  const destinationDay = elements(refreshed).find((node) => node.props["data-date"] === "2026-12-10");
  assert.ok(destinationDay);
  assert.deepEqual(cardIds(destinationDay), ["destination", "moving", "done"]);
  const movedCard = elements(destinationDay).find((node) => "onCompleted" in node.props
    && (node.props.item as ChoreCalendarItem).id === "moving");
  assert.equal((movedCard?.props.item as ChoreCalendarItem).due_date, "2026-12-07");
  assert.equal((movedCard?.props.item as ChoreCalendarItem).planned_date, "2026-12-10");
  assert.ok(!elements(refreshed).some((node) => node.type === page.Spinner));
});

test("all pending recurrence types can drop onto empty days, whose real drop targets accept them", async () => {
  for (const recurrence_type of ["FIXED", "COMPLETION_BASED", "ONE_OFF"] as const) {
    const source = { ...item("moving", "2026-12-10"), recurrence_type };
    if (recurrence_type !== "FIXED") source.due_date = "2026-11-30";
    const moved = { ...source, planned_date: "2026-12-13", display_date: "2026-12-13" };
    const page = mount([Promise.resolve(week([source])), Promise.resolve(week([moved]))]);
    page.render();
    await Promise.resolve();
    page.html();
    assert.equal(page.dayTargets.length, 7);
    const sortableCard = mountCard(source, Promise.resolve(source.id), 0);
    sortableCard.render();
    const input = sortableCard.sortableInputs[0];
    assert.ok(input);
    const draggable = new Sortable({
      id: input.id, index: input.index, group: input.group,
      type: input.type, accept: input.accept, plugins: [],
    }, undefined).draggable;
    for (const target of page.dayTargets) {
      const droppable = new Droppable({
        id: target.id, data: target.data, accept: target.accept,
        disabled: target.disabled, collisionPriority: target.collisionPriority,
      }, undefined);
      assert.equal(droppable.accepts(draggable), true);
      assert.equal(droppable.data.date, String(target.id).replace("chore-day-", ""));
    }
    await page.dropOnDay(source.id, "2026-12-13");
    assert.deepEqual(page.reschedules, [[source.id, "2026-12-13"]]);
    assert.deepEqual(page.reorders, []);
    page.render();
    await Promise.resolve();
    const sunday = elements(page.render()).find((node) => node.props["data-date"] === "2026-12-13");
    assert.ok(sunday);
    assert.deepEqual(cardIds(sunday), [source.id]);
  }
});

test("failed moves leave the chore on its original day, report the error and allow retry", async () => {
  const source = item("moving", "2026-12-10");
  let reject!: (reason: Error) => void;
  const page = mount(
    [Promise.resolve(week([source]))], undefined, undefined,
    new Promise((_, fail) => { reject = fail; }),
  );
  page.render();
  await Promise.resolve();
  const saving = page.dropOnDay(source.id, "2026-12-11");
  reject(new Error("offline"));
  await saving;
  const restored = page.render();
  const card = elements(restored).find((node) => "onCompleted" in node.props);
  assert.ok(card);
  assert.equal(card.props.disabled, false);
  assert.equal((card.props.item as ChoreCalendarItem).planned_date, source.planned_date);
  assert.equal((card.props.item as ChoreCalendarItem).due_date, source.due_date);
  assert.equal(page.requests.length, 1);
  assert.equal(page.overdueCalls(), 1);
  assert.equal(page.notifications[0]?.type, "error");
  assert.match(page.notifications[0]?.title ?? "", /Couldn't move chore/);
  assert.ok(!elements(restored).some((node) => node.type === page.Spinner));
  await page.dropOnDay(source.id, "2026-12-11");
  assert.equal(page.reschedules.length, 2);
});

test("ERROR results roll back reordering and prevent failed moves from refreshing or reporting success", async () => {
  const initial = week([item("a", "2026-12-10"), item("b", "2026-12-10")]);
  const page = mount(
    [Promise.resolve(initial)], undefined, Promise.resolve("ERROR"), Promise.resolve("ERROR"),
  );
  page.render();
  await Promise.resolve();
  await page.drop("b", "a");
  assert.deepEqual(cardIds(page.render()), ["a", "b"]);
  assert.match(page.notifications[0]?.title ?? "", /Couldn't save chore order/);
  await page.dropOnDay("a", "2026-12-11");
  const restored = page.render();
  assert.deepEqual(cardIds(restored), ["a", "b"]);
  assert.match(page.notifications[1]?.title ?? "", /Couldn't move chore/);
  assert.ok(page.notifications.every((notification) => notification.type === "error"));
  assert.equal(page.requests.length, 1);
  assert.equal(page.overdueCalls(), 1);
  assert.ok(!elements(restored).some((node) => node.type === page.Spinner));
  assert.ok(elements(restored).filter((node) => "onCompleted" in node.props)
    .every((card) => card.props.disabled === false));
});

test("moves reject resolved occurrences and fixed chores outside their original due-date week", async () => {
  const fixed = { ...item("fixed", "2026-12-07"), due_date: "2026-12-06" };
  const done = completedItem("done");
  const skipped = { ...item("skipped", "2026-12-10"), status: "SKIPPED" as const };
  const page = mount([Promise.resolve(week([fixed, done, skipped]))]);
  page.render();
  await Promise.resolve();
  await page.dropOnDay("done", "2026-12-11");
  await page.dropOnDay("skipped", "2026-12-11");
  await page.dropOnDay("fixed", "2026-12-08");
  assert.deepEqual(page.reschedules, []);
  assert.deepEqual(page.reorders, []);
  assert.equal(page.notifications.length, 1);
  assert.match(page.notifications[0]?.title ?? "", /original week/);
});

test("left/right keyboard movement uses rescheduling and stays inside the displayed week", async () => {
  const source = item("moving", "2026-12-10");
  const monday = item("monday", "2026-12-07");
  const sunday = item("sunday", "2026-12-13");
  const moved = { ...source, planned_date: "2026-12-09", display_date: "2026-12-09" };
  const initial = week([monday, source, sunday]);
  const page = mount([
    Promise.resolve(initial), Promise.resolve(week([monday, moved, sunday])), Promise.resolve(initial),
  ]);
  page.render();
  await Promise.resolve();
  const move = (id: string, direction: -1 | 1) => {
    const card = elements(page.render()).find((node) => "onCompleted" in node.props
      && (node.props.item as ChoreCalendarItem).id === id);
    assert.ok(card);
    assert.ok(typeof card.props.onMoveDay === "function");
    card.props.onMoveDay(direction);
  };
  move("monday", -1);
  move("sunday", 1);
  assert.deepEqual(page.reschedules, []);
  move(source.id, -1);
  assert.deepEqual(page.reschedules, [[source.id, "2026-12-09"]]);
  await new Promise<void>((resolve) => setImmediate(resolve));
  page.render();
  await Promise.resolve();
  move(source.id, 1);
  assert.deepEqual(page.reschedules, [[source.id, "2026-12-09"], [source.id, "2026-12-10"]]);
  assert.deepEqual(page.reorders, []);
  await new Promise<void>((resolve) => setImmediate(resolve));
  page.render();
  await Promise.resolve();
});

test("failed reordering restores the previous order, reports the error and enables retry", async () => {
  const initial = week([item("a", "2026-12-10"), item("b", "2026-12-10")]);
  let reject!: (reason: Error) => void;
  const page = mount([Promise.resolve(initial)], undefined, new Promise((_, fail) => { reject = fail; }));
  page.render();
  await Promise.resolve();
  const saving = page.drop("b", "a");
  assert.deepEqual(cardIds(page.render()), ["b", "a"]);
  reject(new Error("offline"));
  await saving;
  const restored = page.render();
  assert.deepEqual(cardIds(restored), ["a", "b"]);
  assert.ok(!elements(restored).some((element) => element.type === page.Spinner));
  assert.ok(elements(restored).filter((element) => "onCompleted" in element.props)
    .every((card) => card.props.disabled === false));
  assert.equal(page.notifications[0]?.type, "error");
  assert.match(page.notifications[0]?.title ?? "", /Couldn't save chore order/);
  await page.drop("b", "a");
  assert.equal(page.reorders.length, 2);
});

test("a failed save after navigating cannot restore the old week over the new week", async () => {
  const first = week([item("a", "2026-12-10"), item("b", "2026-12-10")]);
  const next = { ...week([item("new", "2026-12-14")]), week_start: "2026-12-14", week_end: "2026-12-20" };
  let reject!: (reason: Error) => void;
  const page = mount(
    [Promise.resolve(first), Promise.resolve(next)],
    undefined,
    new Promise((_, fail) => { reject = fail; }),
  );
  page.render();
  await Promise.resolve();
  const saving = page.drop("b", "a");
  page.navigate("2026-12-14");
  page.render();
  await Promise.resolve();
  assert.deepEqual(cardIds(page.render()), ["new"]);
  reject(new Error("offline"));
  await saving;
  assert.deepEqual(cardIds(page.render()), ["new"]);
  assert.equal(page.notifications[0]?.type, "error");
});

test("keyboard ordering moves among pending cards and ignores the edges of a day", async () => {
  const date = "2026-12-10";
  const initial = week([item("a", date), completedItem("done", date), item("b", date), item("c", date)]);
  const page = mount([Promise.resolve(initial), Promise.resolve(initial)]);
  page.render();
  await Promise.resolve();
  const move = (id: string, direction: -1 | 1) => {
    const card = elements(page.render()).find((element) => "onCompleted" in element.props
      && (element.props.item as ChoreCalendarItem).id === id);
    assert.ok(card);
    assert.ok(typeof card.props.onReorder === "function");
    card.props.onReorder(direction);
  };
  move("a", -1);
  move("c", 1);
  assert.deepEqual(page.reorders, []);
  move("c", -1);
  assert.deepEqual(page.reorders, [["a", "c", "b"]]);
  assert.deepEqual(cardIds(page.render()), ["a", "c", "b", "done"]);
  await Promise.resolve();
  page.render();
  await Promise.resolve();
});

test("sortable pending cards use the recurrence icon as their keyboard-accessible drag handle", async () => {
  let resolve!: (id: string) => void;
  const chore = item("sortable", "2026-12-10");
  const card = mountCard(chore, new Promise((done) => { resolve = done; }), 1);
  const handle = () => elements(card.render()).find((element) => element.type === chakra.IconButton
    && element.props["aria-label"] === `Reorder ${chore.chore.name}`);
  const key = (key: string) => {
    const onKeyDown = handle()?.props.onKeyDown;
    assert.ok(typeof onKeyDown === "function");
    let prevented = false;
    onKeyDown({ key, preventDefault: () => { prevented = true; } });
    return prevented;
  };
  assert.equal(handle()?.props.boxSize, "6");
  assert.equal(handle()?.props.minW, "6");
  assert.equal(handle()?.props["aria-description"], recurrenceLabels[chore.recurrence_type]);
  const input = card.sortableInputs.at(-1);
  assert.equal(input?.id, chore.id);
  assert.equal(input?.index, 1);
  assert.equal(input?.accept, "chore-occurrence");
  assert.equal(input?.group, chore.display_date);
  assert.equal(key("ArrowUp"), true);
  assert.equal(key("ArrowDown"), true);
  assert.equal(key("ArrowLeft"), true);
  assert.equal(key("ArrowRight"), true);
  assert.equal(key("Enter"), false);
  assert.deepEqual(card.moves, [-1, 1]);
  assert.deepEqual(card.dayMoves, [-1, 1]);
  const saving = card.complete();
  assert.equal(handle()?.props.disabled, true);
  assert.equal(card.sortableInputs.at(-1)?.disabled, true);
  assert.equal(key("ArrowDown"), false);
  assert.equal(key("ArrowRight"), false);
  assert.deepEqual(card.moves, [-1, 1]);
  assert.deepEqual(card.dayMoves, [-1, 1]);
  resolve(chore.id);
  await saving;
  assert.equal(handle()?.props.disabled, false);
  for (const [chore, index] of [
    [item("outstanding", "2026-11-30"), undefined],
    [completedItem("completed"), 0],
    [{ ...item("skipped", "2026-12-10"), status: "SKIPPED" as const }, 0],
  ] as const) {
    const card = mountCard(chore, Promise.resolve(chore.id), index);
    assert.ok(!elements(card.render()).some((element) => element.props["aria-keyshortcuts"]));
    assert.equal(card.sortableInputs.length, 0);
  }
});

test("the dragged card stays visible without covering the target", () => {
  const chore = item("sortable", "2026-12-10");
  const card = mountCard(chore, Promise.resolve(chore.id), 0);
  for (const active of [false, true, false]) {
    card.setDragSource(active);
    const [target, surface] = elements(card.render());
    assert.equal(target?.props["data-occurrence-id"], chore.id);
    assert.equal(typeof target?.props.ref, "function");
    assert.equal(surface?.props.opacity, active ? 0.45 : 1);
    assert.notEqual(surface?.props.visibility, "hidden");
  }
});

test("dragging opens a full-height gap in both directions and previews cross-day appends", async () => {
  const date = "2026-12-10";
  const next = "2026-12-11";
  const page = mount([Promise.resolve(week([
    item("top", date), item("middle", date), item("bottom", date),
    item("next-pending", next), completedItem("next-completed", next),
  ]))]);
  page.render();
  await Promise.resolve();
  const offsets = () => Object.fromEntries(elements(page.render()).flatMap(({ props }) => (
    typeof props.dragOffset === "string" ? [[(props.item as ChoreCalendarItem).id, props.dragOffset]] : []
  )));

  page.hover("top", "bottom", 82);
  assert.deepEqual(offsets(), { middle: "calc(-1 * (82px + var(--chakra-spacing-1)))", bottom: "calc(-1 * (82px + var(--chakra-spacing-1)))" });
  page.hover("bottom", "top", 56);
  assert.deepEqual(offsets(), { top: "calc((56px + var(--chakra-spacing-1)))", middle: "calc((56px + var(--chakra-spacing-1)))" });

  page.hover("top", "next-pending", 82);
  assert.deepEqual(offsets(), {});
  const list = () => elements(page.render()).find(({ props }) => props["aria-label"] === "Chores for Friday, 11 Dec 2026");
  assert.deepEqual(elements(list()).slice(1).map(({ props }) => (props.item as ChoreCalendarItem | undefined)?.id ?? props.height), [
    "next-pending", "82px", "next-completed",
  ]);
  page.drop("top", "next-pending", true);
  assert.deepEqual(cardIds(list()), ["next-pending", "next-completed"]);
  assert.equal(elements(list()).length, 3);
  assert.deepEqual(page.reorders, []);
  assert.deepEqual(page.reschedules, []);
});

test("the outstanding toggle reclaims calendar space and restores cards without refetching", async () => {
  const weekly = item("weekly", "2026-12-10");
  const overdue = { ...item("overdue", "2026-11-30"), recurrence_type: "ONE_OFF" as const };
  const page = mount([Promise.resolve(week([weekly]))], [Promise.resolve([overdue])]);
  page.render();
  await Promise.resolve();
  const expanded = page.render();
  const toggle = elements(expanded).find((node) => node.props["aria-controls"] === "outstanding-chores-panel");
  assert.ok(toggle);
  assert.equal(toggle.props["aria-expanded"], true);
  assert.deepEqual(cardIds(expanded), [weekly.id, overdue.id]);
  page.toggleOutstanding();
  const collapsed = page.render();
  const collapsedAside = elements(collapsed).find((node) => node.props.as === "aside");
  assert.ok(collapsedAside);
  assert.equal(collapsedAside.props.id, toggle.props["aria-controls"]);
  assert.equal(collapsedAside.props.hidden, true);
  assert.deepEqual(cardIds(collapsed), [weekly.id]);
  const grid = elements(collapsed).find((node) => node.type === chakra.Grid
    && typeof node.props.templateColumns === "object");
  assert.ok(grid);
  assert.equal((grid.props.templateColumns as { xl: string }).xl, "minmax(0, 1fr)");
  assert.equal(grid.props.templateRows, "1fr");
  assert.ok(page.html(collapsed).includes('aria-expanded="false"'));
  page.toggleOutstanding();
  const reopened = page.render();
  assert.deepEqual(cardIds(reopened), [weekly.id, overdue.id]);
  assert.equal(elements(reopened).find((node) => node.props.as === "aside")?.props.hidden, false);
  assert.equal(page.requests.length, 1);
  assert.equal(page.overdueCalls(), 1);
});

test("outstanding requests finish while collapsed and their data is available on reopening", async () => {
  const overdue = { ...item("overdue", "2026-11-30"), recurrence_type: "ONE_OFF" as const };
  let resolve!: (items: ChoreCalendarItem[]) => void;
  const page = mount(
    [Promise.resolve(week([]))],
    [new Promise((done) => { resolve = done; })],
  );
  page.render();
  await Promise.resolve();
  page.toggleOutstanding();
  assert.ok(elements(page.render()).some((node) => node.type === page.Spinner));
  resolve([overdue]);
  await Promise.resolve();
  const collapsed = page.render();
  assert.deepEqual(cardIds(collapsed), []);
  assert.ok(!elements(collapsed).some((node) => node.type === page.Spinner));
  page.toggleOutstanding();
  assert.deepEqual(cardIds(page.render()), [overdue.id]);
  assert.equal(page.overdueCalls(), 1);
});

test("outstanding chores share the calendar drag context and move into empty or populated current-week days", async () => {
  for (const recurrence_type of ["COMPLETION_BASED", "ONE_OFF"] as const) {
    const source = { ...item("outstanding", "2026-11-30"), recurrence_type, due_date: "2026-11-25" };
    const destination = item("destination", "2026-12-10");
    const calendarItems = recurrence_type === "ONE_OFF" ? [destination] : [];
    const date = recurrence_type === "ONE_OFF" ? destination.display_date : "2026-12-07";
    const moved = { ...source, planned_date: date, display_date: date, sort_order: calendarItems.length };
    let resolveSave!: (id: string) => void;
    let resolveOutstanding!: (items: ChoreCalendarItem[]) => void;
    const page = mount(
      [Promise.resolve(week(calendarItems)), Promise.resolve(week([...calendarItems, moved]))],
      [Promise.resolve([source]), new Promise((resolve) => { resolveOutstanding = resolve; })],
      undefined, new Promise((resolve) => { resolveSave = resolve; }),
    );
    page.render();
    await Promise.resolve();
    const initial = page.render();
    const provider = elements(initial).find((node) => node.type === dnd.DragDropProvider);
    assert.ok(provider);
    assert.ok(elements(provider).some((node) => node.props.as === "aside"));
    assert.ok(page.html().includes(`aria-label="Move ${source.chore.name} into this week"`));
    const saving = calendarItems.length ? page.drop(source.id, destination.id) : page.dropOnDay(source.id, date);
    assert.deepEqual(page.reschedules, [[source.id, date]]);
    assert.deepEqual(page.reorders, []);
    const duringSave = page.render();
    const aside = elements(duringSave).find((node) => node.props.as === "aside");
    assert.ok(aside);
    const retained = elements(aside).find((node) => "onCompleted" in node.props);
    assert.ok(retained);
    assert.equal(retained.props.disabled, true);
    assert.equal((retained.props.item as ChoreCalendarItem).planned_date, source.planned_date);
    assert.ok(elements(duringSave).some((node) => node.type === page.Spinner));
    await page.dropOnDay(source.id, "2026-12-11");
    assert.equal(page.reschedules.length, 1);
    resolveSave(source.id);
    await saving;
    page.render();
    await Promise.resolve();
    const partialRefresh = page.render();
    const movedCards = elements(partialRefresh).filter((node) => "onCompleted" in node.props
      && (node.props.item as ChoreCalendarItem).id === source.id);
    assert.equal(movedCards.length, 1);
    assert.equal(movedCards[0].props.showDates, undefined);
    assert.equal(movedCards[0].props.disabled, true);
    resolveOutstanding([]);
    await Promise.resolve();
    const refreshed = page.render();
    const refreshedAside = elements(refreshed).find((node) => node.props.as === "aside");
    assert.ok(refreshedAside);
    assert.deepEqual(cardIds(refreshedAside), []);
    const targetDay = elements(refreshed).find((node) => node.props["data-date"] === date);
    assert.ok(targetDay);
    assert.deepEqual(cardIds(targetDay), [...calendarItems.map((item) => item.id), source.id]);
    const movedCard = elements(targetDay).find((node) => "onCompleted" in node.props
      && (node.props.item as ChoreCalendarItem).id === source.id);
    assert.equal((movedCard?.props.item as ChoreCalendarItem).due_date, source.due_date);
    assert.equal(page.requests.length, 2);
    assert.equal(page.overdueCalls(), 2);
  }
});

test("failed and canceled outstanding moves preserve the sidebar card and allow retry", async () => {
  const source = { ...item("outstanding", "2026-11-30"), recurrence_type: "ONE_OFF" as const };
  let reject!: (reason: Error) => void;
  const page = mount(
    [Promise.resolve(week([]))], [Promise.resolve([source])], undefined,
    new Promise((_, fail) => { reject = fail; }),
  );
  page.render();
  await Promise.resolve();
  await page.dropOnDay(source.id, "2026-12-10", true);
  await page.drop(source.id, null);
  assert.deepEqual(page.reschedules, []);
  const saving = page.dropOnDay(source.id, "2026-12-10");
  reject(new Error("offline"));
  await saving;
  const card = elements(page.render()).find((node) => "onCompleted" in node.props);
  assert.ok(card);
  assert.equal(card.props.disabled, false);
  assert.equal((card.props.item as ChoreCalendarItem).planned_date, source.planned_date);
  assert.equal(page.notifications[0]?.type, "error");
  assert.match(page.notifications[0]?.title ?? "", /Couldn't move chore/);
  assert.equal(page.requests.length, 1);
  assert.equal(page.overdueCalls(), 1);
  await page.dropOnDay(source.id, "2026-12-10");
  assert.equal(page.reschedules.length, 2);
});

test("outstanding moves are unavailable in historical or future weeks and cannot use stale sidebar data", async () => {
  const source = { ...item("outstanding", "2026-11-30"), recurrence_type: "ONE_OFF" as const };
  for (const date of ["2026-11-23", "2026-12-14"]) {
    const page = mount(
      [Promise.resolve(week([])), Promise.resolve({ ...week([]), week_start: date })],
      [Promise.resolve([source]), Promise.resolve([source])],
    );
    page.render();
    await Promise.resolve();
    page.navigate(date);
    page.render();
    await Promise.resolve();
    const card = elements(page.render()).find((node) => "onCompleted" in node.props);
    assert.ok(card);
    assert.equal(card.props.sortableIndex, undefined);
    await page.dropOnDay(source.id, date);
    assert.deepEqual(page.reschedules, []);
    assert.ok(page.html().includes("Switch to This week"));
  }
  let reject!: (reason: Error) => void;
  const stale = mount(
    [Promise.resolve(week([])), Promise.resolve(week([]))],
    [Promise.resolve([source]), new Promise((_, fail) => { reject = fail; })],
  );
  stale.render();
  await Promise.resolve();
  stale.refresh();
  stale.render();
  reject(new Error("offline"));
  await Promise.resolve();
  const card = elements(stale.render()).find((node) => "onCompleted" in node.props);
  assert.ok(card);
  assert.equal(card.props.sortableIndex, undefined);
  await stale.dropOnDay(source.id, "2026-12-10");
  assert.deepEqual(stale.reschedules, []);
});

test("outstanding handles are drag-only and offer Enter to move to today, disabled during mutations", async () => {
  const source = { ...item("outstanding", "2026-11-30"), recurrence_type: "ONE_OFF" as const };
  let resolve!: (id: string) => void;
  let moves = 0;
  const card = mountCard(source, new Promise((done) => { resolve = done; }), 0, () => { moves++; });
  const handle = () => elements(card.render()).find((node) =>
    node.props["aria-label"] === `Move ${source.chore.name} into this week`);
  assert.equal(handle()?.props["aria-keyshortcuts"], "Enter");
  const input = card.sortableInputs.at(-1);
  assert.ok(input);
  assert.ok(input.disabled && typeof input.disabled === "object");
  assert.equal(input.disabled.droppable, true);
  assert.equal(input.disabled.draggable, false);
  const sortableCard = new Sortable({
    id: input.id, index: input.index, group: input.group, type: input.type,
    accept: input.accept, disabled: input.disabled, plugins: [],
  }, undefined);
  assert.equal(sortableCard.droppable.disabled, true);
  const enter = () => {
    const onKeyDown = handle()?.props.onKeyDown;
    assert.ok(typeof onKeyDown === "function");
    onKeyDown({ key: "Enter", preventDefault: () => {} });
  };
  enter();
  assert.equal(moves, 1);
  const saving = card.complete();
  assert.equal(handle()?.props.disabled, true);
  enter();
  assert.equal(moves, 1);
  resolve(source.id);
  await saving;
});

test("the outstanding keyboard shortcut reschedules to today and refreshes both queries", async () => {
  const source = { ...item("outstanding", "2026-11-30"), recurrence_type: "COMPLETION_BASED" as const };
  const moved = { ...source, planned_date: "2026-12-10", display_date: "2026-12-10" };
  const page = mount(
    [Promise.resolve(week([])), Promise.resolve(week([moved]))],
    [Promise.resolve([source]), Promise.resolve([])],
  );
  page.render();
  await Promise.resolve();
  const card = elements(page.render()).find((node) => "onCompleted" in node.props);
  assert.ok(card);
  assert.ok(typeof card.props.onMoveToToday === "function");
  card.props.onMoveToToday();
  assert.deepEqual(page.reschedules, [[source.id, "2026-12-10"]]);
  await new Promise<void>((resolve) => setImmediate(resolve));
  page.render();
  await Promise.resolve();
  assert.equal(page.requests.length, 2);
  assert.equal(page.overdueCalls(), 2);
});

test("the outstanding section reuses occurrence cards with category colors and original due and planned dates", async () => {
  const recurring = item("outstanding-recurring", "2026-11-30");
  recurring.recurrence_type = "COMPLETION_BASED";
  recurring.due_date = "2026-11-25";
  recurring.category = { id: "kitchen", name: "Kitchen", user_id: "owner", created_at: "", updated_at: "" };
  const oneOff = item("outstanding-one-off", "2026-12-01");
  oneOff.recurrence_type = "ONE_OFF";
  const calendarChore = { ...item("calendar", "2026-12-10"), category: recurring.category };
  const categories = [recurring.category, { ...recurring.category, id: "garage" }];
  const page = mount([Promise.resolve(week([calendarChore]))], [Promise.resolve([recurring, oneOff])],
    undefined, undefined, undefined, undefined, categories);
  page.render();
  await Promise.resolve();
  const nodes = elements(page.render());
  const aside = nodes.find((element) => element.props.as === "aside");
  assert.ok(aside);
  const html = page.html(aside);
  assert.match(html, /max-height:60dvh/);
  assert.match(html, /overflow-y:auto/);
  assert.match(html, /<ol\b[^>]*aria-label="Outstanding chores"[^>]*tabindex="0"/i);
  for (const text of ["Outstanding chores", "Chore outstanding-recurring", "Chore outstanding-one-off", "25 Nov 2026", "30 Nov 2026", "1 Dec 2026", "15 min"]) {
    assert.ok(html.includes(text), `Missing outstanding chore detail: ${text}`);
  }
  assert.ok(html.includes('title="Kitchen"'));
  assert.ok(html.includes('dateTime="2026-11-25"') || html.includes('datetime="2026-11-25"'));
  assert.ok(!html.includes("Chore calendar"));
  const outstandingCards = elements(aside).filter((element) => "item" in element.props);
  assert.equal(outstandingCards.length, 2);
  assert.ok(outstandingCards.every((element) => element.props.showDates === true));
  const calendarCard = nodes.find((element) => "item" in element.props);
  assert.ok(calendarCard);
  assert.equal(calendarCard.props.categoryColor, getCategoryColors(categories).get(recurring.category.id));
  assert.equal(outstandingCards[0].props.categoryColor, calendarCard.props.categoryColor);
  assert.equal(page.overdueCalls(), 1);
});

test("the sidebar hides only occurrences shown on the selected calendar, regardless of due date", async () => {
  const duplicate = item("last-week", "2026-11-30");
  const rescheduled = { ...item("rescheduled", "2026-12-06"), due_date: "2026-11-23" };
  const sidebarOnly = { ...item("sidebar-only", "2026-11-25"), due_date: "2026-11-30" };
  const dueThisWeek = { ...item("due-this-week", "2026-11-29"), due_date: "2026-12-07" };
  const chores = [duplicate, sidebarOnly, rescheduled, dueThisWeek];
  const historicalWeek = {
    ...week([duplicate, rescheduled]), week_start: "2026-11-30", week_end: "2026-12-06",
  };
  const page = mount(
    [Promise.resolve(week([])), Promise.resolve(historicalWeek), Promise.resolve(week([]))],
    [Promise.resolve(chores), Promise.resolve(chores), Promise.resolve(chores)],
  );
  page.render();
  await Promise.resolve();
  const initialAside = elements(page.render()).find((node) => node.props.as === "aside");
  assert.ok(initialAside);
  assert.deepEqual(cardIds(initialAside), chores.map((chore) => chore.id));
  page.navigate("2026-11-30");
  const retainedAside = elements(page.render()).find((node) => node.props.as === "aside");
  assert.ok(retainedAside);
  assert.deepEqual(cardIds(retainedAside), chores.map((chore) => chore.id));
  await Promise.resolve();
  const historical = page.render();
  const aside = elements(historical).find((node) => node.props.as === "aside");
  assert.ok(aside);
  assert.deepEqual(cardIds(aside), [sidebarOnly.id, dueThisWeek.id]);
  assert.deepEqual(cardIds(historical), [duplicate.id, rescheduled.id, sidebarOnly.id, dueThisWeek.id]);
  page.navigate("2026-12-07");
  page.render();
  await Promise.resolve();
  const currentAside = elements(page.render()).find((node) => node.props.as === "aside");
  assert.ok(currentAside);
  assert.deepEqual(cardIds(currentAside), chores.map((chore) => chore.id));
});

test("outstanding chores show the empty state when all returned chores are already on the calendar", async () => {
  const chore = item("on-calendar", "2026-11-30");
  const historicalWeek = { ...week([chore]), week_start: "2026-11-30", week_end: "2026-12-06" };
  const page = mount(
    [Promise.resolve(week([])), Promise.resolve(historicalWeek)],
    [Promise.resolve([chore]), Promise.resolve([chore])],
  );
  page.render();
  await Promise.resolve();
  page.navigate("2026-11-30");
  page.render();
  await Promise.resolve();
  const aside = elements(page.render()).find((node) => node.props.as === "aside");
  assert.ok(aside);
  assert.deepEqual(cardIds(aside), []);
  assert.ok(page.html(aside).includes("No outstanding chores."));
});

test("an outstanding query can load independently while the weekly calendar remains visible", async () => {
  let resolve!: (items: ChoreCalendarItem[]) => void;
  const page = mount(
    [Promise.resolve(week([item("weekly", "2026-12-10")]))],
    [new Promise<ChoreCalendarItem[]>((done) => { resolve = done; })],
  );
  page.render();
  await Promise.resolve();
  assert.ok(page.html().includes("Chore weekly"));
  assert.ok(!page.html().includes("No outstanding chores."));
  assert.ok(elements(page.render()).some((element) => element.type === page.Spinner));
  resolve([]);
  await Promise.resolve();
  assert.ok(page.html().includes("No outstanding chores."));
  assert.ok(!elements(page.render()).some((element) => element.type === page.Spinner));
});

test("mutating an outstanding chore refreshes both queries without dropping the outstanding card", async () => {
  const chore = { ...item("outstanding", "2026-11-30"), recurrence_type: "COMPLETION_BASED" as const };
  const page = mount(
    [Promise.resolve(week([])), Promise.resolve(week([item("successor", "2026-12-10")]))],
    [Promise.resolve([chore]), Promise.resolve([])],
  );
  page.render();
  await Promise.resolve();
  page.refresh();
  const refreshing = page.render();
  assert.ok(page.html(refreshing).includes("Chore outstanding"));
  assert.ok(elements(refreshing).some((element) => element.type === page.Spinner));
  await Promise.resolve();
  assert.ok(!page.html().includes("Chore outstanding"));
  assert.ok(page.html().includes("Chore successor"));
  assert.ok(page.html().includes("No outstanding chores."));
  assert.equal(page.requests.length, 2);
  assert.equal(page.overdueCalls(), 2);
});

test("outstanding chores remain relative to the current week when viewing a historical calendar", async () => {
  const chore = { ...item("outstanding", "2026-11-30"), recurrence_type: "ONE_OFF" as const };
  const page = mount(
    [Promise.resolve(week([])), Promise.resolve({ ...week([]), week_start: "2026-11-23", week_end: "2026-11-29" })],
    [Promise.resolve([chore]), Promise.resolve([chore])],
  );
  page.render();
  await Promise.resolve();
  page.navigate("2026-11-23");
  page.render();
  await Promise.resolve();
  const aside = elements(page.render()).find((element) => element.props.as === "aside");
  assert.ok(aside);
  assert.ok(page.html(aside).includes("Chore outstanding"));
  assert.ok(page.html(aside).includes("30 Nov 2026"));
});

test("outstanding refresh failures preserve cards with a retry without hiding the weekly calendar", async () => {
  const chore = { ...item("outstanding", "2026-11-30"), recurrence_type: "ONE_OFF" as const };
  let reject!: (error: Error) => void;
  const page = mount(
    Array.from({ length: 3 }, () => Promise.resolve(week([item("weekly", "2026-12-10")]))),
    [
      Promise.resolve([chore]),
      new Promise<ChoreCalendarItem[]>((_, fail) => { reject = fail; }),
      Promise.resolve([]),
    ],
  );
  page.render();
  await Promise.resolve();
  page.refresh();
  page.render();
  reject(new Error("offline"));
  await Promise.resolve();
  assert.ok(page.html().includes("Chore weekly"));
  assert.ok(page.html().includes("Chore outstanding"));
  const aside = elements(page.render()).find((element) => element.props.as === "aside");
  assert.ok(aside);
  const message = elements(aside).find((element) => element.type === page.Message);
  assert.ok(message);
  assert.match(String(message.props.children), /out of date/);
  const staleCard = elements(aside).find((element) => "item" in element.props);
  assert.equal(staleCard?.props.disabled, true);
  page.retry();
  page.render();
  await Promise.resolve();
  assert.ok(page.html().includes("No outstanding chores."));
  assert.ok(page.html().includes("Chore weekly"));
  assert.ok(!elements(page.render()).some((element) => element.type === page.Message));
});

test("rescheduling requires confirmation, prefills the planned date and resets after cancellation", () => {
  const chore = { ...item("reschedule", "2026-12-10"), recurrence_type: "COMPLETION_BASED" as const, due_date: "2026-12-07" };
  const card = mountCard(chore);
  assert.ok(card.rescheduleButton());
  card.openReschedule();
  assert.equal(card.reschedulePicker()?.props.open, true);
  assert.equal(String((card.reschedulePicker()?.props.value as chakra.DateValue[])[0]), chore.planned_date);
  assert.equal(card.rescheduleAction("Confirm")?.props.disabled, true);
  card.selectPlannedDate("2026-12-13");
  assert.equal(card.reschedulePicker()?.props.closeOnSelect, false);
  assert.equal(card.reschedulePicker()?.props.open, true);
  assert.equal(card.rescheduleAction("Confirm")?.props.disabled, false);
  assert.deepEqual(card.reschedules, []);
  card.cancelReschedule();
  assert.equal(card.reschedulePicker()?.props.open, false);
  card.openReschedule();
  assert.equal(String((card.reschedulePicker()?.props.value as chakra.DateValue[])[0]), chore.planned_date);
  assert.deepEqual(card.reschedules, []);
});

test("the reschedule Today button returns to the current day without changing the selected date", () => {
  const chore = { ...item("reschedule", "2027-01-15"), recurrence_type: "ONE_OFF" as const };
  const card = mountCard(chore);
  card.openReschedule();
  card.selectPlannedDate("2027-01-20");

  const context: ReactElement<{ children?: unknown }> | undefined = elements(card.reschedulePicker()).find(
    (element) => element.type === chakra.DatePicker.Context,
  );
  const renderToday = context?.props.children;
  assert.ok(typeof renderToday === "function");
  let view = "year";
  let focusedDate = "2027-01-20";
  const [button] = elements(renderToday({
    setView: (nextView: string) => { view = nextView; },
    setFocusedValue: (date: chakra.DateValue) => { focusedDate = date.toString(); },
  }));
  assert.equal(button?.props.children, "Today");
  const onClick = button?.props.onClick;
  assert.ok(typeof onClick === "function");
  onClick();

  assert.equal(view, "day");
  assert.equal(focusedDate, "2026-12-10");
  assert.equal(String((card.reschedulePicker()?.props.value as chakra.DateValue[])[0]), "2027-01-20");
  assert.equal(card.reschedulePicker()?.props.open, true);
  assert.deepEqual(card.reschedules, []);
});

test("only pending non-fixed chores have a reschedule button that supports cross-week dates", async () => {
  for (const [recurrence_type, date] of [
    ["COMPLETION_BASED", "2027-01-15"],
    ["ONE_OFF", "2026-11-01"],
  ] as const) {
    const chore = { ...item("occurrence", "2026-12-10"), recurrence_type, due_date: "2026-12-07" };
    const card = mountCard(chore);
    card.openReschedule();
    assert.equal(card.reschedulePicker()?.props.max, undefined);
    card.selectPlannedDate(date);
    assert.equal(card.rescheduleAction("Confirm")?.props.disabled, false);
    await card.confirmReschedule();
    assert.deepEqual(card.reschedules, [[chore.id, date]]);
    assert.equal(chore.due_date, "2026-12-07");
    assert.equal(card.reschedulePicker()?.props.open, false);
    assert.equal(card.completed(), 1);
    assert.equal(card.notifications[0]?.type, "success");
  }
  for (const chore of [
    item("fixed", "2026-12-10"),
    { ...completedItem("completed"), recurrence_type: "ONE_OFF" as const },
    { ...item("skipped", "2026-12-10"), status: "SKIPPED" as const, recurrence_type: "COMPLETION_BASED" as const },
  ]) {
    const card = mountCard(chore);
    assert.equal(card.rescheduleButton(), undefined);
    assert.equal(card.reschedulePicker(), undefined);
  }
});

test("rescheduling rejects unchanged and empty dates", async () => {
  const chore = { ...item("reschedule", "2026-12-10"), recurrence_type: "ONE_OFF" as const };
  const card = mountCard(chore);
  card.openReschedule();
  for (const date of ["2026-12-10", ""]) {
    card.selectPlannedDate(date);
    assert.equal(card.rescheduleAction("Confirm")?.props.disabled, true);
    await card.confirmReschedule();
  }
  assert.deepEqual(card.reschedules, []);
  assert.equal(card.completed(), 0);
  assert.ok(card.notifications.every((notification) => notification.type === "error"));
  assert.equal(card.reschedulePicker()?.props.open, true);
});

test("rescheduling locks dismissal, other actions and dragging until saving completes", async () => {
  let resolve!: (id: string) => void;
  const chore = { ...item("reschedule", "2026-12-10"), recurrence_type: "COMPLETION_BASED" as const };
  const card = mountCard(chore, new Promise((done) => { resolve = done; }), 0);
  card.openReschedule();
  card.selectPlannedDate("2026-12-11");
  const saving = card.confirmReschedule();
  assert.equal(card.reschedulePicker()?.props.disabled, true);
  assert.equal(card.rescheduleButton()?.props.loading, true);
  assert.equal(card.rescheduleAction("Confirm")?.props.disabled, true);
  assert.equal(card.rescheduleAction("Cancel")?.props.disabled, true);
  assert.equal(card.button()?.props.disabled, true);
  assert.equal(card.skipButton()?.props.disabled, true);
  assert.equal(card.sortableInputs.at(-1)?.disabled, true);
  card.dismissReschedule();
  assert.equal(card.reschedulePicker()?.props.open, true);
  resolve(chore.id);
  await saving;
  assert.equal(card.reschedulePicker()?.props.open, false);
  assert.equal(card.rescheduleButton()?.props.disabled, false);
});

test("failed rescheduling preserves the calendar and selected date and allows retry", async () => {
  const chore = { ...item("reschedule", "2026-12-10"), recurrence_type: "ONE_OFF" as const };
  let reject!: (reason: Error) => void;
  const card = mountCard(chore, new Promise((_, fail) => { reject = fail; }));
  card.openReschedule();
  card.selectPlannedDate("2026-12-11");
  const saving = card.confirmReschedule();
  reject(new Error("RPC unavailable"));
  await saving;
  assert.equal(card.completed(), 0);
  assert.equal(card.reschedulePicker()?.props.open, true);
  assert.equal(String((card.reschedulePicker()?.props.value as chakra.DateValue[])[0]), "2026-12-11");
  assert.equal(card.rescheduleAction("Confirm")?.props.disabled, false);
  assert.equal(card.rescheduleAction("Cancel")?.props.disabled, false);
  assert.equal(card.notifications[0]?.type, "error");
  assert.match(card.notifications[0]?.title ?? "", /Couldn't reschedule/);
  await card.confirmReschedule();
  assert.equal(card.reschedules.length, 2);
});

test("an ERROR rescheduling result keeps the popover and date without a success notification or refresh", async () => {
  const chore = { ...item("reschedule", "2026-12-10"), recurrence_type: "ONE_OFF" as const };
  const card = mountCard(chore, Promise.resolve("ERROR"));
  card.openReschedule();
  card.selectPlannedDate("2026-12-11");
  await card.confirmReschedule();
  assert.equal(card.completed(), 0);
  assert.equal(card.reschedulePicker()?.props.open, true);
  assert.equal(String((card.reschedulePicker()?.props.value as chakra.DateValue[])[0]), "2026-12-11");
  assert.equal(card.rescheduleAction("Confirm")?.props.disabled, false);
  assert.equal(card.notifications.length, 1);
  assert.equal(card.notifications[0]?.type, "error");
  assert.match(card.notifications[0]?.title ?? "", /Couldn't reschedule/);
});

test("rescheduling an outstanding chore across weeks refreshes both queries", async () => {
  const chore = { ...item("outstanding", "2026-11-30"), recurrence_type: "ONE_OFF" as const };
  const page = mount(
    [Promise.resolve(week([])), Promise.resolve(week([]))],
    [Promise.resolve([chore]), Promise.resolve([])],
  );
  page.render();
  await Promise.resolve();
  const occurrence = elements(page.render()).find((node) => "onCompleted" in node.props);
  assert.ok(occurrence);
  const refresh = occurrence.props.onCompleted;
  assert.ok(typeof refresh === "function");
  const card = mountCard(chore, Promise.resolve(chore.id), undefined, undefined, () => { refresh(); });
  card.openReschedule();
  card.selectPlannedDate("2026-12-21");
  await card.confirmReschedule();
  assert.deepEqual(card.reschedules, [[chore.id, "2026-12-21"]]);
  page.render();
  await Promise.resolve();
  assert.equal(page.requests.length, 2);
  assert.equal(page.overdueCalls(), 2);
  assert.ok(!cardIds(page.render()).includes(chore.id));
});

test("calendar actions follow the details with skip before done in a right-aligned wrapping footer", () => {
  for (const recurrence_type of ["FIXED", "COMPLETION_BASED"] as const) {
  for (const date of ["2026-12-10", "2026-12-11"]) {
    const chore = { ...item("footer", date), recurrence_type };
    const card = mountCard(chore);
    const stack = elements(card.render()).find((element) => element.type === chakra.VStack);
    assert.ok(stack);
    const footer = Children.toArray(stack.props.children).at(-1);
    assert.ok(isValidElement<Props>(footer));
    assert.equal(footer.type, chakra.HStack);
    assert.equal(footer.props.justifyContent, "end");
    assert.equal(footer.props.wrap, "wrap");
    const buttons = elements(footer).filter((element) => element.type === chakra.IconButton);
    assert.deepEqual(buttons.map((button) => button.props["aria-label"]), [
      ...(recurrence_type !== "FIXED" ? ["Reschedule Chore footer"] : []),
      "Skip Chore footer", "Mark Chore footer as done",
    ]);
  }
  }
});

test("the calendar loads the selected ISO week and displays occurrence details on display_date", async () => {
  const pending = item("pending", "2026-12-07");
  pending.due_date = "2026-12-08";
  pending.is_overdue = true;
  pending.category = { id: "category", user_id: "owner", name: "Kitchen", created_at: "", updated_at: "" };
  const completed = item("completed", "2026-12-08");
  completed.status = "COMPLETED";
  completed.completed_date = "2026-12-08";
  completed.planned_date = completed.due_date = "2026-12-07";
  const skipped = item("skipped", "2026-12-08");
  skipped.status = "SKIPPED";
  const page = mount([Promise.resolve(week([pending, completed, skipped]))]);
  assert.ok(elements(page.render()).some((element) => element.type === page.Spinner));
  assert.deepEqual(page.requests, ["2026-12-07"]);
  await Promise.resolve();
  const columns = elements(page.render()).filter((element) => element.props["data-date"]);
  const monday = page.html(columns[0]);
  const tuesday = page.html(columns[1]);
  assert.ok(monday.includes("Chore pending"));
  assert.ok(!monday.includes("Chore completed"));
  assert.ok(!tuesday.includes("Chore pending"));
  for (const text of ["Kitchen", "15 min", "Fixed schedule", "Overdue", "Rescheduled"]) {
    assert.ok(monday.includes(text), `Missing card detail: ${text}`);
  }
  assert.ok(!/<span\b[^>]*>Kitchen<\/span>/.test(monday));
  assert.ok(monday.includes("border-left-width:4px"));
  for (const text of ["Chore completed", "Chore skipped", "Completed", "Skipped"]) {
    assert.ok(tuesday.includes(text), `Missing resolved occurrence: ${text}`);
  }
  assert.ok(tuesday.indexOf("Chore completed") < tuesday.indexOf("Chore skipped"));
  const cards = elements(columns[1]).filter((element) => "item" in element.props);
  assert.equal(cards.length, 2);
  assert.equal(new Set(cards.map((element) => element.key)).size, 2);
  assert.ok(tuesday.includes('data-occurrence-id="completed"'));
  assert.ok(tuesday.includes('data-occurrence-id="skipped"'));
  assert.match(tuesday, /opacity:0\.6/);
  assert.equal(page.requests.length, 1);
});

test("category borders share colors across days, distinguish categories, and leave uncategorized cards neutral", async () => {
  const categorized = Array.from({ length: 12 }, (_, index) => {
    const chore = item(`category-${index}`, "2026-12-07");
    chore.category = {
      id: `category-${index}`, name: `Category ${index}`, user_id: "owner", created_at: "", updated_at: "",
    };
    return chore;
  });
  const repeated = { ...categorized[0], id: "repeated", display_date: "2026-12-08" };
  const uncategorized = item("uncategorized", "2026-12-09");
  const categories = categorized.flatMap(({ category }) => category ? [category] : []);
  const page = mount([Promise.resolve(week([...categorized, repeated, uncategorized]))],
    undefined, undefined, undefined, undefined, undefined, categories);
  page.render();
  await Promise.resolve();
  const cards = elements(page.render()).filter((element) => "item" in element.props);
  const colors = cards.map((card) => card.props.categoryColor);
  assert.equal(new Set(colors.slice(0, 12)).size, 12);
  assert.ok(colors.slice(0, 12).every((color) => typeof color === "string"));
  assert.equal(colors[12], colors[0]);
  assert.equal(colors[13], undefined);
  const html = page.html();
  assert.ok(html.includes('title="Category 0"'));
  assert.ok(html.includes("category: Category 0"));
  assert.ok(html.includes('title="No category"'));
});

test("category border colors stay consistent across weeks regardless of which other categories are present", async () => {
  const first = item("first", "2026-12-07");
  first.category = { id: "first-category", name: "Kitchen", user_id: "owner", created_at: "", updated_at: "" };
  const second = item("second", "2026-12-14");
  second.category = { id: "second-category", name: "Garden", user_id: "owner", created_at: "", updated_at: "" };
  const page = mount([
    Promise.resolve(week([first])),
    Promise.resolve({ ...week([second]), week_start: "2026-12-14", week_end: "2026-12-20" }),
    Promise.resolve({
      ...week([
        { ...second, display_date: "2026-12-21" },
        { ...first, display_date: "2026-12-21", category: { ...first.category, name: "Renamed kitchen" } },
      ]),
      week_start: "2026-12-21", week_end: "2026-12-27",
    }),
  ], undefined, undefined, undefined, undefined, undefined, [first.category, second.category]);
  const colors = () => elements(page.render())
    .filter((element) => "item" in element.props)
    .map((element) => element.props.categoryColor);
  page.render();
  await Promise.resolve();
  const firstColor = colors()[0];
  assert.equal(typeof firstColor, "string");
  page.navigate("2026-12-14");
  page.render();
  await Promise.resolve();
  const secondColor = colors()[0];
  assert.equal(typeof secondColor, "string");
  assert.notEqual(firstColor, secondColor);
  page.navigate("2026-12-21");
  page.render();
  await Promise.resolve();
  assert.deepEqual(colors(), [secondColor, firstColor]);
});

test("calendar cards show a color-coded recurrence icon before the name instead of a type badge", () => {
  for (const [type, icon, palette] of [
    ["FIXED", icons.LuCalendarSync, "blue"],
    ["COMPLETION_BASED", icons.LuTimerReset, "teal"],
    ["ONE_OFF", icons.LuSquareCheck, "purple"],
  ] as const) {
    const chore = item(type, "2026-12-10");
    chore.recurrence_type = type;
    for (const index of [undefined, 0]) {
      const nodes = elements(mountCard(chore, undefined, index).render());
      const heading = nodes.find((node) => node.type === chakra.Heading);
      assert.ok(heading);
      assert.equal(heading.props.size, "sm");
      const [leading, name] = Children.toArray(heading.props.children);
      assert.ok(isValidElement<Props>(leading));
      assert.equal(leading.props.colorPalette, palette);
      assert.equal(leading.props.color, "colorPalette.fg");
      const glyph = Children.only(leading.props.children);
      assert.ok(isValidElement<Props>(glyph));
      assert.equal(glyph.type, icon);
      assert.equal(nodes.filter((node) => node.type === icon).length, 1);
      if (index === undefined) {
        assert.equal(leading.type, chakra.Icon);
        assert.equal(leading.props.boxSize, "5");
        assert.equal(glyph.props.title, recurrenceLabels[type]);
        assert.equal(leading.props["aria-label"], recurrenceLabels[type]);
      } else {
        assert.equal(leading.type, chakra.IconButton);
        assert.deepEqual({ ...leading.props._icon as object }, { boxSize: "5" });
        assert.equal(leading.props["aria-label"], `Reorder ${chore.chore.name}`);
        assert.equal(nodes.filter((node) => node.props["aria-keyshortcuts"]).length, 1);
      }
      assert.ok(isValidElement<Props>(name));
      assert.equal(name.props.children, chore.chore.name);
      assert.ok(!nodes.some((node) => node.type === chakra.Badge && node.props.children === recurrenceLabels[type]));
    }
  }
});

test("calculated expired and vacation states are visible without moving occurrences to today", async () => {
  const expired = item("expired", "2026-12-07");
  expired.is_expired = true;
  const vacation = item("vacation", "2026-12-08");
  vacation.is_vacation = true;
  const page = mount([Promise.resolve(week([expired, vacation]))]);
  page.render();
  await Promise.resolve();
  const html = page.html();
  assert.ok(html.includes("Expired"));
  assert.ok(html.includes("Vacation"));
  assert.match(html, /opacity:0\.6/);
});

test("an empty week has an explicit message and seven available day lists", async () => {
  const page = mount([Promise.resolve(week([]))]);
  page.render();
  await Promise.resolve();
  const html = page.html();
  assert.ok(html.includes("No chores this week."));
  assert.equal((html.match(/aria-label="Chores for /g) ?? []).length, 7);
});

for (const failure of ["database", "network"]) {
  test(`${failure} errors show a retry that reloads the same week`, async () => {
    const page = mount([
      failure === "database" ? Promise.resolve("ERROR") : Promise.reject(new Error("offline")),
      Promise.resolve(week([item("retried", "2026-12-07")])),
    ]);
    page.render();
    await Promise.resolve();
    const message = elements(page.render()).find((element) => element.type === page.Message);
    assert.ok(message);
    assert.equal(message.props.type, "error");
    assert.match(String(message.props.children), /Couldn't load chores/);
    page.retry();
    assert.ok(elements(page.render()).some((element) => element.type === page.Spinner));
    await Promise.resolve();
    assert.ok(page.html().includes("Chore retried"));
    assert.deepEqual(page.requests, ["2026-12-07", "2026-12-07"]);
  });
}

test("changing weeks clears old cards immediately and fetches dates across the year boundary", async () => {
  const page = mount([
    Promise.resolve(week([item("old", "2026-12-07")])),
    Promise.resolve({ ...week([item("new", "2027-01-04")]), week_start: "2027-01-04", week_end: "2027-01-10" }),
  ]);
  page.render();
  await Promise.resolve();
  assert.ok(page.html().includes("Chore old"));
  page.navigate("2027-01-04");
  const loading = page.render();
  assert.ok(!page.html(loading).includes("Chore old"));
  assert.ok(elements(loading).some((element) => element.type === page.Spinner));
  await Promise.resolve();
  assert.ok(page.html().includes("Chore new"));
  assert.deepEqual(page.requests, ["2026-12-07", "2027-01-04"]);
});

test("late responses cannot replace another week's data or update an unmounted calendar", async () => {
  let resolveFirst!: (result: Result) => void;
  const page = mount([
    new Promise<Result>((resolve) => { resolveFirst = resolve; }),
    Promise.resolve(week([item("current", "2026-12-14")])),
  ]);
  page.render();
  page.navigate("2026-12-14");
  page.render();
  await Promise.resolve();
  const writes = page.writes();
  resolveFirst(week([item("stale", "2026-12-07")]));
  await Promise.resolve();
  assert.equal(page.writes(), writes);
  assert.ok(page.html().includes("Chore current"));
  assert.ok(!page.html().includes("Chore stale"));

  let resolveUnmounted!: (result: Result) => void;
  const unmounted = mount([new Promise<Result>((resolve) => { resolveUnmounted = resolve; })]);
  unmounted.render();
  unmounted.unmount();
  resolveUnmounted(week([]));
  await Promise.resolve();
  assert.equal(unmounted.writes(), 0);
});

test("dashboard chore list items are unboxed and show only the type icon and name", () => {
  const pending = { ...item("dashboard", "2026-12-10"), recurrence_type: "COMPLETION_BASED" as const };
  for (const chore of [pending, completedItem("done"), { ...pending, status: "SKIPPED" as const }]) {
    const card = mountCard(chore, undefined, 0, undefined, undefined, true);
    const nodes = elements(card.render());
    assert.equal(nodes[0]?.props.as, "li");
    const surface = nodes.find((node) => node.type === chakra.VStack);
    assert.ok(surface);
    assert.equal(surface.props.borderWidth, undefined);
    assert.equal(surface.props.backgroundColor, undefined);
    const content = Children.toArray(surface.props.children);
    assert.equal(content.length, 1);
    const [heading] = content;
    assert.ok(isValidElement<Props>(heading));
    const [icon, name] = Children.toArray(heading.props.children);
    assert.ok(isValidElement<Props>(icon) && isValidElement<Props>(name));
    assert.equal(icon.type, chakra.Icon);
    assert.equal(icon.props["aria-label"], recurrenceLabels[chore.recurrence_type]);
    assert.equal(name.props.children, chore.chore.name);
    assert.ok(!nodes.some((node) => node.type === chakra.IconButton));
  }
});

test("completing a card uses its occurrence ID and displayed date, not its due date or today", async () => {
  const chore = item("rescheduled", "2026-12-07");
  chore.due_date = "2026-12-08";
  chore.is_expired = true;
  chore.is_vacation = true;
  let resolve!: (result: string) => void;
  const card = mountCard(chore, new Promise<string>((done) => { resolve = done; }));
  assert.equal(card.button()?.props.disabled, false);
  const completion = card.complete();
  assert.deepEqual(card.calls, [["rescheduled", "2026-12-07"]]);
  assert.equal(card.button()?.props.disabled, true);
  assert.equal(card.button()?.props.loading, true);
  assert.equal(card.skipButton()?.props.disabled, true);
  assert.equal(card.completed(), 0);
  resolve(chore.id);
  await completion;
  assert.equal(card.completed(), 1);
  assert.equal(card.notifications[0]?.type, "success");
  assert.equal(card.button()?.props.disabled, false);
});

for (const failure of ["database", "network"]) {
  test(`${failure} completion errors notify without refreshing and allow retry`, async () => {
    const card = mountCard(
      item("failed", "2026-12-10"),
      failure === "database" ? Promise.resolve("ERROR") : Promise.reject(new Error("offline")),
    );
    await card.complete();
    assert.equal(card.completed(), 0);
    assert.equal(card.notifications[0]?.type, "error");
    assert.match(card.notifications[0]?.title ?? "", /Couldn't complete chore/);
    assert.equal(card.button()?.props.disabled, false);
    assert.equal(card.button()?.props.loading, false);
    await card.complete();
    assert.equal(card.calls.length, 2);
  });
}

test("completed cards offer completion actions, skipped cards have no button, and future cards offer a date picker", () => {
  const completed = mountCard(completedItem("completed"));
  assert.equal(completed.button()?.props["aria-label"], "Completion actions for Chore completed");
  assert.ok(completed.picker());
  const skipped = { ...item("skipped", "2026-12-10"), status: "SKIPPED" as const };
  assert.equal(mountCard(skipped).button(), undefined);
  const future = mountCard(item("future", "2026-12-11"));
  assert.equal(future.button()?.props.disabled, false);
  assert.match(String(future.button()?.props.title), /completion date/);
  assert.ok(future.picker());
  assert.equal(mountCard(item("today", "2026-12-10")).button()?.props.disabled, false);
});

test("completed chores prefill their completion date and cancellation does not mutate them", () => {
  const card = mountCard(completedItem("completed"));
  card.open();
  const value = card.picker()?.props.value;
  assert.ok(Array.isArray(value));
  assert.equal(String(value[0]), "2026-12-09");
  card.select("2026-12-08");
  assert.equal(card.dateUpdates.length, 0);
  card.cancel();
  assert.equal(card.picker()?.props.open, false);
  assert.equal(card.undoCalls.length, 0);
  assert.equal(card.dateUpdates.length, 0);
  card.open();
  const reset = card.picker()?.props.value;
  assert.ok(Array.isArray(reset));
  assert.equal(String(reset[0]), "2026-12-09");
});

test("changing a completed chore's date uses the occurrence ID and refreshes after saving", async () => {
  const card = mountCard(completedItem("completed"));
  card.open();
  card.select("2026-12-08");
  await card.confirm();
  assert.deepEqual(card.dateUpdates, [["completed", "2026-12-08"]]);
  assert.equal(card.calls.length, 0);
  assert.equal(card.undoCalls.length, 0);
  assert.equal(card.completed(), 1);
  assert.equal(card.picker()?.props.open, false);
  assert.equal(card.notifications.at(-1)?.type, "success");
});

test("undoing a completion uses the occurrence ID and refreshes without saving a date", async () => {
  const card = mountCard(completedItem("completed"));
  card.open();
  await card.undo();
  assert.deepEqual(card.undoCalls, [["completed"]]);
  assert.equal(card.calls.length, 0);
  assert.equal(card.dateUpdates.length, 0);
  assert.equal(card.completed(), 1);
  assert.equal(card.picker()?.props.open, false);
  assert.equal(card.notifications.at(-1)?.type, "success");
});

test("completed chores reject future, empty and out-of-week dates", async () => {
  const card = mountCard(completedItem("completed"));
  card.open();
  assert.equal(String(card.picker()?.props.max), "2026-12-10");
  for (const date of ["2026-12-11", "", "2026-12-06"]) {
    card.select(date);
    assert.equal(card.action("Save date")?.props.disabled, true);
    await card.confirm();
    assert.equal(card.dateUpdates.length, 0);
    assert.equal(card.notifications.at(-1)?.type, "error");
  }
});

for (const operation of ["save", "undo"] as const) {
  for (const failure of ["database", "network"]) {
    test(`${operation} completion ${failure} errors preserve the popover and re-enable its actions`, async () => {
      let reject!: (error: Error) => void;
      let resolve!: (result: string) => void;
      const card = mountCard(completedItem("completed"), new Promise<string>((done, fail) => {
        resolve = done;
        reject = fail;
      }));
      card.open();
      card.select("2026-12-08");
      const pending = operation === "save" ? card.confirm() : card.undo();
      assert.equal(card.picker()?.props.disabled, true);
      for (const action of ["Save date", "Undo completion", "Cancel"]) {
        assert.equal(card.action(action)?.props.disabled, true);
      }
      card.dismiss();
      assert.equal(card.picker()?.props.open, true);
      if (failure === "database") resolve("ERROR");
      else reject(new Error("offline"));
      await pending;
      assert.equal(card.completed(), 0);
      assert.equal(card.picker()?.props.open, true);
      assert.equal(card.notifications.at(-1)?.type, "error");
      for (const action of ["Save date", "Undo completion", "Cancel"]) {
        assert.equal(card.action(action)?.props.disabled, false);
      }
      const value = card.picker()?.props.value;
      assert.ok(Array.isArray(value));
      assert.equal(String(value[0]), "2026-12-08");
    });
  }
}

test("future chore completion opens a calendar, waits for confirmation, and uses the selected past date", async () => {
  const card = mountCard(item("future", "2026-12-11"));
  card.open();
  assert.equal(card.picker()?.props.open, true);
  assert.equal(card.picker()?.props.closeOnSelect, false);
  assert.equal(String(card.picker()?.props.max), "2026-12-10");
  card.select("2026-12-08");
  assert.equal(card.calls.length, 0);
  assert.equal(card.picker()?.props.open, true);
  assert.equal(card.action("Confirm")?.props.disabled, false);
  await card.confirm();
  assert.deepEqual(card.calls, [["future", "2026-12-08"]]);
  assert.equal(card.completed(), 1);
  assert.equal(card.picker()?.props.open, false);
});

test("cancelling future completion does not save and reopening defaults to today", async () => {
  const card = mountCard(item("future", "2026-12-11"));
  card.open();
  card.select("2026-12-08");
  card.cancel();
  assert.equal(card.picker()?.props.open, false);
  assert.equal(card.calls.length, 0);
  card.open();
  await card.confirm();
  assert.deepEqual(card.calls, [["future", "2026-12-10"]]);
});

test("completion date validation rejects future dates, empty selections and dates outside a fixed chore's original week", async () => {
  const card = mountCard(item("future", "2026-12-11"));
  card.open();
  const isUnavailable = card.picker()?.props.isDateUnavailable;
  assert.ok(typeof isUnavailable === "function");
  assert.equal(isUnavailable(chakra.parseDate("2026-12-06")), true);
  assert.equal(isUnavailable(chakra.parseDate("2026-12-08")), false);
  for (const date of ["2026-12-11", "2026-12-06", ""]) {
    card.select(date);
    assert.equal(card.action("Confirm")?.props.disabled, true);
    await card.confirm();
    assert.equal(card.calls.length, 0);
    assert.equal(card.notifications.at(-1)?.type, "error");
  }
  const nextWeek = mountCard(item("next-week", "2026-12-14"));
  nextWeek.open();
  assert.equal(nextWeek.action("Confirm")?.props.disabled, true);
});

test("one-off and completion-based future chores can be completed in an earlier week", async () => {
  for (const type of ["ONE_OFF", "COMPLETION_BASED"] as const) {
    const chore = item(type, "2026-12-14");
    chore.recurrence_type = type;
    const card = mountCard(chore);
    card.open();
    card.select("2026-12-01");
    assert.equal(card.action("Confirm")?.props.disabled, false);
    await card.confirm();
    assert.deepEqual(card.calls, [[type, "2026-12-01"]]);
  }
});

test("the completion calendar cannot be dismissed while saving and stays open with its date after failure", async () => {
  let resolve!: (result: string) => void;
  const card = mountCard(item("future", "2026-12-11"), new Promise<string>((done) => { resolve = done; }));
  card.open();
  card.select("2026-12-09");
  const pending = card.confirm();
  assert.equal(card.picker()?.props.disabled, true);
  assert.equal(card.action("Confirm")?.props.disabled, true);
  assert.equal(card.action("Cancel")?.props.disabled, true);
  card.dismiss();
  assert.equal(card.picker()?.props.open, true);
  resolve("ERROR");
  await pending;
  assert.equal(card.picker()?.props.open, true);
  assert.equal(card.completed(), 0);
  assert.equal(card.action("Confirm")?.props.disabled, false);
  assert.equal(card.notifications.at(-1)?.type, "error");
  const value = card.picker()?.props.value;
  assert.ok(Array.isArray(value));
  assert.equal(String(value[0]), "2026-12-09");
});

test("a successful card completion refetches the selected week and displays its updated occurrences", async () => {
  const pending = item("completed", "2026-12-10");
  const completed = { ...pending, status: "COMPLETED" as const, completed_date: "2026-12-10" };
  const successor = item("successor", "2026-12-11");
  const page = mount([
    Promise.resolve(week([pending])),
    Promise.resolve(week([completed, successor])),
  ]);
  page.render();
  await Promise.resolve();
  const card = elements(page.render()).find((element) => "onCompleted" in element.props);
  assert.ok(card);
  assert.ok(typeof card.props.onCompleted === "function");
  card.props.onCompleted();
  const refreshing = page.render();
  assert.ok(elements(refreshing).some((element) => element.type === page.Spinner));
  const retainedCard = elements(refreshing).find((element) => "onCompleted" in element.props);
  assert.ok(retainedCard);
  assert.equal(retainedCard.key, card.key);
  assert.equal(retainedCard.props.item, card.props.item);
  assert.equal(retainedCard.props.disabled, true);
  assert.ok(page.html(refreshing).includes("Chore completed"));
  await Promise.resolve();
  const html = page.html();
  assert.ok(html.includes("Completed"));
  assert.ok(html.includes("Chore successor"));
  assert.deepEqual(page.requests, ["2026-12-07", "2026-12-07"]);
});

test("calendar refresh keeps the content with only a spinner in the week bar until new data arrives", async () => {
  let resolve!: (result: Result) => void;
  const page = mount([
    Promise.resolve(week([item("retained", "2026-12-07")])),
    new Promise<Result>((done) => { resolve = done; }),
  ]);
  page.render();
  await Promise.resolve();
  page.refresh();
  const refreshing = page.render();
  assert.ok(isValidElement<Props>(refreshing));
  const header = Children.toArray(refreshing.props.children)[0];
  assert.ok(elements(header).some((element) => element.type === page.Spinner));
  const spinner = elements(header).find((element) => element.type === page.Spinner);
  assert.equal(spinner?.props["aria-label"], "Loading chores");
  const region = elements(refreshing).find((element) => element.props.role === "region");
  assert.ok(region);
  assert.equal(region.props["aria-busy"], true);
  assert.ok(!elements(region).some((element) => element.type === page.Spinner));
  assert.ok(page.html(region).includes("Chore retained"));
  const buttons = page.html(region).match(/<button\b[^>]*>/g) ?? [];
  assert.ok(buttons.length > 0);
  assert.ok(buttons.every((button) => button.includes("disabled")));
  resolve(week([item("replacement", "2026-12-07")]));
  await Promise.resolve();
  assert.ok(!page.html().includes("Chore retained"));
  assert.ok(page.html().includes("Chore replacement"));
  assert.ok(!elements(page.render()).some((element) => element.type === page.Spinner));
  const replacement = elements(page.render()).find((element) => "onCompleted" in element.props);
  assert.equal(replacement?.props.disabled, false);
});

for (const failure of ["database", "network"]) {
  test(`${failure} refresh failures preserve cards with a warning and retain them during retry`, async () => {
    let resolve!: (result: Result) => void;
    let reject!: (error: Error) => void;
    const page = mount([
      Promise.resolve(week([item("stale", "2026-12-07")])),
      new Promise<Result>((done, fail) => { resolve = done; reject = fail; }),
      Promise.resolve(week([item("fresh", "2026-12-07")])),
    ]);
    page.render();
    await Promise.resolve();
    page.refresh();
    page.render();
    if (failure === "database") resolve("ERROR");
    else reject(new Error("offline"));
    await Promise.resolve();
    assert.ok(page.html().includes("Chore stale"));
    const message = elements(page.render()).find((element) => element.type === page.Message);
    assert.ok(message);
    assert.match(String(message.props.children), /out of date/);
    assert.ok(!elements(page.render()).some((element) => element.type === page.Spinner));
    const staleCard = elements(page.render()).find((element) => "onCompleted" in element.props);
    assert.equal(staleCard?.props.disabled, true);
    page.retry();
    const retrying = page.render();
    assert.ok(page.html(retrying).includes("Chore stale"));
    assert.ok(elements(retrying).some((element) => element.type === page.Spinner));
    await Promise.resolve();
    assert.ok(page.html().includes("Chore fresh"));
    assert.ok(!page.html().includes("Chore stale"));
    assert.ok(!elements(page.render()).some((element) => element.type === page.Message));
  });
}

test("returning to a loaded week shows its retained data and spinner while ignoring the abandoned week's response", async () => {
  let resolveOther!: (result: Result) => void;
  const page = mount([
    Promise.resolve(week([item("original", "2026-12-07")])),
    new Promise<Result>((done) => { resolveOther = done; }),
    Promise.resolve(week([item("returned", "2026-12-07")])),
  ]);
  page.render();
  await Promise.resolve();
  page.navigate("2026-12-14");
  page.render();
  page.navigate("2026-12-07");
  const returning = page.render();
  assert.ok(page.html(returning).includes("Chore original"));
  assert.ok(elements(returning).some((element) => element.type === page.Spinner));
  await Promise.resolve();
  resolveOther(week([item("abandoned", "2026-12-14")]));
  await Promise.resolve();
  assert.ok(page.html().includes("Chore returned"));
  assert.ok(!page.html().includes("Chore abandoned"));
  assert.ok(!elements(page.render()).some((element) => element.type === page.Spinner));
});

test("skip requires confirmation and cancelling does not call the API", () => {
  const card = mountCard(item("confirm-skip", "2026-12-10"));
  assert.equal(card.skipButton()?.props.onClick, undefined);
  card.openSkip();
  assert.equal(card.skipPopover()?.props.open, true);
  assert.equal(card.skipCalls.length, 0);
  assert.ok(card.skipAction("Skip chore"));
  card.cancelSkip();
  assert.equal(card.skipPopover()?.props.open, false);
  assert.equal(card.skipCalls.length, 0);
  assert.equal(card.completed(), 0);
});

for (const type of ["FIXED", "COMPLETION_BASED"] as const) {
  test(`skipping a pending ${type} occurrence uses its ID and refreshes the week`, async () => {
    const chore = item("skip-occurrence", type === "FIXED" ? "2026-12-07" : "2026-12-14");
    chore.recurrence_type = type;
    let resolve!: (result: string) => void;
    const card = mountCard(chore, new Promise<string>((done) => { resolve = done; }));
    assert.equal(card.skipButton()?.props.disabled, false);
    card.openSkip();
    const pending = card.skip();
    assert.deepEqual(card.skipCalls, [["skip-occurrence"]]);
    assert.equal(card.skipButton()?.props.loading, true);
    assert.equal(card.skipButton()?.props.disabled, true);
    assert.equal(card.button()?.props.disabled, true);
    assert.equal(card.skipAction("Skip chore")?.props.disabled, true);
    assert.equal(card.skipAction("Cancel")?.props.disabled, true);
    assert.equal(card.skipPopover()?.props.closeOnEscape, false);
    card.dismissSkip();
    assert.equal(card.skipPopover()?.props.open, true);
    assert.equal(card.completed(), 0);
    resolve(chore.id);
    await pending;
    assert.equal(card.completed(), 1);
    assert.equal(card.notifications.at(-1)?.type, "success");
    assert.equal(card.calls.length + card.undoCalls.length + card.dateUpdates.length, 0);
    assert.equal(card.skipButton()?.props.loading, false);
    assert.equal(card.skipPopover()?.props.open, false);
  });
}

test("one-off and resolved chores do not offer skip", () => {
  const oneOff = item("one-off", "2026-12-10");
  oneOff.recurrence_type = "ONE_OFF";
  assert.equal(mountCard(oneOff).skipButton(), undefined);
  for (const status of ["COMPLETED", "SKIPPED"] as const) {
    const chore = { ...item(status, "2026-12-10"), status };
    assert.equal(mountCard(chore).skipButton(), undefined);
  }
});

for (const failure of ["database", "network"]) {
  test(`${failure} skip errors notify without refreshing and allow retry`, async () => {
    const card = mountCard(
      item("skip-failed", "2026-12-10"),
      failure === "database" ? Promise.resolve("ERROR") : Promise.reject(new Error("offline")),
    );
    card.openSkip();
    await card.skip();
    assert.equal(card.completed(), 0);
    assert.equal(card.notifications.at(-1)?.type, "error");
    assert.match(card.notifications.at(-1)?.title ?? "", /Couldn't skip chore/);
    assert.equal(card.skipButton()?.props.disabled, false);
    assert.equal(card.button()?.props.disabled, false);
    assert.equal(card.skipPopover()?.props.open, true);
    assert.equal(card.skipAction("Skip chore")?.props.disabled, false);
    await card.skip();
    assert.equal(card.skipCalls.length, 2);
  });
}

for (const type of ["FIXED", "COMPLETION_BASED"] as const) {
  test(`undoing skip for a ${type} chore uses the occurrence ID and refreshes the week`, async () => {
    const chore = { ...item("undo-skip-occurrence", "2026-12-10"), status: "SKIPPED" as const, recurrence_type: type };
    let resolve!: (result: string) => void;
    const card = mountCard(chore, new Promise<string>((done) => { resolve = done; }));
    assert.ok(card.undoSkipButton());
    card.openSkip();
    assert.equal(card.undoSkipCalls.length, 0);
    const pending = card.undoSkip();
    assert.deepEqual(card.undoSkipCalls, [["undo-skip-occurrence"]]);
    assert.equal(card.undoSkipButton()?.props.disabled, true);
    assert.equal(card.undoSkipButton()?.props.loading, true);
    assert.equal(card.skipAction("Undo skip")?.props.disabled, true);
    assert.equal(card.skipAction("Cancel")?.props.disabled, true);
    card.dismissSkip();
    assert.equal(card.skipPopover()?.props.open, true);
    assert.equal(card.completed(), 0);
    resolve(chore.id);
    await pending;
    assert.equal(card.completed(), 1);
    assert.equal(card.notifications.at(-1)?.type, "success");
    assert.equal(card.skipCalls.length + card.calls.length + card.undoCalls.length + card.dateUpdates.length, 0);
    assert.equal(card.undoSkipButton()?.props.loading, false);
    assert.equal(card.skipPopover()?.props.open, false);
  });
}

test("undo skip is only available for skipped recurring chores", () => {
  for (const status of ["PENDING", "COMPLETED"] as const) {
    const chore = { ...item(status, "2026-12-10"), status };
    assert.equal(mountCard(chore).undoSkipButton(), undefined);
  }
  const oneOff = { ...item("one-off", "2026-12-10"), recurrence_type: "ONE_OFF" as const, status: "SKIPPED" as const };
  assert.equal(mountCard(oneOff).undoSkipButton(), undefined);
});

for (const failure of ["database", "network"]) {
  test(`${failure} undo-skip errors notify without refreshing and allow retry`, async () => {
    const chore = { ...item("undo-skip-failed", "2026-12-10"), status: "SKIPPED" as const };
    const card = mountCard(chore, failure === "database" ? Promise.resolve("ERROR") : Promise.reject(new Error("offline")));
    card.openSkip();
    await card.undoSkip();
    assert.equal(card.completed(), 0);
    assert.equal(card.notifications.at(-1)?.type, "error");
    assert.match(card.notifications.at(-1)?.title ?? "", /Couldn't undo skip/);
    assert.equal(card.undoSkipButton()?.props.disabled, false);
    assert.equal(card.skipPopover()?.props.open, true);
    assert.equal(card.skipAction("Undo skip")?.props.disabled, false);
    await card.undoSkip();
    assert.equal(card.undoSkipCalls.length, 2);
  });
}

test("undo skip requires confirmation and cancelling leaves the chore skipped", () => {
  const chore = { ...item("cancel-undo-skip", "2026-12-10"), status: "SKIPPED" as const };
  const card = mountCard(chore);
  assert.equal(card.undoSkipButton()?.props.onClick, undefined);
  card.openSkip();
  assert.equal(card.skipPopover()?.props.open, true);
  assert.equal(card.undoSkipCalls.length, 0);
  assert.ok(card.skipAction("Undo skip"));
  card.cancelSkip();
  assert.equal(card.skipPopover()?.props.open, false);
  assert.equal(card.undoSkipCalls.length, 0);
  assert.equal(card.completed(), 0);
});
