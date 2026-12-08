import { useContext, useEffect, useState } from "react";
import { Heading } from "@chakra-ui/react";
import { isAllowedUser } from "@/access";
import { FullPageSpinner } from "@/components/FullPageSpinner";
import { Message } from "@/components/Message";
import { UserContext, type FetchResultWithData } from "@/types";
import { DashboardWidgets } from "./DashboardWidgets";
import { getDashboard } from "./server";
import type { Dashboard } from "./types";
import { NarrowCenteredPage } from "@/components/NarrowCenteredPage";

export const DashboardPage = () => {
  const userContext = useContext(UserContext);
  const canViewDashboard = isAllowedUser(userContext?.user);
  const [dashboard, setDashboard] =
    useState<FetchResultWithData<Dashboard> | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    if (!canViewDashboard) return;
    let active = true;
    getDashboard().then(
      (result) => {
        if (active) setDashboard(result);
      },
      () => {
        if (active) setDashboard("ERROR");
      },
    );
    return () => {
      active = false;
    };
  }, [canViewDashboard, loadAttempt]);

  if (!canViewDashboard) {
    return (
      <NarrowCenteredPage>
        <img
          src="https://media3.giphy.com/media/v1.Y2lkPTc5MGI3NjExNW82Z3dvbWRtN2NkZm90ZnR3bmlnNG91eGtjMWZnanowdjJtNjE2ZSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/lkzQSklzkfqUzSd4j3/giphy.gif"
          alt="Under Construction"
        />
        <Heading>Vent'a, vaktmesteren jobber med saken...</Heading>
      </NarrowCenteredPage>
    );
  }

  if (dashboard === null) {
    return <FullPageSpinner />;
  }

  if (dashboard === "ERROR") {
    return (
      <Message
        type="error"
        onRetry={() => {
          setDashboard(null);
          setLoadAttempt((attempt) => attempt + 1);
        }}
      >
        Couldn't load dashboard. Please try again.
      </Message>
    );
  }

  return <DashboardWidgets dashboard={dashboard} />;
};
