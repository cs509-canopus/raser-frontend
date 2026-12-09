import { FullReview, FullRubric } from "@/types";
import { getRubric } from "@/lib/rubrics-api";
import { getPaper } from "@/lib/papers-api";
import { useEffect, useState } from "react";
import { Badge, Container, Group, Stack, Text, Title } from "@mantine/core";
import { CiLock } from "react-icons/ci";
import dayjs from "dayjs";

interface ReviewReadingPageProps {
  review: FullReview;
}

export function ReviewReadingPage({ review }: ReviewReadingPageProps) {
  const [rubric, setRubric] = useState<FullRubric | null>(null);
  const [paperTitle, setPaperTitle] = useState<string | null>(null);

  // Fetch the rubric this review was completed against
  useEffect(() => {
    let cancelled = false;

    const fetchRubric = async () => {
      const { result, error } = await getRubric(review.rubricID);
      if (cancelled || error) return;
      setRubric({
        rubricID: result.rubricID,
        designerID: result.designerID,
        title: result.title,
        questions: result.questions,
        highQualityThreshold: result.highQualityThreshold,
        lowQualityThreshold: result.lowQualityThreshold,
        publicationDate:
          result.publicationDate !== null
            ? new Date(result.publicationDate)
            : null,
        isFavorite: result.isFavorite,
        replacedByID: result.replacedByID,
        createdAt: new Date(result.createdAt),
      });
    };

    fetchRubric();

    return () => {
      cancelled = true;
    };
  }, [review.rubricID]);

  // Fetch the reviewed paper's title
  useEffect(() => {
    let cancelled = false;

    const fetchPaper = async () => {
      const { result, error } = await getPaper(review.paperID);
      if (cancelled || error) return;
      setPaperTitle(result.title);
    };

    fetchPaper();

    return () => {
      cancelled = true;
    };
  }, [review.paperID]);

  return (
    <Container fluid py="md">
      <Stack gap="xl">
        <TitleRow
          review={review}
          rubricTitle={rubric?.title ?? null}
          paperTitle={paperTitle}
        />
      </Stack>
    </Container>
  );
}

interface TitleRowProps {
  review: FullReview;
  /** null while loading */
  rubricTitle: string | null;
  /** null while loading */
  paperTitle: string | null;
}

function TitleRow({ review, rubricTitle, paperTitle }: TitleRowProps) {
  // Reviews have no title of their own, so name them after the reviewer
  const title = review.reviewerName
    ? `Review by ${review.reviewerName}`
    : "Review";

  return (
    <Stack gap="xs">
      <Group>
        <Title>{title}</Title>
        {/* Only completed reviews can be read, so status is always complete */}
        <Badge color="green" variant="light">
          Complete
        </Badge>
        <Badge color="gray" variant="light" leftSection={<CiLock />}>
          Read-only
        </Badge>
      </Group>
      <Text size="sm" c="dimmed">
        {paperTitle ?? "Loading paper..."} · Rubric:{" "}
        {rubricTitle ?? "Loading..."} · Created{" "}
        {formatPublicationDate(review.createdAt.toISOString())}
      </Text>
    </Stack>
  );
}

// date only, avoids tz shift
function formatPublicationDate(value?: string | null): string | null {
  if (!value) return null;
  const datePart = /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0];
  if (!datePart) return value;
  const date = dayjs(datePart);
  return date.isValid() ? date.format("MMM D, YYYY") : value;
}
