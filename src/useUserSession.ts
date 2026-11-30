import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { getProfile } from "./server";
import { supabase } from "./supabaseClient";
import type { UserContextType } from "./User.context";

export function useUserSession() {
  const [user, setUser] = useState<UserContextType["user"]>(null);
  const [profile, setProfile] = useState<UserContextType["profile"]>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const active = useRef(false);
  const currentUserId = useRef<string | null>(null);
  const authRequestId = useRef(0);
  const profileRequestId = useRef(0);

  const updateUser = useCallback((nextUser: UserContextType["user"]) => {
    const nextUserId = nextUser && nextUser !== "ERROR" ? nextUser.id : null;
    if (currentUserId.current !== nextUserId) {
      currentUserId.current = nextUserId;
      profileRequestId.current += 1;
      setProfile(null);
    }
    setUser(nextUser);
  }, []);

  const getUserInfo = useCallback(async () => {
    const requestId = ++authRequestId.current;
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error && !isAuthSessionMissingError(error)) {
        throw error;
      }
      if (active.current && requestId === authRequestId.current) {
        const authUser = data.user;
        updateUser(authUser ? { id: authUser.id, email: authUser.email ?? "" } : null);
      }
    } catch (error) {
      if (active.current && requestId === authRequestId.current) {
        updateUser("ERROR");
      }
      throw error;
    } finally {
      if (active.current && requestId === authRequestId.current) {
        setAuthLoading(false);
      }
    }
  }, [updateUser]);

  const getProfileInfo = useCallback(async () => {
    const userId = currentUserId.current;
    if (!userId) {
      throw new Error("No signed-in user.");
    }
    const requestId = ++profileRequestId.current;
    try {
      const result = await getProfile();
      if (result === "ERROR") {
        throw new Error("Couldn't load profile.");
      }
      if (
        active.current &&
        currentUserId.current === userId &&
        requestId === profileRequestId.current
      ) {
        setProfile(result);
      }
    } catch (error) {
      if (
        active.current &&
        currentUserId.current === userId &&
        requestId === profileRequestId.current
      ) {
        setProfile("ERROR");
      }
      throw error;
    }
  }, []);

  useEffect(() => {
    active.current = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // The initial getUser request verifies the stored session.
      if (!active.current || event === "INITIAL_SESSION") return;
      authRequestId.current += 1;
      const authUser = session?.user;
      updateUser(authUser ? { id: authUser.id, email: authUser.email ?? "" } : null);
      setAuthLoading(false);
    });

    void getUserInfo().catch((error) => {
      console.error("Couldn't load account.", error);
    });

    return () => {
      active.current = false;
      authRequestId.current += 1;
      profileRequestId.current += 1;
      subscription.unsubscribe();
    };
  }, [getUserInfo, updateUser]);

  const userId = user && user !== "ERROR" ? user.id : null;
  useEffect(() => {
    if (userId) {
      void getProfileInfo().catch((error) => {
        console.error("Couldn't load profile.", error);
      });
    }
  }, [userId, getProfileInfo]);

  const retryAuth = () => {
    setAuthLoading(true);
    void getUserInfo().catch((error) => {
      console.error("Couldn't load account.", error);
    });
  };

  return { user, profile, authLoading, getUserInfo, getProfileInfo, retryAuth };
}
