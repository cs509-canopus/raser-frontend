import { useEffect, useState } from "react";
import { getPaper } from "@/lib/papers-api";
import { readReview, accessReview } from "@/lib/reviews-api";
import { getJournal } from "@/lib/journals-api";
import {
  Container,
  Stack,
  ThemeIcon,
  Title,
  Text,
  PinInput,
  Button,
  Group,
  Alert,
  Center,
} from "@mantine/core";
import styles from "../page.module.css";
import {
  HiOutlineCalendarDays,
  HiOutlineClock,
  HiOutlineLockClosed,
} from "react-icons/hi2";
import { HiOutlineExclamationCircle } from "react-icons/hi";

const PIN_LENGTH = 6;

interface AccessReviewResponse {
  reviewID: string;
  rubricID: string;
  paperID: string;
  answers: {
    score: number | null;
    reasoning: string | null;
  }[];
}

type AccessError =
  "incorrect-pin" | "expired" | "closed" | "server-error" | null;

function findErrorType(message: string): AccessError | "link-not-found" {
  const text = message.toLowerCase();
  if (text.includes("incorrect pin")) return "incorrect-pin";
  if (text.includes("not found") || text.includes("input error"))
    return "link-not-found";
  return "server-error";
}

interface AccessReviewProps {
  reviewID: string;
  onAccess: (review: AccessReviewResponse, pin: string) => void; // called when pin is accepted
}

export function AccessReviewPage({ reviewID, onAccess }: AccessReviewProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<AccessError>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [linkNotFound, setLinkNotFounded] = useState(false);

  // for description under "enter access pin"
  const [journalName, setJournalName] = useState<string | null>(null);
  const [paperTitle, setPaperTitle] = useState<string | null>(null);
  const [deadline, setDeadline] = useState<Date | null>(null);

  // fetch order: fetch review > paperID > paperName > issueID > journalID > journalName
  useEffect(() => {
    let cancelled = false;

    const fetchReviewDetails = async () => {
      // fetch review
      const { result: review, error: reviewError } = await readReview(reviewID);
      if (cancelled || reviewError) return;
      // fetch paper
      const { result: paper, error: paperError } = await getPaper(
        review.paperID,
      );
      if (cancelled || paperError) return;
      // fetch journal
      const { result: journal, error: journalError } = await getJournal(
        paper.journalID,
      );
      if (cancelled || journalError) return;

      // set info
      setDeadline(review.deadline !== null ? new Date(review.deadline) : null);
      setJournalName(journal.name);
      setPaperTitle(paper.title);
    };
    fetchReviewDetails();

    return () => {
      cancelled = true;
    };
  }, [reviewID]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pin.length !== PIN_LENGTH || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    const { result, error: accessError } = await accessReview(reviewID, pin);
    setIsSubmitting(false);

    if (accessError) {
      const errorType = findErrorType(
        typeof accessError === "string"
          ? accessError
          : JSON.stringify(accessError),
      );
      if (errorType === "link-not-found") {
        setLinkNotFounded(true);
        return;
      }
      setError(errorType);
      if (errorType === "incorrect-pin") setPin("");
      return;
    }

    onAccess(result, pin);
  }

  return (
    <Center>
      {linkNotFound ? (
        <LinkNotFound />
      ) : (
        <PinCard
          pin={pin}
          onPinChange={(value) => {
            setPin(value);
            if (error === "incorrect-pin" || error === "server-error") {
              setError(null);
            }
          }}
          error={error}
          isSubmitting={isSubmitting}
          onSubmit={handleSubmit}
          paperTitle={paperTitle}
          journalName={journalName}
          deadline={deadline}
        />
      )}
    </Center>
  );
}

interface PinCardProps {
  pin: string;
  onPinChange: (value: string) => void;
  error: AccessError;
  isSubmitting: boolean;
  onSubmit: (event: React.FormEvent) => void;
  paperTitle: string | null;
  journalName: string | null;
  deadline: Date | null;
}

function PinCard({
  pin,
  onPinChange,
  error,
  isSubmitting,
  onSubmit,
  paperTitle,
  journalName,
  deadline,
}: PinCardProps) {
  // check if expired or closed -> review cannot be opened
  const canEnterPin = error !== "expired" && error !== "closed";

  const deadlineText =
    deadline !== null
      ? deadline.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null;

  return (
    <Container className={styles.container}>
      <form onSubmit={onSubmit}>
        <Stack align="center" justify="space-between">
          <ThemeIcon size={44} radius="md" variant="light" color="gray">
            <HiOutlineLockClosed size={20} />
          </ThemeIcon>

          <Title className={styles.title}>Enter your review PIN</Title>

          <Text className={styles.text} ta="center">
            {paperTitle !== null && journalName !== null
              ? `You've been invited to review \"${paperTitle}\" for ${journalName}.`
              : "You've been invited to review a paper."}{" "}
            Enter the {PIN_LENGTH}-digit PIN the journal editor sent you with
            this link.
          </Text>

          <ProblemAlert error={error} />

          {canEnterPin && (
            <>
              <PinInput
                length={PIN_LENGTH}
                type="number"
                size="lg"
                oneTimeCode
                autoFocus
                value={pin}
                onChange={onPinChange}
                error={error === "incorrect-pin"}
                disabled={isSubmitting}
                aria-label="Review PIN"
              />
              <Button
                type="submit"
                className={styles.button}
                loading={isSubmitting}
                disabled={pin.length !== PIN_LENGTH}
              >
                Access
              </Button>
            </>
          )}

          <Group gap={6} justify="center">
            {deadlineText !== null && (
              <HiOutlineCalendarDays size={14} color="#868e96" />
            )}
            <Text className={styles.text} ta="center">
              {deadlineText !== null && `Review due ${deadlineText} \u00B7 `}
              Opened from your unique review link
            </Text>
          </Group>
        </Stack>
      </form>
    </Container>
  );
}

function ProblemAlert({ error }: { error: AccessError }) {
  if (error === "incorrect-pin") {
    return (
      <Alert
        w="100%"
        color="red"
        variant="light"
        icon={<HiOutlineExclamationCircle size={18} />}
      >
        That PIN does not match this review link. Check the {PIN_LENGTH}
        -digit PIN the journal editor sent you and try again.
      </Alert>
    );
  }
  if (error === "server-error") {
    return (
      <Alert
        w="100%"
        color="red"
        variant="light"
        icon={<HiOutlineExclamationCircle size={18} />}
      >
        We could not check you PIN right now. Please try again in a moment.
      </Alert>
    );
  }
  if (error === "expired") {
    return (
      <Alert
        w="100%"
        color="yellow"
        variant="light"
        icon={<HiOutlineClock size={18} />}
      >
        The review period for this paper has ended, so the rubric can no longer
        be opened. Contact the journal editor if you need more time.
      </Alert>
    );
  }
  if (error === "closed") {
    return (
      <Alert
        w="100%"
        color="gray"
        variant="light"
        icon={<HiOutlineLockClosed size={18} />}
      >
        The journal editor has closed this paper, so it no longer accepts
        reviews.
      </Alert>
    );
  }
}

function LinkNotFound() {
  return (
    <Stack align="center" gap="xs">
      <Title className={styles.title}>Review link not found</Title>
      <Text className={styles.text} ta="center">
        This link is missing or invalid. Check that you opened the full link the
        journal editor sent you
      </Text>
    </Stack>
  );
}
