import type { Session } from './type';
import type { FetchResultWithData } from '@/types';
import { fetchProgram } from './server';
import { useState, useEffect } from 'react';
import { Message } from '@/components/Message';
import { FullPageSpinner } from '@/components/FullPageSpinner';
import { JavaZonePage } from './JavaZonePage';

export const JavaZone = () => {
  const [sessions, setSessions] = useState<FetchResultWithData<Session[]> | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchProgram().then(
      (result) => { if (active) setSessions(result); },
      () => { if (active) setSessions("ERROR"); },
    );
    return () => { active = false; };
  }, [loadAttempt]);

  if (sessions === null) {
    return <FullPageSpinner />;
  }

  if (sessions === "ERROR") {
    return <Message type="error" onRetry={() => {
      setSessions(null);
      setLoadAttempt((attempt) => attempt + 1);
    }}>Couldn't load sessions.</Message>;
  }

  return (
    <JavaZonePage sessions={sessions} />
  );
};