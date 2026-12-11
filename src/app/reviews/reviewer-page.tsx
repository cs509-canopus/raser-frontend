"use client";

import { useEffect, useState } from "react";
import {
  Container,
  Stack,
  Group,
  Paper,
  Title,
  Text,
  Divider,
  Button,
  Textarea,
  Select,
  Alert,
} from "@mantine/core";

import { FullRubric, FullReview, IncompleteReviewData} from "@/types";
import {
  getIncompleteReview,
  saveReviewAnswers,
  completeReview,
} from "@/lib/reviews-api";

import { LoadingPage } from "@/components/LoadingPage";

type ReviewAnswer = FullReview["answers"][number];

type ReviewingRubric = Pick<
  FullRubric,
  "title" | "questions"
>;

interface ReviewingPageProps {
  reviewID: string;
}

// Fetch all review information using only reviewID.
export function ReviewingPage({
  reviewID,
}: ReviewingPageProps) {
  const [review, setReview] =
    useState<IncompleteReviewData | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchReview() {
      try {
        const { result, error } =
          await getIncompleteReview(reviewID);

        if (cancelled) return;

        if (error || !result) {
          setError("Unable to retrieve this review.");
          return;
        }

        setReview(result as IncompleteReviewData);
      } catch (err) {
        console.error("Error retrieving review:", err);

        if (!cancelled) {
          setError("Unable to retrieve this review.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchReview();

    return () => {
      cancelled = true;
    };
  }, [reviewID]);

  if (loading) {
    return (
      <LoadingPage loadingText="Loading review..." />
    );
  }

  if (error || !review) {
    return (
      <Container size="lg" py="xl">
        <Alert color="red">
          {error ?? "Review not found."}
        </Alert>
      </Container>
    );
  }

  if (review.completed) {
    return (
      <Container size="lg" py="xl">
        <Alert color="green">
          This review has already been submitted.
        </Alert>
      </Container>
    );
  }

  return (
    <ReviewingForm
      reviewID={reviewID}
      rubric={review.rubric}
      paperTitle={review.paperTitle}
      initialAnswers={review.answers}
    />
  );
}

// Props for the actual editing form.
interface ReviewingFormProps {
  reviewID: string;
  rubric: ReviewingRubric;
  paperTitle: string;
  initialAnswers: ReviewAnswer[];
}

function ReviewingForm({
  reviewID,
  rubric,
  paperTitle,
  initialAnswers,
}: ReviewingFormProps) {
  const [answers, setAnswers] =
    useState<ReviewAnswer[]>(initialAnswers);

  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [completed, setCompleted] = useState(false);

  function getAnswer(
    section: number,
    index: number,
  ): ReviewAnswer {
    return (
      answers.find(
        (answer) =>
          answer.questionSection === section &&
          answer.questionIndex === index,
      ) ?? {
        questionSection: section,
        questionIndex: index,
        score: null,
        reasoning: null,
      }
    );
  }

  function updateAnswer(
    section: number,
    index: number,
    updates: Partial<ReviewAnswer>,
  ) {
    setAnswers((previous) => {
      const existing = previous.findIndex(
        (answer) =>
          answer.questionSection === section &&
          answer.questionIndex === index,
      );

      if (existing === -1) {
        return [
          ...previous,
          {
            questionSection: section,
            questionIndex: index,
            score: null,
            reasoning: null,
            ...updates,
          },
        ];
      }

      return previous.map((answer, i) =>
        i === existing
          ? { ...answer, ...updates }
          : answer,
      );
    });

    setSuccess(null);
  }

  async function handleSave() {
    if (saving || submitting || completed) return;

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await saveReviewAnswers(reviewID, answers);

      setSuccess("Your progress has been saved.");
    } catch (err) {
      console.error("Error saving review:", err);
      setError(
        "Unable to save your review. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit() {
    if (submitting || saving || completed) return;

    const missingAnswers = rubric.questions.filter(
      (question) => {
        const answer = getAnswer(
          question.section,
          question.index,
        );

        return (
          answer.score === null ||
          !answer.reasoning?.trim()
        );
      },
    );

    if (missingAnswers.length > 0) {
      setError(
        `Please provide a score and explanation for all questions. ${missingAnswers.length} question(s) remain incomplete.`,
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      // Save the latest answers before completing.
      await saveReviewAnswers(reviewID, answers);

      await completeReview(reviewID);

      setCompleted(true);
      setSuccess(
        "Your review has been submitted successfully.",
      );
    } catch (err) {
      console.error("Error submitting review:", err);
      setError(
        "Unable to submit your review. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const sections = [1, 2, 3, 4, 5];

  const answeredCount = rubric.questions.filter(
    (question) => {
      const answer = getAnswer(
        question.section,
        question.index,
      );

      return (
        answer.score !== null &&
        Boolean(answer.reasoning?.trim())
      );
    },
  ).length;

  return (
    <Container size="lg" py="xl">
      <Stack gap="lg">
        <Group justify="space-between">
          <Stack gap={4}>
            <Title order={2}>
              {rubric.title}
            </Title>

            <Text c="dimmed">
              Reviewing: {paperTitle}
            </Text>
          </Stack>

          <Text c="dimmed" size="sm">
            {answeredCount}/{rubric.questions.length} completed
          </Text>
        </Group>

        <Divider />

        {error && (
          <Alert color="red">
            {error}
          </Alert>
        )}

        {success && (
          <Alert color="green">
            {success}
          </Alert>
        )}

        {sections.map((section) => {
          const questions = rubric.questions
            .filter((q) => q.section === section)
            .sort((a, b) => a.index - b.index);

          if (questions.length === 0) return null;

          return (
            <Paper
              key={section}
              withBorder
              shadow="xs"
              p="lg"
            >
              <Stack gap="md">
                <Title order={3}>
                  Section {section}
                </Title>

                {questions.map((question) => {
                  const answer = getAnswer(
                    question.section,
                    question.index,
                  );

                  return (
                    <Paper
                      key={`${question.section}-${question.index}`}
                      withBorder
                      radius="md"
                      p="md"
                    >
                      <Stack gap="sm">
                        <Title order={5}>
                          Question {question.index + 1}
                        </Title>

                        <Text>
                          {question.question}
                        </Text>

                        <Divider />

                        <Title order={6}>
                          Rating Explanations
                        </Title>

                        {question.scoreExplanations.map(
                          (explanation, index) => (
                            <Paper
                              key={index}
                              p="sm"
                              radius="sm"
                              bg={
                                answer.score === index + 1
                                  ? "blue.0"
                                  : "gray.0"
                              }
                              withBorder
                            >
                              <Text fw={600} size="sm">
                                Score {index + 1}
                              </Text>

                              <Text size="sm">
                                {explanation ||
                                  "No explanation provided."}
                              </Text>
                            </Paper>
                          ),
                        )}

                        <Select
                          label="Your Score"
                          placeholder="Select a score"
                          data={[
                            { value: "1", label: "1" },
                            { value: "2", label: "2" },
                            { value: "3", label: "3" },
                            { value: "4", label: "4" },
                            { value: "5", label: "5" },
                          ]}
                          value={
                            answer.score?.toString() ?? null
                          }
                          onChange={(value) => {
                            if (value !== null) {
                              updateAnswer(
                                question.section,
                                question.index,
                                { score: Number(value) },
                              );
                            }
                          }}
                          disabled={completed}
                        />

                        <Textarea
                          label="Reasoning"
                          placeholder="Explain why you gave this question its score..."
                          minRows={3}
                          value={answer.reasoning ?? ""}
                          onChange={(event) =>
                            updateAnswer(
                              question.section,
                              question.index,
                              {
                                reasoning:
                                  event.currentTarget.value,
                              },
                            )
                          }
                          disabled={completed}
                        />
                      </Stack>
                    </Paper>
                  );
                })}
              </Stack>
            </Paper>
          );
        })}

        <Divider />

        {completed ? (
          <Title order={4} c="green">
            Review Submitted
          </Title>
        ) : (
          <Group justify="flex-end">
            <Button
              color="dark"
              variant="outline"
              onClick={handleSave}
              loading={saving}
              disabled={submitting}
            >
              Save Progress
            </Button>

            <Button
              color="green"
              onClick={handleSubmit}
              loading={submitting}
              disabled={saving}
            >
              Submit Review
            </Button>
          </Group>
        )}
      </Stack>
    </Container>
  );
}
