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
  Stack,
  Text,
  Title,
} from "@mantine/core";
import dayjs from "dayjs";
import { Paper } from "@/types";
import { closePaper, getPaper } from "@/lib/papers-api";
import { getIssue } from "@/lib/issues-api";
import { getJournal } from "@/lib/journals-api";
import { Breadcrumbs } from "@/components/Breadcrumbs";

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

  const title = paper.title?.trim() || `Paper ${paper.paperID}`;
  const pdfUrl = paper.paperUrl?.trim() || null;
  const publicationDate = formatPublicationDate(paper.publicationDate);
  const authors = paper.authors
    ? paper.authors.join(", ") || "No authors listed"
    : null;
  const details = [authors, publicationDate].filter(Boolean).join(" · ");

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
    <Stack p="lg" maw={960}>
      <Breadcrumbs parts={breadcrumbParts} />
      <Card withBorder padding="lg" radius="md">
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Stack gap={4}>
            <Group gap="sm" align="center">
              <Title order={2}>{title}</Title>
              <Badge variant="light" color={closed ? "red" : "green"}>
                {closed ? "Closed" : "Active"}
              </Badge>
            </Group>
            {details && (
              <Text size="sm" c="dimmed">
                {details}
              </Text>
            )}
          </Stack>

          <Group gap="sm" wrap="nowrap">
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
              color="red"
              variant="outline"
              disabled={closed}
              loading={closing}
              onClick={handleClose}
            >
              {closed ? "Closed" : "Close paper"}
            </Button>
          </Group>
        </Group>

        <List mt="md" spacing="xs" size="sm">
          <List.Item>Issue: {paper.issueID}</List.Item>
          <List.Item>Journal: {paper.journalID}</List.Item>
          <List.Item>
            Reviews:{" "}
            {paper.reviews.length > 0 ? paper.reviews.join(", ") : "None yet"}
          </List.Item>
        </List>

        {error && (
          <Text c="red" size="sm" mt="sm">
            {error}
          </Text>
        )}
      </Card>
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
