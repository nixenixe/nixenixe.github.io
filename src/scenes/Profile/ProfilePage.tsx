import { type ProfileInfo } from "@/types";
import type { UserInfo } from "@/User.context";
import { Box, HStack, Separator, Stack, Text } from "@chakra-ui/react";
import { NameForm } from "./NameForm";
import { ChangePassword } from "./ChangePassword";
import { ChangeEmail } from "./ChangeEmail";
import { PageHeader } from "@/components/PageHeader";
import { LogoutButton } from "@/components/LogoutButton";
import { ThemeToggle } from "@/components/Menu/ThemeToggle";

interface ProfilePageProps {
  user: UserInfo;
  profile: ProfileInfo;
  getProfileInfo: () => Promise<void>;
  getUserInfo: () => Promise<void>;
}

export const ProfilePage = ({
  user,
  profile,
  getProfileInfo,
  getUserInfo,
}: ProfilePageProps) => {
  return (
    <Box maxW="2xl" minW="2xl" mx="auto">
      <PageHeader title={profile.name ? `Hi, ${profile.name}!` : "Profile"} />
      <Stack gap="6" padding={{ base: "5", md: "8" }} borderWidth="1px" borderRadius="xl" backgroundColor="bg.panel">
        <Text>
          <strong>Email:</strong> {user.email}
        </Text>
        <ChangeEmail getUserInfo={getUserInfo} />
        <Separator marginY={4} />
        <NameForm profile={profile} getProfileInfo={getProfileInfo} />
        <Separator marginY={4} />
        <ChangePassword />
        <Separator marginY={4} />
        <HStack justify="space-between">
          <Text>Dark theme</Text>
          <ThemeToggle />
        </HStack>
        <Separator marginY={4} />
        <LogoutButton variant="subtle" alignSelf="start" />
      </Stack>
    </Box>
  );
};
