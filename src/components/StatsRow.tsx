import { ReactNode } from "react";
import { Card, SimpleGrid, Text } from "@mantine/core";

export interface Stat {
  label: string;
  value: ReactNode;
  /** Small grayed out text shown under the value */
  note?: string;
}

/**
 * Narrowest a stat card can get before cards wrap onto the next row.
 * Keeps labels and values from wrapping excessively on small screens.
 */
const MIN_CARD_WIDTH = 220;

/**
 * Row of equal-height stat cards showing highlight statistics
 */
export function StatsRow({ stats }: { stats: Stat[] }) {
  const statCards = stats.map((stat, idx) => (
    <Card key={idx} withBorder shadow="xs">
      <Text size="xs" c="dimmed" fw={700} tt="uppercase">
        {stat.label}
      </Text>
      <Text size="lg" component="div">
        {stat.value}
      </Text>
      {stat.note && (
        <Text size="xs" c="dimmed">
          {stat.note}
        </Text>
      )}
    </Card>
  ));

  // Grid items stretch to the tallest card in their row. auto-fit lets the
  // cards grow to fill the row instead of leaving empty columns
  return (
    <SimpleGrid minColWidth={MIN_CARD_WIDTH} autoFlow="auto-fit" spacing="md">
      {statCards}
    </SimpleGrid>
  );
}
