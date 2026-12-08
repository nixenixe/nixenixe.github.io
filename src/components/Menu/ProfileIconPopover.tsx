import { UserContext } from "@/types";
import {
  Popover,
  Portal,
  Icon,
  Text,
  Separator,
  Stack,
  Button,
  HStack,
  IconButton,
} from "@chakra-ui/react";
import { useContext } from "react";
import { FaCircleUser } from "react-icons/fa6";
import { Link as ReactLink } from "react-router-dom";
import { IoMdSettings } from "react-icons/io";
import { LogoutButton } from "../LogoutButton";
import { routes } from "@/routes";
import { canAccessScene, sceneConfig } from "@/navigation";

export const ProfileIconPopover = () => {
  const userContext = useContext(UserContext);

  if (
    !userContext ||
    userContext.user === "ERROR" ||
    userContext.user === null
  ) {
    if (!canAccessScene(sceneConfig.login, userContext?.user)) return null;
    return (
      <IconButton asChild variant="ghost" aria-label="Log in" borderRadius="full">
        <ReactLink to={routes.LOGIN}>
          <Icon asChild>
            <FaCircleUser aria-hidden="true" />
          </Icon>
        </ReactLink>
      </IconButton>
    );
  }

  const profile =
    userContext.profile && userContext.profile !== "ERROR"
      ? userContext.profile
      : null;

  return (
    <Popover.Root positioning={{ placement: "bottom-end" }} size="xs">
      <Popover.Trigger asChild>
        <IconButton type="button" variant="ghost" aria-label="Open account menu" borderRadius="full">
          <Icon asChild>
            <FaCircleUser aria-hidden="true" />
          </Icon>
        </IconButton>
      </Popover.Trigger>
      <Portal>
        <Popover.Positioner>
          <Popover.Content width="xs" maxW="calc(100vw - 2rem)">
            <Popover.Arrow />
            <Popover.Body>
              <Stack gap={0}>
                <div>
                  <Text fontWeight="bold" fontSize="sm">
                    {profile && profile.name
                      ? `Hi, ${profile.name}!`
                      : "Account:"}
                  </Text>
                  <Text fontSize="sm" color="fg.muted" overflowWrap="anywhere">{userContext.user.email}</Text>
                </div>
                <Separator marginTop={4} marginBottom={2} />
                {canAccessScene(sceneConfig.profile, userContext.user) && <Popover.CloseTrigger asChild>
                  <Button
                    variant="ghost"
                    justifyContent="start"
                    paddingInline={2}
                    size="xs"
                    asChild
                  >
                    <ReactLink to={routes.PROFILE}>
                      <HStack>
                        <Icon asChild>
                          <IoMdSettings />
                        </Icon>
                        <Text fontSize="sm">Settings</Text>
                      </HStack>
                    </ReactLink>
                  </Button>
                </Popover.CloseTrigger>}
                <Separator marginTop={2} marginBottom={4} />
                <LogoutButton size="sm" variant="subtle" />
              </Stack>
            </Popover.Body>
          </Popover.Content>
        </Popover.Positioner>
      </Portal>
    </Popover.Root>
  );
};
