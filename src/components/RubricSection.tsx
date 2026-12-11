import { ReactNode } from "react";
import { Badge, Group, Paper, Stack, Title } from "@mantine/core";

/** Titles of the 5 rubric sections, in order (section 1 is index 0) */
export const sectionTitles = [
  "Section 1 - Introduction",
  "Section 2 - Materials & Sourcing",
  "Section 3 - Methodology & Reproducibility",
  "Section 4 - Replication, Risk of Bias & Statistics",
  "Section 5 - Reporting & Transparency",
];

interface RubricSectionProps {
  title: string;
  /** Text shown in a gray badge next to the title */
  badge?: string;
  /** Section contents, e.g. a list of questions or answers */
  children: ReactNode;
}

/**
 * Card containing one rubric section: a title row with an optional badge,
 * followed by the section's contents
 */
export function RubricSection({ title, badge, children }: RubricSectionProps) {
  return (
    <Paper shadow="sm" withBorder p="lg">
      <Stack>
        <Group>
          <Title order={4}>{title}</Title>
          {badge !== undefined && (
            <Badge color="gray" variant="light">
              {badge}
            </Badge>
          )}
        </Group>
        {children}
      </Stack>
    </Paper>
  );
}
