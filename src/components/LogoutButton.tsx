import { Button, type ButtonProps } from "@chakra-ui/react";
import { useState } from "react";
import { supabase } from "@/supabaseClient";
import { toaster } from "./ui/toaster-store";

export const LogoutButton = ({ disabled, ...props }: Omit<ButtonProps, "onClick" | "loading" | "children">) => {
  const [loading, setLoading] = useState(false);

  const onLogout = async () => {
    setLoading(true);
    try {
      const result = await supabase.auth.signOut().then(
        ({ error }) => error ? "ERROR" : "SUCCESS",
        () => "ERROR",
      );
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't log out. Please try again.", type: "error" });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button {...props} type="button" disabled={disabled || loading} loading={loading} onClick={onLogout}>
      Log out
    </Button>
  );
};
