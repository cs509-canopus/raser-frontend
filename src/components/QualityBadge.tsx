import { Badge } from "@mantine/core";

interface QualityBadgeProps {
  score: number;
  /** Scores at or above this are high quality */
  high: number;
  /** Scores at or below this are low quality */
  low: number;
}

/**
 * Colored bubble showing the quality of a review score relative to its
 * rubric's thresholds
 */
export function QualityBadge({ score, high, low }: QualityBadgeProps) {
  if (score >= high) {
    return (
      <Badge color="green" variant="light">
        High quality
      </Badge>
    );
  }
  if (score <= low) {
    return (
      <Badge color="red" variant="light">
        Low quality
      </Badge>
    );
  }
  return (
    <Badge color="yellow" variant="light">
      Medium quality
    </Badge>
  );
}
