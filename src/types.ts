export interface JournalSummary {
  id: string;
  name: string;
  description: string | null;
  coverImage: string | null;
  issueCount: number;
}

/**
 * Response body for GetJournal lambda function at GET /journals/{journalID} on HTTP 200
 */
export interface Journal {
  journalID: string;
  name: string;
  description?: string;
  websiteUrl?: string;
  coverImage?: string;
  createdAt: Date;
  issues: { id: string }[];
}

/**
 * Response body for GetIssue lambda function at GET /issue/{issueID} on HTTP 200
 */
export interface Issue {
  journalID: string;
  issueID: string;
  volumeNumber: number;
  issueNumber: number;
  createdAt: Date;
  papers: { id: string }[];
}

/**
 * Response body for GetPaper lambda function at GET /papers/{paperID} on HTTP 200
 */
export interface Paper {
  journalID: string;
  issueID: string;
  paperID: string;
  title: string;
  isClosed: boolean;
  authors: string[];
  publicationDate: string | null;
  paperUrl: string | null;
  reviews: ReviewSummary[];
}

export type ReviewStatus = "not-started" | "in-progress" | "completed";

/**
 * Summary of a review assigned to a paper. Element of `reviews` in the GetPaper
 * response body.
 */
export interface ReviewSummary {
  reviewID: string;
  reviewerName: string | null;
  rubricID: string;
  rubricTitle: string;
  deadline: string | null; // YYYY-MM-DD
  status: ReviewStatus;
}

/**
 * Response body for GetIssue lambda function at GET /rubric/{rubricID} on HTTP 200
 */
export interface Rubric {
  rubricID: string;
  title: string;
  highQualityThreshold: number;
  lowQualityThreshold: number;
  questionCount: number;
  publicationDate: Date | null;
  replacedByID: string | null;
}

/**
 *
 */
export interface RubricQuestion {
  section: number;
  index: number;
  question: string | null;
  scoreExplanations: string[];
}

/**
 * Full rubric with questions. Response body for GetRubric function at GET /rubrics/{rubricID}
 */
export interface FullRubric {
  rubricID: string;
  designerID: string;
  title: string;
  questions: RubricQuestion[];
  highQualityThreshold: number;
  lowQualityThreshold: number;
  publicationDate: Date | null;
  isFavorite: boolean;
  replacedByID: string | null;
  createdAt: Date;
}

/**
 * Full review with answers. Response body for GetReview function at GET /reviews/{reviewID}
 */
export interface FullReview {
  reviewID: string;
  rubricID: string;
  paperID: string;
  deadline: Date | null;
  createdAt: Date;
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

// Incomplete review data returned from the backend for a reviewer to continue their review
export interface IncompleteReviewData {
  reviewID: string;
  completed: boolean;
  paperTitle: string;
  rubric: FullRubric;
  answers: FullReview["answers"];
}

export interface ErrorResponse {
  error: string;
}
