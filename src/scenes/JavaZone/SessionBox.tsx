import type { Session } from "./type";
import { formatTime, getSessionStart } from "./utils";
import { HStack, IconButton, Text, VStack } from "@chakra-ui/react";
import { IoIosHeartEmpty, IoIosHeart } from "react-icons/io";
import { useContext } from "react";
import { JavaZoneContext } from "./JavaZoneContext";
import { KeywordTags } from "./KeywordTags";

interface SessionBoxProps {
    session: Session;
}

export const SessionBox = ({ session }: SessionBoxProps) => {
    const context = useContext(JavaZoneContext);
    const isFavorite = context.isFavorite(session.id);
    const isPending = context.isFavoritePending(session.id);

    return (
        <VStack width="100%" height="100%" align="stretch">
            <HStack align="center" justify="space-between" width="100%">
                <Text fontSize="sm" color="fg.muted">{formatTime(getSessionStart(session)) ?? "-"}</Text>
                <IconButton
                    aria-label={`Favorite ${session.title}`}
                    aria-pressed={isFavorite}
                    loading={isPending}
                    disabled={isPending}
                    type="button"
                    position="relative"
                    zIndex="1"
                    size="sm"
                    variant="ghost"
                    onClick={() => context.toggleFavorite(session.id)}
                >
                    {isFavorite ? <IoIosHeart aria-hidden="true" /> : <IoIosHeartEmpty aria-hidden="true" />}
                </IconButton>
            </HStack>
            <Text fontWeight="bold" height="100px">{session.title}</Text>
            <KeywordTags suggestedKeywords={session.suggestedKeywords} id={session.id} />
        </VStack>
    );
};