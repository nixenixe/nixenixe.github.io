import { useContext, useEffect, useState } from "react";
import { isAllowedUser } from "@/access";
import { FullPageSpinner } from "@/components/FullPageSpinner";
import { Message } from "@/components/Message";
import { UserContext, type FetchResultWithData } from "@/types";
import { DashboardWidgets } from "./DashboardWidgets";
import { getDashboard } from "./server";
import type { Dashboard } from "./types";

export const DashboardPage = () => {
  const userContext = useContext(UserContext);
  const canViewDashboard = isAllowedUser(userContext?.user);
  const [dashboard, setDashboard] = useState<FetchResultWithData<Dashboard> | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    if (!canViewDashboard) return;
    let active = true;
    getDashboard().then(
      (result) => { if (active) setDashboard(result); },
      () => { if (active) setDashboard("ERROR"); },
    );
    return () => { active = false; };
  }, [canViewDashboard, loadAttempt]);

  if (!canViewDashboard) {
    return <Message type="info">Website under construction</Message>;
  }

  if (dashboard === null) {
    return <FullPageSpinner />;
  }

  if (dashboard === "ERROR") {
    return <Message type="error" onRetry={() => {
      setDashboard(null);
      setLoadAttempt((attempt) => attempt + 1);
    }}>Couldn't load dashboard. Please try again.</Message>;
  }

  return <DashboardWidgets dashboard={dashboard} />;
};
