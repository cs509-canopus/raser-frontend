"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Badge,
  Button,
  Group,
  Loader,
  Paper as MantinePaper,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import dayjs from "dayjs";
import { Paper } from "@/types";
import { closePaper, getPaper } from "@/lib/papers-api";
import { getIssue } from "@/lib/issues-api";
import { getJournal } from "@/lib/journals-api";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { useDisclosure } from "@mantine/hooks";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { ReviewerCredentialsModal } from "@/components/ReviewerCredentialsModal";
import { DateInput } from "@mantine/dates";
import { CiCalendar, CiMail, CiUser } from "react-icons/ci";
import { assignReviewer, type ReviewInfo } from "@/lib/reviews-api";
import { toFieldErrors } from "@/lib/request";

export default function PaperPage() {
  return (
    <Suspense>
      <PaperDetail />
    </Suspense>
  );
}

function PaperDetail() {
  const paperId = useSearchParams().get("id") ?? "";
  const [paper, setPaper] = useState<Paper | null>(null);
  // Credentials of the most recently assigned reviewer, shown once in a modal
  const [newReviewer, setNewReviewer] = useState<{
    reviewID: string;
    pin: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [closed, setClosed] = useState(false);
  const [journalName, setJournalName] = useState<string | null>(null);
  const [issueLabel, setIssueLabel] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchAllData = async () => {
      // Get paper info
      const { result, error } = await getPaper(paperId);
      if (error) {
        if (!cancelled) setError("data" in error ? error.data : error.cause);
        return;
      }
      if (cancelled) return;
      setPaper(result);
      setClosed(result.isClosed);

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

    fetchAllData();

    return () => {
      cancelled = true;
    };
  }, [paperId]);

  async function handleClose() {
    setClosing(true);
    setError(null);
    const { error } = await closePaper(paperId);
    setClosing(false);
    if (error) {
      setError("data" in error ? error.data : error.cause);
      return;
    }

    setClosed(true);
  }

  if (error && !paper) {
    return (
      <Stack p="lg">
        <Text c="red">{error}</Text>
      </Stack>
    );
  }

  if (!paper) {
    return (
      <Stack p="lg" align="center">
        <Loader />
      </Stack>
    );
  }

  async function handleAssignReviewer(
    reviewInfo: ReviewInfo,
  ): Promise<AssignReviewerErrors | undefined> {
    const { result, error } = await assignReviewer(paperId, reviewInfo);
    if (error) {
      // Map backend validation errors onto the matching input fields
      const fieldErrors = toFieldErrors(error);
      const errors: AssignReviewerErrors = {};
      for (const field of ASSIGN_REVIEWER_FIELDS) {
        if (fieldErrors[field]) errors[field] = fieldErrors[field];
      }

      // Anything that isn't tied to an input is shown under the form
      if (Object.keys(errors).length === 0) {
        errors.form = "data" in error ? error.data : error.cause;
      }
      return errors;
    }

    // Add the new review to the paper
    setPaper((prev) =>
      prev === null
        ? prev
        : { ...prev, reviews: [...prev.reviews, result.reviewID] },
    );

    // Show the review link and PIN
    setNewReviewer({ reviewID: result.reviewID, pin: result.pin });

    // No error
    return undefined;
  }

  const title = paper.title?.trim() || `Paper ${paper.paperID}`;
  const pdfUrl = paper.paperUrl?.trim() || null;
  const publicationDate = formatPublicationDate(paper.publicationDate);
  const authors = paper.authors
    ? paper.authors.join(", ")
    : "No authors listed";
  const status =
    paper.reviews.length === 0
      ? "active"
      : paper.isClosed
        ? "closed"
        : "under-review";

  const breadcrumbParts = [
    {
      label: "Journals",
    },
    {
      label: journalName ?? "Journal",
      href: `/journals/?id=${paper.journalID}`,
    },
    {
      label: issueLabel ?? "Issue",
      href: `/issues/?id=${paper.issueID}`,
    },
    {
      label: paper.title ?? "Paper",
      href: `/papers/?id=${paper.paperID}`,
    },
  ];

  return (
    <Stack p="lg">
      <Breadcrumbs parts={breadcrumbParts} />

      <TitleRow
        paperTitle={title}
        authors={authors}
        publicationDate={publicationDate ?? undefined}
        pdfUrl={pdfUrl ?? undefined}
        status={status}
        handleClosePaper={handleClose}
      />

      {error && (
        <Text c="red" size="sm" mt="sm">
          {error}
        </Text>
      )}

      <MantinePaper shadow="xs" withBorder p="xl">
        <AssignReviewer handleAssignReviewer={handleAssignReviewer} />
      </MantinePaper>

      {newReviewer !== null && (
        <ReviewerCredentialsModal
          opened
          closeModal={() => setNewReviewer(null)}
          reviewID={newReviewer.reviewID}
          pin={newReviewer.pin}
        />
      )}
    </Stack>
  );
}

type PaperStatus = "active" | "under-review" | "closed";

interface TitleRowProps {
  paperTitle: string;
  authors: string;
  publicationDate?: string;
  pdfUrl?: string;
  status: PaperStatus;
  handleClosePaper?: () => void;
}

function TitleRow({
  paperTitle,
  authors,
  publicationDate,
  pdfUrl,
  status,
  handleClosePaper,
}: TitleRowProps) {
  const [modalOpened, { open: openModal, close: closeModal }] =
    useDisclosure(false);

  return (
    <Group justify="space-between" align="center" wrap="nowrap">
      <Stack gap={4}>
        <Group>
          <Title order={2}>{paperTitle}</Title>
          <PaperStatusBubble status={status} />
        </Group>
        <Text size="sm" c="dimmed">
          {authors}
          {publicationDate && ` · ${publicationDate}`}
        </Text>
      </Stack>

      <Group>
        {pdfUrl && (
          <Button
            component="a"
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            variant="default"
          >
            Preview PDF
          </Button>
        )}
        <Button
          variant="outline"
          color="red"
          miw="fit-content"
          onClick={openModal}
          disabled={handleClosePaper === undefined}
        >
          Close Paper
        </Button>
      </Group>

      {handleClosePaper !== undefined && (
        <ConfirmationModal
          opened={modalOpened}
          closeModal={closeModal}
          action={handleClosePaper}
          infoText="Closing a paper prevents you from assigning any more reviewers. Only do this if you are done requesting reviews for this paper."
          confirmationText={paperTitle}
        />
      )}
    </Group>
  );
}

function PaperStatusBubble({ status }: { status: PaperStatus | null }) {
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
    case null:
      return <></>;
  }
}

const ASSIGN_REVIEWER_FIELDS = [
  "rubricID",
  "deadline",
  "reviewerName",
  "reviewerEmail",
] as const;

/**
 * Error messages for each input in `AssignReviewer`. `form` holds errors that are not
 * tied to a specific input.
 */
type AssignReviewerErrors = Partial<
  Record<(typeof ASSIGN_REVIEWER_FIELDS)[number] | "form", string>
>;

interface AssignReviewerProps {
  /** Returns errors to display, or `undefined` on success */
  handleAssignReviewer: (
    reviewInfo: ReviewInfo,
  ) => Promise<AssignReviewerErrors | undefined>;
}

function AssignReviewer({ handleAssignReviewer }: AssignReviewerProps) {
  const [rubricIDValue, setRubricIDValue] = useState("");
  const [deadlineValue, setDeadlineValue] = useState("");
  const [reviewerNameValue, setReviewerNameValue] = useState("");
  const [reviewerEmailValue, setReviewerEmailValue] = useState("");
  const [isAssigning, setIsAssigning] = useState(false);
  const [errors, setErrors] = useState<AssignReviewerErrors>({});

  function clearError(field: keyof AssignReviewerErrors) {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    // Prevent page reload
    event.preventDefault();

    // Disable assign button while in progress
    setIsAssigning(true);
    setErrors({});

    // Blank optional fields are sent as undefined, since the backend rejects ""
    const result = await handleAssignReviewer({
      rubricID: rubricIDValue.trim(),
      deadline: deadlineValue,
      reviewerName: reviewerNameValue.trim() || undefined,
      reviewerEmail: reviewerEmailValue.trim() || undefined,
    });

    // Re-enable assign button
    setIsAssigning(false);

    // If result is defined, it contains errors. Display them on the inputs
    if (result !== undefined) {
      setErrors(result);
      return;
    }

    // Reset field values on success
    setRubricIDValue("");
    setDeadlineValue("");
    setReviewerNameValue("");
    setReviewerEmailValue("");
  }

  return (
    <Stack>
      <Stack gap={0}>
        <Title order={4}>Assign Reviewer</Title>
        <Text>
          A paper can have any number of reviewers. Each reviewer fills in their
          own copy of the chosen rubric. The name is optional and only helps you
          tell their links apart.
        </Text>
      </Stack>
      <form onSubmit={handleSubmit}>
        <Group align="flex-start">
          {/* TODO: replace with rubric selector */}
          <TextInput
            radius="sm"
            label="Rubric"
            value={rubricIDValue}
            onChange={(event) => {
              setRubricIDValue(event.target.value);
              clearError("rubricID");
            }}
            error={errors.rubricID}
            required
            style={{ flex: 1, minWidth: 0 }}
          />
          <DateInput
            radius="sm"
            label="Deadline"
            required
            valueFormat="YYYY-MM-DD"
            leftSection={<CiCalendar />}
            value={deadlineValue}
            onChange={(event) => {
              setDeadlineValue(event ?? "");
              clearError("deadline");
            }}
            error={errors.deadline}
          />
          <TextInput
            radius="sm"
            label="Reviewer name"
            leftSection={<CiUser />}
            value={reviewerNameValue}
            onChange={(event) => {
              setReviewerNameValue(event.target.value);
              clearError("reviewerName");
            }}
            error={errors.reviewerName}
          />
          <TextInput
            radius="sm"
            label="Reviewer email"
            leftSection={<CiMail />}
            value={reviewerEmailValue}
            onChange={(event) => {
              setReviewerEmailValue(event.target.value);
              clearError("reviewerEmail");
            }}
            error={errors.reviewerEmail}
          />
          <Button
            variant="filled"
            color="dark"
            mt={25}
            type="submit"
            disabled={isAssigning}
          >
            {isAssigning ? "Assigning..." : "Assign review"}
          </Button>
        </Group>
        {errors.form && (
          <Text c="red" size="sm" mt="sm">
            {errors.form}
          </Text>
        )}
      </form>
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
