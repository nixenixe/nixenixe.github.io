import {
  ChangePasswordForm,
  type ChangePasswordFormType,
} from "@/components/ChangePassword/ChangePasswordForm";
import { NarrowCenteredPage } from "@/components/NarrowCenteredPage";
import { Button, Heading } from "@chakra-ui/react";
import { updatePassword } from "../Profile/server";
import { useState } from "react";
import { Message } from "@/components/Message";
import { routes } from "@/routes";
import { useNavigate } from "react-router-dom";
import { getAuthParams } from "@/utils";
import { Link as ReactLink } from "react-router-dom";

export const ResetPasswordPage = () => {
  const params = getAuthParams();
  const navigate = useNavigate();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function onSubmit(values: ChangePasswordFormType, reset: () => void) {
    setErrorMessage(null);
    const result = await updatePassword(values.newPassword).catch(() => "ERROR" as const);
    if (result === "ERROR" || result.type === "ERROR") {
      setErrorMessage(
        result === "ERROR"
          ? "Couldn't reset password. Please try again later."
          : result.message || "Couldn't reset password. Please try again later.",
      );
      return;
    }
    reset();
    navigate(`${routes.LOGIN}?password_reset=success`, { replace: true });
  }

  if (params.errorCode === "otp_expired") {
    return (
      <NarrowCenteredPage>
        <Message type="error">
          This password reset link has expired. Please request a new one.
        </Message>
        <Button asChild>
          <ReactLink to={routes.FORGOT_PASSWORD}>
            Request new password reset link
          </ReactLink>
        </Button>
      </NarrowCenteredPage>
    );
  }

  return (
    <NarrowCenteredPage>
      <Heading>Reset your password</Heading>
      <ChangePasswordForm updatePassword={onSubmit} />
      {errorMessage && <Message type="error">{errorMessage}</Message>}
    </NarrowCenteredPage>
  );
};
