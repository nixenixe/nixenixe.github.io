import { LuCalendarSync, LuSquareCheck, LuTimerReset } from "react-icons/lu";


export const recurrenceIcons = {
  FIXED: LuCalendarSync,
  COMPLETION_BASED: LuTimerReset,
  ONE_OFF: LuSquareCheck,
};

export const recurrencePalettes = {
  FIXED: "blue",
  COMPLETION_BASED: "teal",
  ONE_OFF: "purple",
} as const;
