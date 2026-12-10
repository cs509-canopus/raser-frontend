import { Badge } from "@mantine/core";

export type PaperStatus = "active" | "under-review" | "closed" | "withdrawn";

export function PaperStatusBubble({ status }: { status: PaperStatus | null }) {
  switch (status) {
    case "active":
      return (
        <Badge color="green" variant="light">
          Active
        </Badge>
      );
    case "under-review":
      return (
        <Badge color="blue" variant="light">
          Under review
        </Badge>
      );
    case "closed":
      return (
        <Badge color="gray" variant="light">
          Closed
        </Badge>
      );
    case "withdrawn":
      return (
        <Badge color="red" variant="light">
          Withdrawn
        </Badge>
      );
    case null:
      return <></>;
  }
}
