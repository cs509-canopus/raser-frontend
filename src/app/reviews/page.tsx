"use client";

import { Suspense, useEffect, useState } from "react";
import { ReviewReadingPage } from "./reading-page";
import { ReviewingPage } from "./reviewer-page";
import { useSearchParams } from "next/navigation";
import { AccessReviewResponse, readReview } from "@/lib/reviews-api";
import { LoadingPage } from "@/components/LoadingPage";
import { FullReview } from "@/types";
import { AccessReviewPage } from "@/app/reviews/access-page";
import { useAuthenticator } from "@aws-amplify/ui-react";
import { CompletedReviewPage } from "./completed-page";

export default function ReviewPage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <ReviewRouter />
    </Suspense>
  );
}

function ReviewRouter() {
  const searchParams = useSearchParams();
  const reviewID = searchParams.get("id"); // string | null

  // No ID provided: nothing to show
  if (reviewID === null) {
    return <ReviewAccessError />;
  }

  // Keyed by ID so all fetch state resets whenever the ID changes
  return <ReviewGate key={reviewID} reviewID={reviewID} />;
}

// Logged in (journal editor): read the submitted review.
// Logged out (reviewer from an invite link): enter the PIN first.
function ReviewGate({ reviewID }: { reviewID: string }) {
  const { authStatus } = useAuthenticator((ctx) => [ctx.authStatus]);
  // const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState("");
  const [accessedReview, setAccessedReview] =
    useState<AccessReviewResponse | null>(null);

  if (authStatus === "authenticated") {
    return <ReviewView reviewID={reviewID} />;
  }

  if (accessedReview === null) {
    return (
      <AccessReviewPage
        reviewID={reviewID}
        onAccess={(review, pin) => {
          setAccessedReview(review);
          setPin(pin);
        }}
      />
    );
  }

  if (accessedReview.completed) {
    return <CompletedReviewPage review={accessedReview} />;
  }

  return <ReviewingPage reviewID={reviewID} pin={pin} />;
}

function ReviewView({ reviewID }: { reviewID: string }) {
  const [review, setReview] = useState<FullReview | null>(null);
  const [fetchFailed, setFetchFailed] = useState(false);

  // Retrieve review whenever reviewID changes
  useEffect(() => {
    let cancelled = false;

    const fetchReview = async () => {
      const { result, error } = await readReview(reviewID);
      if (cancelled) return;

      // Review is incomplete or not accessible by the logged in user
      if (error) {
        setFetchFailed(true);
        return;
      }

      setReview({
        reviewID: result.reviewID,
        rubricID: result.rubricID,
        paperID: result.paperID,
        deadline: result.deadline !== null ? new Date(result.deadline) : null,
        createdAt: new Date(result.createdAt),
        answers: result.answers,
        totalScore: result.totalScore,
        reviewerName: result.reviewerName,
        reviewerEmail: result.reviewerEmail,
      });
    };

    fetchReview();

    return () => {
      cancelled = true;
    };
  }, [reviewID]);

  if (fetchFailed) {
    return <ReviewAccessError />;
  }

  if (review === null) {
    return <LoadingPage loadingText="Loading review..." />;
  }

  return <ReviewReadingPage review={review} />;
}

function ReviewAccessError() {
  return (
    <div>
      <h1>Cannot access review</h1>
    </div>
  );
}
