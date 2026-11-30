import { toaster } from "@/components/ui/toaster-store";
import { Group, Field, Input, Button } from "@chakra-ui/react";
import { type ProfileInfo } from "@/types";
import { useForm } from "react-hook-form";
import { updateProfileName } from "./server";

type ProfileForm = {
  name: string;
};

interface NameFormProps {
  profile: ProfileInfo;
  getProfileInfo: () => Promise<void>;
}

export const NameForm = ({ profile, getProfileInfo }: NameFormProps) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileForm>({ defaultValues: { name: profile.name ?? "" } });

  const onSubmit = async (data: ProfileForm) => {
    const result = await updateProfileName(data.name).catch(() => "ERROR" as const);
    if (result === "ERROR") {
      toaster.create({
        title: "Couldn't change name. Please try again later.",
        type: "error",
      });
      return;
    }
    reset({ name: result.name });
    toaster.create({ title: "Name changed successfully.", type: "success" });
    await getProfileInfo().catch(() => {
      toaster.create({ title: "Name saved, but couldn't reload profile.", type: "error" });
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Group attached w="full" alignItems="end">
        <Field.Root invalid={!!errors.name}>
          <Field.Label>Name</Field.Label>
          <Input disabled={isSubmitting} {...register("name", { required: true })} />
          <Field.ErrorText width="full">
            <Field.ErrorIcon />
            This field is required
          </Field.ErrorText>
        </Field.Root>
        <Button
          type="submit"
          marginTop="4"
          loading={isSubmitting}
          disabled={!isDirty || isSubmitting}
        >
          Save
        </Button>
      </Group>
    </form>
  );
};
