import { FullReview, FullRubric } from "@/types";
import { getRubric } from "@/lib/rubrics-api";
import { getPaper } from "@/lib/papers-api";
import { getIssue } from "@/lib/issues-api";
import { getJournal } from "@/lib/journals-api";
import { Breadcrumbs } from "@/components/Breadcrumbs";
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
  // Parent journal and issue, for the breadcrumbs. null while loading
  const [journalID, setJournalID] = useState<string | null>(null);
  const [journalName, setJournalName] = useState<string | null>(null);
  const [issueID, setIssueID] = useState<string | null>(null);
  const [issueLabel, setIssueLabel] = useState<string | null>(null);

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
      setJournalID(result.journalID);
      setIssueID(result.issueID);

      // Fetch the parent issue
      getIssue(result.issueID).then(({ result: issue, error }) => {
        if (cancelled || error) return;
        setIssueLabel(`Vol. ${issue.volumeNumber}, No. ${issue.issueNumber}`);
      });

      // Fetch the parent journal
      getJournal(result.journalID).then(({ result: journal, error }) => {
        if (cancelled || error) return;
        setJournalName(journal.name);
      });
    };

    fetchPaper();

    return () => {
      cancelled = true;
    };
  }, [review.paperID]);

  const breadcrumbParts = [
    {
      label: "Journals",
    },
    {
      label: journalName ?? "Journal",
      href: journalID !== null ? `/journals/?id=${journalID}` : undefined,
    },
    {
      label: issueLabel ?? "Issue",
      href: issueID !== null ? `/issues/?id=${issueID}` : undefined,
    },
    {
      label: paperTitle ?? "Paper",
      href: `/papers/?id=${review.paperID}`,
    },
    {
      label: reviewTitle(review),
      href: `/reviews/?id=${review.reviewID}`,
    },
  ];

  return (
    <Container fluid py="md">
      <Stack gap="xl">
        <Breadcrumbs parts={breadcrumbParts} />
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
  const title = reviewTitle(review);

  return (
    <Stack gap="xs">
      <Group>
        <Title>{title}</Title>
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

/** Returns "Review by <reviewer name>" if there is a reviewer name, or just "Review" */
function reviewTitle(review: FullReview): string {
  return review.reviewerName ? `Review by ${review.reviewerName}` : "Review";
}

// date only, avoids tz shift
function formatPublicationDate(value?: string | null): string | null {
  if (!value) return null;
  const datePart = /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0];
  if (!datePart) return value;
  const date = dayjs(datePart);
  return date.isValid() ? date.format("MMM D, YYYY") : value;
}
