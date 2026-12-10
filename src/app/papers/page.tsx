"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Badge,
  Button,
  Group,
  Loader,
  Modal,
  Paper as MantinePaper,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  Anchor,
} from "@mantine/core";
import dayjs from "dayjs";
import { Paper, ReviewStatus, ReviewSummary, Rubric } from "@/types";
import {
  fetchRubrics,
  isSelectable,
  RubricSearchPage,
} from "@/app/rubrics/search-page";
import Link from "next/link";
import { closePaper, getPaper, withdrawPaper } from "@/lib/papers-api";
import { getIssue } from "@/lib/issues-api";
import { getJournal } from "@/lib/journals-api";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { useDisclosure } from "@mantine/hooks";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { ReviewerCredentialsModal } from "@/components/ReviewerCredentialsModal";
import { DateInput } from "@mantine/dates";
import {
  CiCalendar,
  CiCircleInfo,
  CiMail,
  CiSearch,
  CiUser,
} from "react-icons/ci";
import {
  assignReviewer,
  unassignReviewer,
  type ReviewInfo,
} from "@/lib/reviews-api";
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
  const [closed, setClosed] = useState(false);
  const [withdrawn, setWithdrawn] = useState(false);
  const [journalName, setJournalName] = useState<string | null>(null);
  const [issueLabel, setIssueLabel] = useState<string | null>(null);
  // Rubrics that can be assigned to a reviewer. null while loading
  const [publishedRubrics, setPublishedRubrics] = useState<Rubric[] | null>(
    null,
  );
  const [rubricsError, setRubricsError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    // Pre-load rubrics for the rubric selector, in parallel with the paper
    fetchRubrics({ deprecated: false }).then((rubrics) => {
      if (cancelled) return;
      if (rubrics === null) {
        setRubricsError(true);
        setPublishedRubrics([]);
        return;
      }
      setPublishedRubrics(rubrics.filter(isSelectable));
    });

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
      setWithdrawn(result.isWithdrawn);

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
    setError(null);
    const { error } = await closePaper(paperId);
    if (error) {
      setError("data" in error ? error.data : error.cause);
      return;
    }

    setClosed(true);
  }

  async function handleWithdraw() {
    setError(null);
    const { error } = await withdrawPaper(paperId);
    if (error) {
      setError("data" in error ? error.data : error.cause);
      return;
    }
    setWithdrawn(true);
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
    const newReview: ReviewSummary = {
      reviewID: result.reviewID,
      reviewerName: result.reviewerName,
      rubricID: result.rubricID,
      rubricTitle: result.rubricTitle,
      deadline: reviewInfo.deadline,
      status: "not-started",
    };
    setPaper((prev) =>
      prev === null ? prev : { ...prev, reviews: [...prev.reviews, newReview] },
    );

    // Show the review link and PIN
    setNewReviewer({ reviewID: result.reviewID, pin: result.pin });

    // No error
    return undefined;
  }

  async function handleUnassignReviewer(reviewID: string) {
    setError(null);
    const { result, error } = await unassignReviewer(reviewID);
    if (error) {
      setError("data" in error ? error.data : error.cause);
      return;
    }

    // Remove the review from the paper
    setPaper((prev) =>
      prev === null
        ? prev
        : {
            ...prev,
            reviews: prev.reviews.filter(
              (review) => review.reviewID !== result.reviewID,
            ),
          },
    );
  }

  const title = paper.title?.trim() || `Paper ${paper.paperID}`;
  const pdfUrl = paper.paperUrl?.trim() || null;
  const publicationDate = formatPublicationDate(paper.publicationDate);
  const authors = paper.authors
    ? paper.authors.join(", ")
    : "No authors listed";
  const status = withdrawn
    ? "withdrawn"
    : closed
      ? "closed"
      : paper.reviews.length === 0
        ? "active"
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
        handleWithdrawPaper={handleWithdraw}
      />

      {error && (
        <Text c="red" size="sm" mt="sm">
          {error}
        </Text>
      )}

      {status !== "closed" && (
        <MantinePaper shadow="xs" withBorder p="xl">
          <AssignReviewer
            handleAssignReviewer={handleAssignReviewer}
            rubrics={publishedRubrics ?? []}
            rubricsLoading={publishedRubrics === null}
            rubricsError={rubricsError}
          />
        </MantinePaper>
      )}

      {paper.reviews.length > 0 && (
        <MantinePaper shadow="xs" withBorder p="xl">
          <Stack>
            <Group>
              <Title order={4}>Reviews</Title>
              <Badge color="gray" variant="light">
                {paper.reviews.length}
              </Badge>
            </Group>
            <ReviewTable
              reviews={paper.reviews}
              handleUnassignReviewer={handleUnassignReviewer}
            />
            <Group gap="xs">
              <CiCircleInfo color="gray" />
              <Text c="gray" size="sm">
                A review can be read once the reviewer completes it.
              </Text>
            </Group>
          </Stack>
        </MantinePaper>
      )}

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

type PaperStatus = "active" | "under-review" | "closed" | "withdrawn";

interface TitleRowProps {
  paperTitle: string;
  authors: string;
  publicationDate?: string;
  pdfUrl?: string;
  status: PaperStatus;
  handleClosePaper?: () => Promise<void>;
  handleWithdrawPaper?: () => Promise<void>;
}

function TitleRow({
  paperTitle,
  authors,
  publicationDate,
  pdfUrl,
  status,
  handleClosePaper,
  handleWithdrawPaper,
}: TitleRowProps) {
  // Modal for close paper
  const [cModalOpened, { open: cOpenModal, close: cCloseModal }] =
    useDisclosure(false);
  // Modal for withdraw paper
  const [wModalOpened, { open: wOpenModal, close: wCloseModal }] =
    useDisclosure(false);

  async function onClose() {
    if (!handleClosePaper) return;

    // Close paper then close confirmation modal
    await handleClosePaper();
    cCloseModal();
  }

  async function onWithdraw() {
    if (!handleWithdrawPaper) return;

    // Withdraw paper then close confirmation modal
    await handleWithdrawPaper();
    wCloseModal();
  }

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
          onClick={cOpenModal}
          disabled={handleClosePaper === undefined || status === "closed"}
        >
          Close Paper
        </Button>

        {status !== "withdrawn" && status !== "closed" && (
          <Button color="red" variant="outline" onClick={wOpenModal}>
            Withdraw paper
          </Button>
        )}
      </Group>

      {handleClosePaper !== undefined && (
        <ConfirmationModal
          opened={cModalOpened}
          closeModal={cCloseModal}
          action={onClose}
          infoText="Closing a paper prevents you from assigning any more reviewers. Only do this if you are done requesting reviews for this paper."
          confirmationText={paperTitle}
        />
      )}

      {handleWithdrawPaper !== undefined && (
        <ConfirmationModal
          opened={wModalOpened}
          closeModal={wCloseModal}
          action={onWithdraw}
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
  /** Published, non-deprecated rubrics to show in the rubric dropdown */
  rubrics: Rubric[];
  /** Whether `rubrics` is still being fetched */
  rubricsLoading: boolean;
  /** Whether fetching `rubrics` failed */
  rubricsError: boolean;
}

function AssignReviewer({
  handleAssignReviewer,
  rubrics,
  rubricsLoading,
  rubricsError,
}: AssignReviewerProps) {
  const [rubricIDValue, setRubricIDValue] = useState<string | null>(null);
  const [deadlineValue, setDeadlineValue] = useState("");
  const [reviewerNameValue, setReviewerNameValue] = useState("");
  const [reviewerEmailValue, setReviewerEmailValue] = useState("");
  const [isAssigning, setIsAssigning] = useState(false);
  const [errors, setErrors] = useState<AssignReviewerErrors>({});
  const [searchOpened, { open: openSearch, close: closeSearch }] =
    useDisclosure(false);
  // Rubrics selected from the search modal that aren't in `rubrics` (e.g. if the
  // pre-load failed), so the dropdown can still show their title
  const [extraRubrics, setExtraRubrics] = useState<Rubric[]>([]);

  const rubricOptions = [
    ...rubrics,
    ...extraRubrics.filter(
      (extra) => !rubrics.some((r) => r.rubricID === extra.rubricID),
    ),
  ].map((rubric) => ({ value: rubric.rubricID, label: rubric.title }));

  const rubricPlaceholder = rubricsLoading
    ? "Loading rubrics..."
    : rubricsError
      ? "Couldn't load rubrics, use Browse"
      : "Search published rubrics...";

  function clearError(field: keyof AssignReviewerErrors) {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function handleSelectFromSearch(rubric: Rubric) {
    if (!rubrics.some((r) => r.rubricID === rubric.rubricID)) {
      setExtraRubrics((prev) => [...prev, rubric]);
    }
    setRubricIDValue(rubric.rubricID);
    clearError("rubricID");
    closeSearch();
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    // Prevent page reload
    event.preventDefault();

    // Select's input is read-only, so the browser doesn't enforce `required`
    if (!rubricIDValue) {
      setErrors({ rubricID: "Select a rubric" });
      return;
    }

    // Disable assign button while in progress
    setIsAssigning(true);
    setErrors({});

    // Blank optional fields are sent as undefined, since the backend rejects ""
    const result = await handleAssignReviewer({
      rubricID: rubricIDValue,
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
    setRubricIDValue(null);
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
          own copy of the chosen rubric. The name and email are optional and
          only help you tell the reviews apart.
        </Text>
      </Stack>
      <form onSubmit={handleSubmit}>
        <Group align="flex-start">
          <Group
            gap="xs"
            align="flex-start"
            wrap="nowrap"
            style={{ flex: 1, minWidth: 0 }}
          >
            <Select
              radius="sm"
              label="Rubric"
              placeholder={rubricPlaceholder}
              data={rubricOptions}
              value={rubricIDValue}
              onChange={(value) => {
                setRubricIDValue(value);
                clearError("rubricID");
              }}
              error={errors.rubricID}
              disabled={rubricsLoading}
              searchable
              clearable
              nothingFoundMessage="No published rubrics match"
              withAsterisk
              style={{ flex: 1, minWidth: 0 }}
            />
            <Button
              variant="default"
              mt={25}
              leftSection={<CiSearch />}
              onClick={openSearch}
            >
              Browse
            </Button>
          </Group>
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

      {/* Full-screen rubric search in select mode. Body is a flex column so the
          search page can fill it and scroll only its results list */}
      <Modal
        opened={searchOpened}
        onClose={closeSearch}
        fullScreen
        title="Choose a rubric for this reviewer"
        styles={{
          content: { display: "flex", flexDirection: "column" },
          body: {
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
          },
        }}
      >
        <RubricSearchPage onSelect={handleSelectFromSearch} />
      </Modal>
    </Stack>
  );
}

interface ReviewTableProps {
  reviews: ReviewSummary[];
  handleUnassignReviewer: (reviewID: string) => void | Promise<void>;
}

/**
 * A table containing each of the reviews in `reviews`.
 * @prop reviews - the reviews to render, in the order they were assigned
 * @prop handleUnassignReviewer - called with the review's ID when Unassign is clicked
 */
function ReviewTable({ reviews, handleUnassignReviewer }: ReviewTableProps) {
  const tableRows = reviews.map((review, index) => (
    <ReviewTableRow
      key={review.reviewID}
      review={review}
      reviewerNumber={index + 1}
      handleUnassign={() => handleUnassignReviewer(review.reviewID)}
    />
  ));

  return (
    <Table>
      <Table.Thead
        style={{
          backgroundColor:
            "light-dark(var(--mantine-color-gray-2), var(--mantine-color-dark-6))",
        }}
      >
        <Table.Tr>
          <Table.Th>Reviewer</Table.Th>
          <Table.Th ta="left">Rubric</Table.Th>
          <Table.Th ta="left">Deadline</Table.Th>
          <Table.Th ta="left">Status</Table.Th>
          <Table.Th ta="right">Action</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>{tableRows}</Table.Tbody>
    </Table>
  );
}

function ReviewTableRow({
  review,
  reviewerNumber,
  handleUnassign,
}: {
  review: ReviewSummary;
  reviewerNumber: number;
  handleUnassign: () => void | Promise<void>;
}) {
  const [isUnassigning, setIsUnassigning] = useState(false);

  async function handleClick() {
    // Disables the unassign button while the review is being unassigned. Prevents
    // user from sending multiple unassign requests
    setIsUnassigning(true);
    await handleUnassign();
    setIsUnassigning(false);
  }

  const reviewerName =
    review.reviewerName?.trim() || `Reviewer ${reviewerNumber} (no name given)`;

  return (
    <Table.Tr>
      <Table.Td>{reviewerName}</Table.Td>
      <Table.Td ta="left">
        <Anchor c="dark" href={`/rubrics/?id=${review.rubricID}`}>
          {review.rubricTitle}
        </Anchor>
      </Table.Td>
      <Table.Td ta="left">
        {formatPublicationDate(review.deadline) ?? "—"}
      </Table.Td>
      <Table.Td ta="left">
        <ReviewStatusBubble status={review.status} />
      </Table.Td>
      <Table.Td ta="right">
        <Group justify="flex-end">
          <Button
            variant="outline"
            color="dark"
            component={Link}
            href={`/reviews/?id=${review.reviewID}`}
            disabled={review.status !== "completed"}
          >
            Read review
          </Button>
          {review.status === "not-started" && (
            <Button
              variant="outline"
              color="red"
              disabled={isUnassigning}
              onClick={handleClick}
            >
              Unassign
            </Button>
          )}
        </Group>
      </Table.Td>
    </Table.Tr>
  );
}

function ReviewStatusBubble({ status }: { status: ReviewStatus }) {
  switch (status) {
    case "not-started":
      return (
        <Badge color="gray" variant="light">
          Not started
        </Badge>
      );
    case "in-progress":
      return (
        <Badge color="blue" variant="light">
          In progress
        </Badge>
      );
    case "completed":
      return (
        <Badge color="green" variant="light">
          Completed
        </Badge>
      );
  }
}

// date only, avoids tz shift
function formatPublicationDate(value?: string | null): string | null {
  if (!value) return null;
  const datePart = /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0];
  if (!datePart) return value;
  const date = dayjs(datePart);
  return date.isValid() ? date.format("MMM D, YYYY") : value;
}
