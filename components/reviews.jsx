"use client";
import { useState } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { submitReview } from "@/app/actions";

const Stars = ({ value }) => (
  <span className="stars" role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star key={n} size={14} className={n <= value ? "on" : ""} />
    ))}
  </span>
);

export default function Reviews({ productId, reviews, signedIn }) {
  const [rating, setRating] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const router = useRouter();
  const average = reviews.length
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : 0;

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    setDone(false);
    try {
      const result = await submitReview({
        productId,
        rating,
        comment: new FormData(form).get("comment"),
      });
      if (result.error) setError(result.error);
      else {
        form.reset();
        setRating(0);
        setDone(true);
        router.refresh();
      }
    } catch {
      setError("Could not save your review. Try again.");
    }
    setBusy(false);
  }

  return (
    <section className="reviews" aria-labelledby="reviews-title">
      <p className="eyebrow">WHAT OTHERS THINK</p>
      <h2 id="reviews-title">Reviews</h2>
      {reviews.length > 0 && (
        <p className="review-average">
          <Stars value={Math.round(average)} /> {average.toFixed(1)} ·{" "}
          {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
        </p>
      )}
      <div className="reviews-layout">
        <div className="review-list">
          {reviews.length === 0 && (
            <p className="muted">No reviews yet. Be the first to share one.</p>
          )}
          {reviews.map((r) => (
            <article className="review-card" key={r.id}>
              <div className="review-head">
                <Stars value={r.rating} />
                <span className="muted">
                  {r.author}••• ·{" "}
                  {new Date(r.created_at).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    timeZone: "Asia/Kathmandu",
                  })}
                </span>
              </div>
              <p>{r.comment}</p>
            </article>
          ))}
        </div>
        {signedIn ? (
          <form onSubmit={submit} className="checkout-card form-stack">
            <h3>Leave a review</h3>
            <fieldset className="rating-input">
              <legend>Your rating</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
                  aria-pressed={rating === n}
                  onClick={() => setRating(n)}
                >
                  <Star size={24} className={n <= rating ? "on" : ""} />
                </button>
              ))}
            </fieldset>
            <label>
              Your review
              <textarea
                name="comment"
                rows="4"
                maxLength="1000"
                placeholder="How is it to use? Would you recommend it?"
                required
              />
            </label>
            <p className="fine-print">
              One review per product. Sending again updates your earlier one.
            </p>
            {error && (
              <p role="alert" className="message error">
                {error}
              </p>
            )}
            {done && (
              <p role="status" className="message success">
                Thank you, your review is up.
              </p>
            )}
            <button className="button" disabled={busy || !rating}>
              {busy ? "Posting…" : "Post review"}
            </button>
          </form>
        ) : (
          <p className="message">
            <Link href={`/login?next=/products/${productId}`}>Sign in</Link> to
            leave a review.
          </p>
        )}
      </div>
    </section>
  );
}
