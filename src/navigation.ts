import type { IconType } from "react-icons";
import { LuDumbbell, LuHouse, LuListChecks, LuPackage, LuSprayCan, LuUtensils } from "react-icons/lu";
import { matchPath } from "react-router-dom";
import { canAccess, type AccessPolicy, type AccessUser } from "./access";
import { routes } from "./routes";

interface MenuDefinition {
  enabled: boolean;
  label: string;
  icon: IconType;
  to: string;
}

export interface SceneDefinition extends AccessPolicy {
  path: string;
  defaultPath?: string;
  menu?: MenuDefinition;
  children?: ReadonlyArray<AccessPolicy & { path: string }>;
}

export const sceneConfig = {
  todo: {
    path: routes.TODO, enabled: true, access: "allowed-user",
    menu: { enabled: true, label: "To-do", icon: LuListChecks, to: routes.TODO },
  },
  chores: {
    path: routes.CHORES.ROOT, enabled: true, access: "allowed-user",
    defaultPath: routes.CHORES.CALENDAR,
    menu: { enabled: true, label: "Chores", icon: LuSprayCan, to: routes.CHORES.CALENDAR },
    children: [
      { path: routes.CHORES.CALENDAR, enabled: true, access: "allowed-user" },
      { path: routes.CHORES.LIST, enabled: true, access: "allowed-user" },
      { path: routes.CHORES.STATISTICS, enabled: true, access: "allowed-user" },
    ],
  },
  javaZone: {
    path: routes.JAVAZONE.ROOT, enabled: false, access: "public",
    defaultPath: routes.JAVAZONE.PROGRAM,
    menu: { enabled: true, label: "JavaZone", icon: LuPackage, to: routes.JAVAZONE.PROGRAM },
    children: [
      { path: routes.JAVAZONE.PROGRAM, enabled: true, access: "public" },
      { path: routes.JAVAZONE.FAVORITES, enabled: true, access: "public" },
      { path: routes.JAVAZONE.CALENDAR, enabled: true, access: "public" },
    ],
  },
  products: {
    path: routes.PRODUCTS, enabled: true, access: "allowed-user",
    menu: { enabled: true, label: "Products", icon: LuPackage, to: routes.PRODUCTS },
  },
  workouts: {
    path: routes.WORKOUTS, enabled: true, access: "allowed-user",
    menu: { enabled: true, label: "Workouts", icon: LuDumbbell, to: routes.WORKOUTS },
  },
  meals: {
    path: routes.MEALS.ROOT, enabled: true, access: "allowed-user",
    defaultPath: routes.MEALS.PLANNER,
    menu: { enabled: true, label: "Meals", icon: LuUtensils, to: routes.MEALS.PLANNER },
    children: [
      { path: routes.MEALS.PLANNER, enabled: true, access: "allowed-user" },
      { path: routes.MEALS.RECIPES, enabled: true, access: "allowed-user" },
    ],
  },
  profile: { path: routes.PROFILE, enabled: true, access: "signed-in" },
  login: { path: routes.LOGIN, enabled: true, access: "public" },
  signup: { path: routes.SIGNUP, enabled: true, access: "public" },
  signupSuccess: { path: routes.SIGNUP_SUCCESS, enabled: true, access: "public" },
  forgotPassword: { path: routes.FORGOT_PASSWORD, enabled: true, access: "public" },
  resetPassword: { path: routes.RESET_PASSWORD, enabled: true, access: "public" },
  emailConfirmation: { path: routes.EMAIL_CONFIRMATION, enabled: true, access: "public" },
} satisfies Record<string, SceneDefinition>;

export function canAccessScene(scene: SceneDefinition, user: AccessUser, pathname = scene.path): boolean {
  if (!canAccess(scene, user)) return false;
  const child = scene.children?.find(({ path }) => matchPath(path, pathname));
  return !child || canAccess(child, user);
}

export function getVisibleMenuItems(user: AccessUser) {
  return [
    { label: "Home", icon: LuHouse, path: routes.HOME, match: routes.HOME },
    ...Object.values(sceneConfig).flatMap((scene: SceneDefinition) => {
      const menu = scene.menu;
      if (!menu?.enabled || !canAccessScene(scene, user, menu.to)) return [];
      return [{ ...menu, path: menu.to, match: scene.path }];
    }),
  ];
}
