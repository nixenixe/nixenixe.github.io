import { Box, Tabs } from "@chakra-ui/react";
import { useMatch, useNavigate } from "react-router-dom";
import { IoIosHeart, IoIosListBox } from "react-icons/io";
import { IoCalendar } from "react-icons/io5";
import { PageHeader } from "@/components/PageHeader";
import { routes } from "@/routes";
import { JavaZoneRouter } from "./JavaZoneRouter";
import type { Session } from "./type";
import { JavaZoneContextProvider } from "./JavaZoneContext";

interface JavaZonePageProps {
  sessions: Session[];
}

export const JavaZonePage = ({ sessions }: JavaZonePageProps) => {
  const navigate = useNavigate();
  const favoritesMatch = useMatch(routes.JAVAZONE.FAVORITES);
  const calendarMatch = useMatch(routes.JAVAZONE.CALENDAR);

  return (
    <JavaZoneContextProvider>
      <Box minW="0">
        <PageHeader title="JavaZone" />
        <Tabs.Root
          value={calendarMatch ? "calendar" : favoritesMatch ? "favorites" : "program"}
          onValueChange={({ value }) => navigate(
            value === "calendar" ? routes.JAVAZONE.CALENDAR
              : value === "favorites" ? routes.JAVAZONE.FAVORITES
                : routes.JAVAZONE.PROGRAM,
          )}
        >
          <Tabs.List overflowX="auto" marginBottom="6">
            <Tabs.Trigger value="program"><IoIosListBox aria-hidden="true" />Program</Tabs.Trigger>
            <Tabs.Trigger value="favorites"><IoIosHeart aria-hidden="true" />Favorites</Tabs.Trigger>
            <Tabs.Trigger value="calendar"><IoCalendar aria-hidden="true" />Calendar</Tabs.Trigger>
          </Tabs.List>
        </Tabs.Root>
        <JavaZoneRouter sessions={sessions} />
      </Box>
    </JavaZoneContextProvider>
  );
};
