import { Button, DatePicker, Heading, HStack, parseDate, Portal, Text, type DateValue } from "@chakra-ui/react";
import moment, { type Moment } from "moment";
import { useState } from "react";
import { LuCalendarDays } from "react-icons/lu";

interface WeekPickerProps {
  weekStart: Moment;
  onWeekChange: (weekStart: Moment) => void;
}

export const WeekPicker = ({ weekStart, onWeekChange }: WeekPickerProps) => {
  const [open, setOpen] = useState(false);
  const [focusedValue, setFocusedValue] = useState(() => parseDate(weekStart.format("YYYY-MM-DD")));
  const selectedDate = weekStart.format("YYYY-MM-DD");

  const selectWeek = (date: DateValue) => {
    onWeekChange(moment(date.toString(), "YYYY-MM-DD").startOf("isoWeek"));
    setOpen(false);
  };

  return (
    <DatePicker.Root
      width="max-content"
      flexShrink="0"
      open={open}
      onOpenChange={({ open }) => {
        if (open) setFocusedValue(parseDate(selectedDate));
        setOpen(open);
      }}
      value={[parseDate(selectedDate)]}
      focusedValue={focusedValue}
      onFocusChange={({ focusedValue }) => setFocusedValue(focusedValue)}
      onValueChange={({ value }) => {
        if (value[0]) selectWeek(value[0]);
      }}
      startOfWeek={1}
      locale="en-GB"
      showWeekNumbers
      outsideDaySelectable
      positioning={{ placement: "bottom" }}
      lazyMount
      unmountOnExit
    >
      <DatePicker.Control>
        <DatePicker.Trigger asChild width="auto" height="8">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            minW="max-content"
            borderRadius="md"
            title="Select week"
            aria-label={`Select week, current week ${weekStart.isoWeek()} of ${weekStart.isoWeekYear()}`}
          >
            <HStack as="span" gap="2" aria-live="polite" aria-atomic="true">
              <HStack as="span" gap="2">
                <Heading as="span" role="heading" aria-level={2} fontSize="lg">
                  Week {weekStart.isoWeek()}
                </Heading>
                <LuCalendarDays aria-hidden="true" />
              </HStack>
              <Text as="span" fontSize="sm" color="fg.muted">{weekStart.isoWeekYear()}</Text>
            </HStack>
          </Button>
        </DatePicker.Trigger>
      </DatePicker.Control>
      <Portal>
        <DatePicker.Positioner>
          <DatePicker.Content aria-label="Select a week">
            <DatePicker.View view="day">
              <DatePicker.Header />
              <DatePicker.Context>
                {(calendar) => (
                  <DatePicker.Table>
                    <DatePicker.TableHead>
                      <DatePicker.TableRow>
                        <DatePicker.WeekNumberHeaderCell>Wk</DatePicker.WeekNumberHeaderCell>
                        {calendar.weekDays.map((day, index) => (
                          <DatePicker.TableHeader key={index}>{day.narrow}</DatePicker.TableHeader>
                        ))}
                      </DatePicker.TableRow>
                    </DatePicker.TableHead>
                    <DatePicker.TableBody>
                      {calendar.weeks.map((week, weekIndex) => {
                        const start = moment(week[0].toString(), "YYYY-MM-DD");
                        const isSelected = week[0].toString() === selectedDate;
                        return (
                          <DatePicker.TableRow key={weekIndex} backgroundColor={isSelected ? "colorPalette.subtle" : undefined}>
                            <DatePicker.WeekNumberCell weekIndex={weekIndex} week={week}>
                              <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                aria-label={`Select week ${start.isoWeek()} of ${start.isoWeekYear()}`}
                                aria-pressed={isSelected}
                                onClick={() => selectWeek(week[0])}
                              >
                                {start.isoWeek()}
                              </Button>
                            </DatePicker.WeekNumberCell>
                            {week.map((day) => (
                              <DatePicker.TableCell key={day.toString()} value={day}>
                                <DatePicker.TableCellTrigger>{day.day}</DatePicker.TableCellTrigger>
                              </DatePicker.TableCell>
                            ))}
                          </DatePicker.TableRow>
                        );
                      })}
                    </DatePicker.TableBody>
                  </DatePicker.Table>
                )}
              </DatePicker.Context>
            </DatePicker.View>
            <DatePicker.View view="month">
              <DatePicker.Header />
              <DatePicker.MonthTable />
            </DatePicker.View>
            <DatePicker.View view="year">
              <DatePicker.Header />
              <DatePicker.YearTable />
            </DatePicker.View>
          </DatePicker.Content>
        </DatePicker.Positioner>
      </Portal>
    </DatePicker.Root>
  );
};
