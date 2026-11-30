import { Alert, Button } from "@chakra-ui/react";

interface MessageProps {
  type: "error" | "info" | "success" | "warning";
  children: React.ReactNode;
  hidden?: boolean;
  onRetry?: () => void;
}

export const Message = ({
  children,
  type = "info",
  hidden = false,
  onRetry,
}: MessageProps) => {
  if (hidden) return null;

  return (
    <Alert.Root status={type} role={type === "error" || type === "warning" ? "alert" : "status"} width="full" borderRadius="lg">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{children}</Alert.Title>
      </Alert.Content>
      {onRetry && <Button type="button" variant="outline" size="sm" onClick={onRetry}>Retry</Button>}
    </Alert.Root>
  );
};
