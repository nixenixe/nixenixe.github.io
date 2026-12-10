import { Button, HStack, IconButton } from "@chakra-ui/react";
import moment, { type Moment } from "moment";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { WeekPicker } from "./WeekPicker";

interface WeekNavigationProps {
  weekStart: Moment;
  onWeekChange: (weekStart: Moment) => void;
}

export const WeekNavigation = ({ weekStart, onWeekChange }: WeekNavigationProps) => (
  <HStack justifyContent="center" gap="3" wrap="wrap">
    <IconButton
      type="button"
      aria-label="Previous week"
      title="Previous week"
      variant="outline"
      size="sm"
      onClick={() => onWeekChange(weekStart.clone().subtract(1, "week"))}
    >
      <LuChevronLeft aria-hidden="true" />
    </IconButton>
    <WeekPicker weekStart={weekStart} onWeekChange={onWeekChange} />
    <IconButton
      type="button"
      aria-label="Next week"
      title="Next week"
      variant="outline"
      size="sm"
      onClick={() => onWeekChange(weekStart.clone().add(1, "week"))}
    >
      <LuChevronRight aria-hidden="true" />
    </IconButton>
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={weekStart.isSame(moment(), "isoWeek")}
      onClick={() => onWeekChange(moment().startOf("isoWeek"))}
    >
      This week
    </Button>
  </HStack>
);
