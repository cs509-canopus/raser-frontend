import { request, Result } from "./request";

// Assign reviewer

export interface ReviewInfo {
  rubricID: string;
  deadline: string; // YYYY-MM-DD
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
