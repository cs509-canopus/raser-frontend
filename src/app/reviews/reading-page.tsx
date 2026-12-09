import { FullReview } from "@/types";

interface ReviewReadingPageProps {
  review: FullReview;
}

export function ReviewReadingPage({
  review: initialReview,
}: ReviewReadingPageProps) {
  // TODO: fetch associated rubric to get questions

  return (
    <div>
      <h1>Hello</h1>
    </div>
  );
}
