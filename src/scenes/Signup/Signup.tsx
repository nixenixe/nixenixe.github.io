import { PasswordInput } from "@/components/ui/password-input";
import { Button, Field, Heading, Input, Link, VStack } from "@chakra-ui/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Message } from "@/components/Message";
import { Link as ReactLink, useNavigate } from "react-router-dom";
import { routes } from "@/routes";
import { FaHeart } from "react-icons/fa";
import { createUser } from "./server";
import { NarrowCenteredPage } from "@/components/NarrowCenteredPage";

type SignupForm = {
  email: string;
  password: string;
  name: string;
};

export const SignupPage = () => {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<SignupForm>();
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const submitSignup = async (data: SignupForm) => {
    setMessage(null);
    const result = await createUser(data).catch(() => "ERROR" as const);
    if (result === "ERROR" || result.type === "ERROR") {
      setMessage({
        type: "error",
        text: result !== "ERROR" && result.code === "over_email_send_rate_limit"
          ? "Too many signup requests. Please wait a while before trying again."
          : "Couldn't create account. Please try again later.",
      });
      return;
    }
    navigate(routes.SIGNUP_SUCCESS);
  };

  return (
    <NarrowCenteredPage>
      <VStack gap={6} asChild alignItems="start">
        <form onSubmit={handleSubmit(submitSignup)}>
          <Heading>Sign up</Heading>
          <Field.Root invalid={!!errors.name}>
            <Field.Label>Name</Field.Label>
            <Input
              type="text"
              disabled={isSubmitting}
              autoComplete="name"
              {...register("name", { required: true })}
            />
            <Field.ErrorText width="full">
              <Field.ErrorIcon />
              {errors.name?.message || "This field is required"}
            </Field.ErrorText>
          </Field.Root>

          <Field.Root invalid={!!errors.email}>
            <Field.Label>Email</Field.Label>
            <Input
              type="email"
              disabled={isSubmitting}
              autoComplete="email"
              {...register("email", {
                required: true,
                pattern: {
                  value: /\S+@\S+\.\S+/,
                  message: "Entered value does not match email format",
                },
              })}
            />
            <Field.ErrorText width="full">
              <Field.ErrorIcon />
              {errors.email?.message || "This field is required"}
            </Field.ErrorText>
          </Field.Root>

          <Field.Root invalid={!!errors.password}>
            <Field.Label>Password</Field.Label>
            <PasswordInput
              type="password"
              disabled={isSubmitting}
              visible={visible}
              onVisibleChange={setVisible}
              autoComplete="new-password"
              {...register("password", {
                required: true,
                minLength: {
                  value: 8,
                  message: "Password must be at least 8 characters",
                },
              })}
            />
            <Field.ErrorText width="full">
              <Field.ErrorIcon />
              {errors.password?.message || "This field is required"}
            </Field.ErrorText>
          </Field.Root>

          {message && <Message type={message.type}>{message.text}</Message>}

          <Button
            type="submit"
            disabled={isSubmitting || !isDirty}
            loading={isSubmitting}
          >
            Sign up
          </Button>
        </form>
      </VStack>
      <Link marginTop="4" asChild>
        <ReactLink to={routes.LOGIN}>
          Already have an account? Log in <FaHeart />
        </ReactLink>
      </Link>
    </NarrowCenteredPage>
  );
};
