import { createContext, useState, useEffect, useContext, useRef } from "react";
import { getFavorites, removeFavorite, saveFavorite } from "./utils";
import { UserContext, type FetchResult, type FetchResultWithData } from "@/types";
import { toaster } from "@/components/ui/toaster-store";
import { FullPageSpinner } from "@/components/FullPageSpinner";
import { Message } from "@/components/Message";

interface JavaZoneContextType {
  favorites: string[];
  toggleFavorite: (sessionId: string) => Promise<FetchResult>;
  isFavorite: (sessionId: string) => boolean;
  isFavoritePending: (sessionId: string) => boolean;
}

const JavaZoneContext = createContext<JavaZoneContextType>({
  favorites: [],
  toggleFavorite: () => Promise.resolve("ERROR"),
  isFavorite: () => false,
  isFavoritePending: () => false,
});

const JavaZoneContextProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const userContext = useContext(UserContext);
  const isLoggedIn = Boolean(
    userContext && userContext.user && userContext.user !== "ERROR",
  );
  const [favorites, setFavorites] = useState<FetchResultWithData<string[]> | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const inFlight = useRef(new Map<string, Promise<FetchResult>>());
  const generation = useRef(0);

  useEffect(() => {
    const requestId = ++generation.current;
    const pending = inFlight.current;
    getFavorites(isLoggedIn).catch(() => "ERROR" as const).then((result) => {
      if (requestId === generation.current) setFavorites(result);
    });
    return () => {
      generation.current += 1;
      pending.clear();
    };
  }, [isLoggedIn, loadAttempt]);

  if (favorites === null) return <FullPageSpinner />;
  if (favorites === "ERROR") {
    return <Message type="error" onRetry={() => {
      setFavorites(null);
      setLoadAttempt((attempt) => attempt + 1);
    }}>Couldn't load favorites.</Message>;
  }

  const toggleFavorite = (sessionId: string): Promise<FetchResult> => {
    const existing = inFlight.current.get(sessionId);
    if (existing) return existing;

    const wasFavorite = favorites.includes(sessionId);
    const requestId = generation.current;
    const request = (async (): Promise<FetchResult> => {
      try {
        const result = await (wasFavorite
          ? removeFavorite(sessionId, isLoggedIn)
          : saveFavorite(sessionId, isLoggedIn)).catch(() => "ERROR" as const);
        if (requestId !== generation.current) return result;
        if (result === "ERROR") {
          toaster.create({
            description: wasFavorite ? "Couldn't remove favorite" : "Couldn't save favorite",
            type: "error",
            closable: true,
          });
          return result;
        }
        setFavorites((current) => {
          if (current === null || current === "ERROR") return current;
          return wasFavorite
            ? current.filter((id) => id !== sessionId)
            : [...current, sessionId];
        });
        return result;
      } finally {
        if (requestId === generation.current) {
          inFlight.current.delete(sessionId);
          setPendingIds((current) => current.filter((id) => id !== sessionId));
        }
      }
    })();
    inFlight.current.set(sessionId, request);
    setPendingIds((current) => [...current, sessionId]);
    return request;
  };

  return (
    <JavaZoneContext.Provider value={{
      favorites,
      toggleFavorite,
      isFavorite: (sessionId) => favorites.includes(sessionId),
      isFavoritePending: (sessionId) => pendingIds.includes(sessionId),
    }}>
      {children}
    </JavaZoneContext.Provider>
  );
};

export { JavaZoneContextProvider, JavaZoneContext };
