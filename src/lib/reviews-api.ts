import { request, Result } from "./request";

// Assign reviewer

export interface ReviewInfo {
  rubricID: string;
  deadline: string; // YYYY-MM-DD
  reviewerName?: string;
  reviewerEmail?: string;
}

interface AssignReviewerResponse {
  statusCode: number;
  reviewID: string;
  paperID: string;
  rubricID: string;
  deadline: Date;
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
