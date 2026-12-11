import { CompletedReview } from "@/types";
import { request, Result } from "./request";

// Assign reviewer

export interface ReviewInfo {
  rubricID: string;
  deadline: string; // ISO timestamp
  reviewerName?: string;
  reviewerEmail?: string;
}

interface AssignReviewerResponse {
  reviewID: string;
  paperID: string;
  rubricID: string;
  rubricTitle: string;
  deadline: string; // ISO timestamp
  pin: string;
  reviewerName: string | null;
  reviewerEmail: string | null;
}

export function assignReviewer(
  paperID: string,
  reviewInfo: ReviewInfo,
): Promise<Result<AssignReviewerResponse>> {
  return request<AssignReviewerResponse>("POST", `/papers/${paperID}/reviews`, {
    body: reviewInfo,
  });
}

// Unassign reviewer

interface UnassignReviewerResponse {
  reviewID: string;
}

export function unassignReviewer(
  reviewID: string,
): Promise<Result<UnassignReviewerResponse>> {
  return request<UnassignReviewerResponse>("DELETE", `/reviews/${reviewID}`);
}

// Read review

interface ReadReviewResponse {
  reviewID: string;
  rubricID: string;
  paperID: string;
  deadline: string | null; // ISO timestamp
  createdAt: string; // ISO timestamp
  answers: {
    questionSection: number;
    questionIndex: number;
    score: number | null;
    reasoning: string | null;
  }[];
  totalScore: number | null;
  reviewerName: string | null;
  reviewerEmail: string | null;
}

export function readReview(
  reviewID: string,
): Promise<Result<ReadReviewResponse>> {
  return request<ReadReviewResponse>("GET", `/reviews/${reviewID}`);
}

// access review/ access rubric as a reviewer

/** Response body for an accessed review that has not been completed yet */
export interface InProgressReview {
  reviewID: string;
  rubricID: string;
  paperID: string;
  pin: string;
  completed: false;
  answers: {
    score: number | null;
    reasoning: string | null;
  }[];
}

export type AccessReviewResponse = InProgressReview | CompletedReview;

export function accessReview(
  reviewID: string,
  pin: string,
): Promise<Result<AccessReviewResponse>> {
  return request<AccessReviewResponse>("POST", `/reviews/${reviewID}/access`, {
    body: {
      pin: pin,
    },
  });
}
