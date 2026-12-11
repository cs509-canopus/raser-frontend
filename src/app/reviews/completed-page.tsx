"use client";

import { CompletedReview, ReviewStringData } from "@/types";
import { Stat, StatsRow } from "@/components/StatsRow";
import { QualityBadge } from "@/components/QualityBadge";
import { useMemo } from "react";
import {
  Badge,
  Button,
  Code,
  Container,
  CopyButton,
  Group,
  Paper,
  ScrollArea,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { CiLock } from "react-icons/ci";

interface CompletedReviewPageProps {
  review: CompletedReview;
}

export function CompletedReviewPage({ review }: CompletedReviewPageProps) {
  // Everything shown on this page comes from the review string, since the
  // reviewer is not logged in and cannot fetch the rubric or paper
  const reviewData = useMemo(
    () => JSON.parse(review.reviewString) as ReviewStringData,
    [review.reviewString],
  );

  return (
    <Container fluid py="md">
      <Stack gap="xl">
        <TitleRow reviewData={reviewData} />
        <StatsRow stats={reviewStats(reviewData)} />
        <ReviewStringSection
          reviewString={review.reviewString}
          reviewData={reviewData}
        />
      </Stack>
    </Container>
  );
}

function TitleRow({ reviewData }: { reviewData: ReviewStringData }) {
  return (
    <Stack gap="xs">
      <Group>
        <Title>{reviewData.paperName}</Title>
        <Badge color="green" variant="light">
          Complete
        </Badge>
        <Badge color="gray" variant="light" leftSection={<CiLock />}>
          Read-only
        </Badge>
      </Group>
      <Text size="sm" c="dimmed">
        Rubric: {reviewData.rubricTitle}
      </Text>
    </Stack>
  );
}

interface ReviewStringSectionProps {
  /** Review string exactly as returned by the backend */
  reviewString: string;
  reviewData: ReviewStringData;
}

/**
 * Card showing the review string as formatted JSON, with a button to copy the
 * original string
 */
function ReviewStringSection({
  reviewString,
  reviewData,
}: ReviewStringSectionProps) {
  const formatted = JSON.stringify(reviewData, null, 2);

  return (
    <Paper shadow="sm" withBorder p="lg">
      <Stack>
        <Group justify="space-between">
          <Title order={4}>Review string</Title>
          <CopyButton value={reviewString}>
            {({ copied, copy }) => (
              <Button
                variant={copied ? "light" : "default"}
                color={copied ? "green" : undefined}
                onClick={copy}
                miw={90}
              >
                {copied ? "Copied" : "Copy"}
              </Button>
            )}
          </CopyButton>
        </Group>
        <Code block>{formatted}</Code>
      </Stack>
    </Paper>
  );
}

/** Builds the statistics shown in the stats row */
function reviewStats(reviewData: ReviewStringData): Stat[] {
  const { givenScore, maxScore, highQualityThreshold, lowQualityThreshold } =
    reviewData;
  const percent = maxScore > 0 ? Math.round((givenScore / maxScore) * 100) : 0;

  const questions = reviewData.sections.flatMap((s) => s.questions);
  // Unanswered questions are scored as 0 by the backend
  const answeredCount = questions.filter((q) => q.givenScore > 0).length;

  return [
    {
      label: "Total Score",
      value: `${givenScore}/${maxScore} (${percent}%)`,
    },
    {
      label: "Quality",
      value: (
        <QualityBadge
          score={givenScore}
          high={highQualityThreshold}
          low={lowQualityThreshold}
        />
      ),
      note: `High ≥ ${highQualityThreshold}, Low ≤ ${lowQualityThreshold}, Medium in between`,
    },
    {
      label: "Questions Answered",
      value: `${answeredCount} of ${questions.length}`,
    },
  ];
}
