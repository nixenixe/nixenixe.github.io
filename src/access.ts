import type { UserInfo } from "./User.context";

export type AccessUser = UserInfo | null | "ERROR" | undefined;
export type AccessLevel = "public" | "signed-in" | "allowed-user";

export interface AccessPolicy {
  enabled: boolean;
  access: AccessLevel;
}

export function isAllowedUser(user: AccessUser): user is UserInfo {
  const allowedUserId = import.meta.env.VITE_TODOIST_ALLOWED_USER_ID;
  return !!allowedUserId && !!user && user !== "ERROR" && user.id === allowedUserId;
}

export function canAccess(policy: AccessPolicy, user: AccessUser): boolean {
  if (!policy.enabled) return false;
  switch (policy.access) {
    case "public":
      return true;
    case "signed-in":
      return !!user && user !== "ERROR";
    case "allowed-user":
      return isAllowedUser(user);
  }
}
