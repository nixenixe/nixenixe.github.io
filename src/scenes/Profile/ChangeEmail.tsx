import { toaster } from "@/components/ui/toaster-store";
import {
  Button,
  CloseButton,
  Dialog,
  Field,
  Heading,
  Input,
  Portal,
  VStack,
} from "@chakra-ui/react";
import { useForm } from "react-hook-form";
import { updateEmail } from "./server";
import { useState } from "react";

type ChangeEmailForm = {
  newEmail: string;
};

interface ChangeEmailProps {
  getUserInfo: () => Promise<void>;
}

export const ChangeEmail = ({ getUserInfo }: ChangeEmailProps) => {
  const [pendingEmail, setPendingEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ChangeEmailForm>({ defaultValues: { newEmail: "" } });

  const onSubmit = (data: ChangeEmailForm) => {
    setPendingEmail(data.newEmail.trim().toLowerCase());
    setOpen(true);
  };

  const saveConfirmedEmail = async () => {
    setLoading(true);
    try {
      const result = await updateEmail(pendingEmail).catch(() => "ERROR" as const);
      if (result === "ERROR" || result.type === "ERROR") {
        toaster.create({
          title: result !== "ERROR" && result.code === "over_email_send_rate_limit"
            ? "Too many email change attempts. Please try again later."
            : "Couldn't change email. Please try again later.",
          type: "error",
        });
        return;
      }
      reset();
      setOpen(false);
      toaster.create({ title: "Confirmation email sent.", type: "success" });
      await getUserInfo().catch(() => {
        toaster.create({ title: "Email change requested, but couldn't reload account.", type: "error" });
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <VStack gap={6} w="full" asChild alignItems="start">
      <form onSubmit={handleSubmit(onSubmit)}>
        <Heading size="md">Change email</Heading>
        <Field.Root invalid={!!errors.newEmail}>
          <Field.Label hidden>New email</Field.Label>
          <Input
            placeholder="New email"
            {...register("newEmail", {
              required: true,
              pattern: {
                value: /\S+@\S+\.\S+/,
                message: "Entered value does not match email format",
              },
            })}
            type="email"
            autoComplete="email"
            disabled={loading}
          />
          <Field.ErrorText width="full">
            <Field.ErrorIcon />
            {errors.newEmail?.message || "This field is required"}
          </Field.ErrorText>
        </Field.Root>
        <Button disabled={!isDirty || loading} type="submit">Save</Button>
        <Dialog.Root
          open={open}
          onOpenChange={({ open }) => {
            if (!loading) setOpen(open);
          }}
          closeOnEscape={!loading}
          closeOnInteractOutside={!loading}
        >
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <Dialog.Content>
                <Dialog.Header>
                  <Dialog.Title>Confirm email change</Dialog.Title>
                </Dialog.Header>
                <Dialog.Body>
                  <p>
                    Change email to <strong>{pendingEmail}</strong>?
                  </p>
                </Dialog.Body>
                <Dialog.Footer>
                  <Dialog.ActionTrigger asChild>
                    <Button variant="outline" type="button" disabled={loading}>
                      Cancel
                    </Button>
                  </Dialog.ActionTrigger>
                  <Button
                    type="button"
                    onClick={saveConfirmedEmail}
                    loading={loading}
                    disabled={loading || !pendingEmail}
                  >
                    Confirm and save
                  </Button>
                </Dialog.Footer>
                <Dialog.CloseTrigger asChild type="button">
                  <CloseButton size="sm" disabled={loading} />
                </Dialog.CloseTrigger>
              </Dialog.Content>
            </Dialog.Positioner>
          </Portal>
        </Dialog.Root>
      </form>
    </VStack>
  );
};
