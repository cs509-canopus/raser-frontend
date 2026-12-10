"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Badge,
  Button,
  Card,
  Group,
  List,
  Loader,
  Modal,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { DateInput } from "@mantine/dates";
import { useForm } from "@mantine/form";
import { useDisclosure } from "@mantine/hooks";
import Link from "next/link";
import { Issue, Paper } from "@/types";
import {
  addPaper,
  closePaper,
  getPaper,
  withdrawPaper,
} from "@/lib/papers-api";
import { deleteIssue, getIssue } from "@/lib/issues-api";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { getJournal } from "@/lib/journals-api";
import { PaperStatusBubble } from "@/components/PaperStatusBubble";

// title/authors/reviews are missing if the paper failed to load
type IssuePaper = Pick<Paper, "paperID"> &
  Partial<Pick<Paper, "title" | "authors" | "reviews">>;

export default function IssuePage() {
  return (
    <Suspense>
      <IssueDetail />
    </Suspense>
  );
}

function IssueDetail() {
  const issueId = useSearchParams().get("id") ?? "";
  const [issue, setIssue] = useState<Issue | null>(null);
  const [loading, setLoading] = useState(true);
  const [papers, setPapers] = useState<IssuePaper[]>([]);
  const [closedIds, setClosedIds] = useState<Set<string>>(new Set());
  const [withdrawnIds, setWithdrawnIds] = useState<Set<string>>(new Set());
  const [modalOpened, { open: openModal, close: closeModal }] =
    useDisclosure(false);
  const [error, setError] = useState<string | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [journalName, setJournalName] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchAllData = async () => {
      // Get issue info
      const { result, error } = await getIssue(issueId);
      if (error) {
        if (!cancelled) {
          setError("data" in error ? error.data : error.cause);
          setLoading(false);
        }
        return;
      }
      if (cancelled) return;
      setIssue({ ...result, createdAt: new Date(result.createdAt) });

      // Fetch the parent journal
      getJournal(result.journalID).then(({ result: journal, error }) => {
        if (cancelled || error) return;
        setJournalName(journal.name);
      });

      // one GET per paper, no batch endpoint
      const fetched: IssuePaper[] = await Promise.all(
        result.papers.map(async ({ id: paperID }) => {
          const { result: paper, error: paperError } = await getPaper(paperID);
          if (paperError) return { paperID };
          if (paper.isWithdrawn)
            setWithdrawnIds((prev) => new Set(prev).add(paper.paperID));
          if (paper.isClosed)
            setClosedIds((prev) => new Set(prev).add(paper.paperID));
          return paper;
        }),
      );
      if (cancelled) return;
      // keep anything added while this was loading
      setPapers((prev) => [
        ...fetched,
        ...prev.filter((p) => !fetched.some((f) => f.paperID === p.paperID)),
      ]);
      setLoading(false);
    };

    fetchAllData();

    if (issue) {
      if (error) return;
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issueId]);

  const form = useForm({
    initialValues: {
      title: "",
      authors: "",
      publicationDate: null as string | null,
      paperUrl: "",
    },
    validate: {
      title: (value) =>
        value.trim().length === 0 ? "Title is required" : null,
    },
  });

  async function handleDeleteIssue() {
    const { error } = await deleteIssue(issueId);
    if (error) {
      setError("data" in error ? error.data : error.cause);
      return;
    }

    setIssue(null);
    window.location.reload();
  }

  async function handleAddPaper(values: typeof form.values) {
    setError(null);
    const { result, error } = await addPaper(issueId, {
      title: values.title,
      authors: values.authors
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean),
      publicationDate: values.publicationDate || undefined,
      paperUrl: values.paperUrl.trim() || undefined,
    });
    if (error) {
      setError("data" in error ? error.data : error.cause);
      return;
    }

    setPapers((prev) =>
      prev.some((p) => p.paperID === result.paperID) ? prev : [...prev, result],
    );
    form.reset();
    closeModal();
  }

  async function handleClose(paperId: string) {
    setClosingId(paperId);
    setError(null);
    const { error } = await closePaper(paperId);
    setClosingId(null);
    if (error) {
      setError("data" in error ? error.data : error.cause);
      return;
    }

    setClosedIds((prev) => new Set(prev).add(paperId));
  }

  async function handleWithdraw(paperId: string) {
    setClosingId(paperId);
    setError(null);
    const { result, error } = await withdrawPaper(paperId);
    if (error) {
      setError("data" in error ? error.data : error.cause);
      return;
    }
    setWithdrawnIds((prev) => new Set(prev).add(result.paperID));
    setClosingId(null);
  }

  const breadcrumbParts = [
    {
      label: "Journals",
    },
    {
      label: journalName ?? "Journal",
      href: `/journals/?id=${issue?.journalID}`,
    },
    {
      label: `Vol. ${issue?.volumeNumber}, No. ${issue?.issueNumber}`,
      href: `/issues/?id=${issue?.issueID}`,
    },
  ];

  return (
    <Stack p="lg" maw={720}>
      <Breadcrumbs parts={breadcrumbParts} />
      <Group justify="space-between">
        <Title order={2}>
          {issue
            ? `Volume ${issue.volumeNumber}, Issue ${issue.issueNumber}`
            : `Issue ${issueId}`}
        </Title>
        <Button color="red" variant="outline" onClick={handleDeleteIssue}>
          Delete issue
        </Button>
      </Group>

      <Group justify="space-between" mt="md">
        <Title order={4}>Papers</Title>
        <Button onClick={openModal}>Add paper</Button>
      </Group>

      {error && <Text c="red">{error}</Text>}

      {loading && papers.length === 0 ? (
        <Loader />
      ) : papers.length === 0 ? (
        <Text c="dimmed" size="sm">
          No papers in this issue yet.
        </Text>
      ) : (
        <List spacing="sm" listStyleType="none">
          {papers.map((paper) => {
            const closed = closedIds.has(paper.paperID);
            const withdrawn = withdrawnIds.has(paper.paperID);
            const hasReviewers = paper.reviews && paper.reviews.length > 0;
            const status = closed
              ? "closed"
              : withdrawn
                ? "withdrawn"
                : hasReviewers
                  ? "under-review"
                  : "active";
            return (
              <List.Item key={paper.paperID}>
                <Card withBorder padding="sm" radius="md">
                  <Group justify="space-between">
                    <div>
                      <Link href={`/papers?id=${paper.paperID}`}>
                        <Text fw={600}>
                          {paper.title?.trim() || `Paper ${paper.paperID}`}
                        </Text>
                      </Link>
                      {paper.authors && (
                        <Text size="xs" c="dimmed">
                          {paper.authors.join(", ") || "No authors listed"}
                        </Text>
                      )}
                    </div>
                    <Group>
                      <PaperStatusBubble status={status} />
                      {hasReviewers ? (
                        <Button
                          size="xs"
                          color="red"
                          variant="outline"
                          disabled={closed}
                          loading={closingId === paper.paperID}
                          onClick={() => handleClose(paper.paperID)}
                        >
                          Close
                        </Button>
                      ) : (
                        <Button
                          size="xs"
                          color="red"
                          variant="outline"
                          disabled={withdrawn}
                          loading={closingId === paper.paperID}
                          onClick={() => handleWithdraw(paper.paperID)}
                        >
                          Withdraw
                        </Button>
                      )}
                    </Group>
                  </Group>
                </Card>
              </List.Item>
            );
          })}
        </List>
      )}

      <Modal opened={modalOpened} onClose={closeModal} title="Add paper">
        <form onSubmit={form.onSubmit(handleAddPaper)}>
          <Stack>
            <TextInput
              label="Title"
              required
              {...form.getInputProps("title")}
            />
            <TextInput
              label="Authors"
              description="Comma-separated, optional"
              {...form.getInputProps("authors")}
            />
            <DateInput
              label="Publication date"
              description="Optional"
              valueFormat="YYYY-MM-DD"
              clearable
              {...form.getInputProps("publicationDate")}
            />
            <TextInput
              label="Paper URL"
              description="Optional"
              {...form.getInputProps("paperUrl")}
            />
            <Group justify="flex-end">
              <Button type="submit">Add</Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}
