import { HStack, IconButton } from "@chakra-ui/react";
import moment, { type Moment } from "moment";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { WeekPicker } from "./WeekPicker";
import { PiArrowBendRightDownBold } from "react-icons/pi";

interface WeekNavigationProps {
  weekStart: Moment;
  onWeekChange: (weekStart: Moment) => void;
}

export const WeekNavigation = ({
  weekStart,
  onWeekChange,
}: WeekNavigationProps) => (
  <HStack justifyContent="center" gap="3" wrap="wrap">
    <IconButton
      type="button"
      aria-label="Previous week"
      title="Previous week"
      variant="ghost"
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
      variant="ghost"
      size="sm"
      onClick={() => onWeekChange(weekStart.clone().add(1, "week"))}
    >
      <LuChevronRight aria-hidden="true" />
    </IconButton>
    <IconButton
      type="button"
      variant="ghost"
      size="sm"
      disabled={weekStart.isSame(moment(), "isoWeek")}
      onClick={() => onWeekChange(moment().startOf("isoWeek"))}
    >
      <PiArrowBendRightDownBold aria-hidden="true" />
    </IconButton>
  </HStack>
);
