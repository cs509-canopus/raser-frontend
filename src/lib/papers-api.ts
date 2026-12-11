import { request, type Result } from "./request";

// Get paper

interface GetPaperResponse {
  journalID: string;
  issueID: string;
  paperID: string;
  title: string;
  isClosed: boolean;
  isWithdrawn: boolean;
  authors: string[];
  publicationDate: string | null;
  paperUrl: string | null;
  reviews: {
    reviewID: string;
    reviewerName: string | null;
    rubricID: string;
    rubricTitle: string;
    deadline: string | null; // YYYY-MM-DD
    status: "not-started" | "in-progress" | "completed";
  }[];
}

export function getPaper(paperId: string): Promise<Result<GetPaperResponse>> {
  return request<GetPaperResponse>("GET", `/papers/${paperId}`);
}

// Add paper

interface PaperInfo {
  title: string;
  authors: string[];
  publicationDate?: string;
  paperUrl?: string;
}

interface AddPaperResponse {
  journalID: string;
  issueID: string;
  paperID: string;
  title: string;
  authors: string[];
  publicationDate: string | null;
  paperUrl: string | null;
}

export function addPaper(
  issueId: string,
  paperInfo: PaperInfo,
): Promise<Result<AddPaperResponse>> {
  return request<AddPaperResponse>("POST", `/issues/${issueId}/papers`, {
    body: paperInfo,
  });
}

// Close paper

interface ClosePaperResponse {
  paperID: string;
}

export function closePaper(
  paperId: string,
): Promise<Result<ClosePaperResponse>> {
  return request<ClosePaperResponse>("POST", `/papers/${paperId}/close`);
}

// Withdraw paper

interface WithdrawPaperResponse {
  paperID: string;
}

export function withdrawPaper(
  paperId: string,
): Promise<Result<WithdrawPaperResponse>> {
  return request<WithdrawPaperResponse>("POST", `/papers/${paperId}/withdraw`);
}
