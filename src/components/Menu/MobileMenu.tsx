import { CloseButton, Drawer, IconButton, Portal } from "@chakra-ui/react";
import { useState } from "react";
import { IoMenu } from "react-icons/io5";
import { MenuItems } from "./MenuItems";

interface MobileMenuProps {
  showPrivateItems: boolean;
}

export const MobileMenu = ({ showPrivateItems }: MobileMenuProps) => {
  const [open, setOpen] = useState(false);

  return (
    <Drawer.Root open={open} onOpenChange={({ open }) => setOpen(open)} size="xs" placement="end">
      <Drawer.Trigger asChild>
        <IconButton type="button" variant="ghost" aria-label="Open navigation menu" borderRadius="full">
          <IoMenu aria-hidden="true" />
        </IconButton>
      </Drawer.Trigger>
      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content>
            <Drawer.Header borderBottomWidth="1px">
              <Drawer.Title>Navigation</Drawer.Title>
            </Drawer.Header>
            <Drawer.Body as="nav" aria-label="Mobile navigation" paddingTop="4">
              <MenuItems isMobile showPrivateItems={showPrivateItems} toggleMobileMenu={() => setOpen(false)} />
            </Drawer.Body>
            <Drawer.CloseTrigger asChild>
              <CloseButton aria-label="Close navigation menu" size="sm" />
            </Drawer.CloseTrigger>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
};
