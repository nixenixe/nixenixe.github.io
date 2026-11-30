import { Box, HStack, VStack } from "@chakra-ui/react";
import { VacationDialog } from "./VacationDialog";
import { useState } from "react";
import type { TimeOffEntry } from "./types";
import { PageHeader } from "@/components/PageHeader";

export const VacationPage = () => {
  const [vacationData, setVacationData] = useState<TimeOffEntry[]>([]);

  return (
    <Box>
      <PageHeader title="Vacation" />
      <VStack gap="6" align="stretch">
        <VacationDialog
          vacationData={null}
          buttonContent="Add vacation"
          saveVacation={(vacation) =>
            setVacationData([...vacationData, vacation])
          }
        />
        {vacationData.map((vacation) => {
          return (
            <HStack key={vacation.id}>
              {vacation.title}
              {vacation.start_date}
            </HStack>
          );
        })}
      </VStack>
    </Box>
  );
};
