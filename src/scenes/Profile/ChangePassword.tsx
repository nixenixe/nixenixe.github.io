import { toaster } from "@/components/ui/toaster-store";
import { updatePassword } from "./server";
import {
  ChangePasswordForm,
  type ChangePasswordFormType,
} from "@/components/ChangePassword/ChangePasswordForm";

export const ChangePassword = () => {
  const onSubmit = async (data: ChangePasswordFormType, reset: () => void) => {
    const result = await updatePassword(data.newPassword).catch(() => "ERROR" as const);
    if (result === "ERROR" || result.type === "ERROR") {
      toaster.create({
        title: result === "ERROR"
          ? "Couldn't change password. Please try again later."
          : result.message || "Couldn't change password. Please try again later.",
        type: "error",
      });
      return;
    }
    reset();
    toaster.create({ title: "Password changed successfully.", type: "success" });
  };

  return <ChangePasswordForm updatePassword={onSubmit} />;
};
