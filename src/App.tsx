import { Menu } from "./components/Menu/Menu";
import { Box, Link } from "@chakra-ui/react";
import { UserProvider } from "./User.context";
import { FullPageSpinner } from "./components/FullPageSpinner";
import { Message } from "./components/Message";
import { Toaster } from "./components/ui/toaster";
import { Router } from "./Router";
import { useUserSession } from "./useUserSession";
import { useMatch } from "react-router-dom";
import { routes } from "./routes";

function App() {
  const isChoreCalendar = useMatch(routes.CHORES.CALENDAR) !== null;
  const { user, profile, authLoading, getProfileInfo, getUserInfo, retryAuth } = useUserSession();

  const getContent = () => {
    if (authLoading) {
      return <FullPageSpinner />;
    }

    if (user === "ERROR") {
      return <Message type="error" onRetry={retryAuth}>Couldn't load account.</Message>;
    }

    return <Router key={user?.id ?? "anonymous"} />;
  };

  return (
    <UserProvider
      user={user}
      profile={profile}
      getProfileInfo={getProfileInfo}
      getUserInfo={getUserInfo}
    >
      <Toaster />
      <Link
        href="#main-content"
        position="absolute"
        top="3"
        left="4"
        zIndex="skipNav"
        backgroundColor="bg.panel"
        padding="3"
        borderRadius="md"
        transform="translateY(-200%)"
        _focusVisible={{ transform: "translateY(0)", outline: "2px solid", outlineColor: "colorPalette.focusRing" }}
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        Skip to content
      </Link>
      <Menu />
      <Box
        as="main"
        id="main-content"
        tabIndex={-1}
        padding={isChoreCalendar ? { base: "4", md: "5" } : { base: "4", md: "8" }}
        maxW={isChoreCalendar ? "none" : "1600px"}
        mx="auto"
        w="full"
        flex="1"
        minW="0"
        display="flex"
        flexDirection="column"
        _focus={{ outline: "none" }}
      >
        {getContent()}
      </Box>
      <Box
        as="footer"
        textAlign="center"
        padding={isChoreCalendar ? "3" : { base: "4", md: "6" }}
        color="fg.muted"
        borderTopWidth="1px"
        borderColor="border.muted"
        fontSize="xs"
      >
        &copy; {new Date().getFullYear()} Nixenixe. All rights reserved.
      </Box>
    </UserProvider>
  );
}

export default App;
