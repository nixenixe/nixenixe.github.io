import type { UserInfo } from "./User.context";

export function isAllowedUser(user: UserInfo | null | "ERROR" | undefined): user is UserInfo {
  const allowedUserId = import.meta.env.VITE_TODOIST_ALLOWED_USER_ID;
  return !!allowedUserId && !!user && user !== "ERROR" && user.id === allowedUserId;
}
