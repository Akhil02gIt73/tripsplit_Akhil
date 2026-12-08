"use client";

import { useMemo, useState } from "react";
import { Lock, MessageSquarePlus, Star, ThumbsUp } from "lucide-react";
import { resolveStopBilingual } from "@/lib/travelGuide";
import type { Trip, TripMember } from "@/lib/types";
import type { TripAction } from "@/lib/mutations";

interface PostTripReviewsSectionProps {
  trip: Trip;
  activeMember: TripMember;
  memberMap: Map<string, TripMember>;
  busy: boolean;
  onAction: (action: TripAction) => Promise<void>;
}

export default function PostTripReviewsSection({
  trip,
  activeMember,
  memberMap,
  busy,
  onAction,
}: PostTripReviewsSectionProps) {
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewHighlightStop, setReviewHighlightStop] = useState("");

  const isAdmin = activeMember.role === "admin";

  const sortedReviews = useMemo(
    () =>
      [...(trip.reviews ?? [])].sort(
        (a, b) =>
          b.upvoterIds.length - a.upvoterIds.length ||
          b.createdAt.localeCompare(a.createdAt)
      ),
    [trip.reviews]
  );

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    await onAction({
      type: "ADD_TRIP_REVIEW",
      actorId: activeMember.id,
      payload: {
        rating: reviewRating,
        comment: reviewComment.trim(),
        highlightStop: reviewHighlightStop || undefined,
      },
    });
    setReviewComment("");
    setReviewHighlightStop("");
    setReviewRating(5);
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
            <MessageSquarePlus className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Post-Trip Reviews &amp; Highlights
            </h3>
            <p className="text-xs text-slate-500">
              Share favorite memories &amp; comments after the trip — members can upvote reviews they love.
            </p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
          {sortedReviews.length} review{sortedReviews.length === 1 ? "" : "s"}
        </span>
      </div>

      {trip.status !== "closed" ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5">
          <div>
            <p className="text-xs font-bold text-slate-800">
              Trip Reviews unlock once the trip is closed.
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              When your group wraps up the trip, the Trip Admin can close it to finalize settlement and open the review wall.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onAction({ type: "CLOSE_TRIP", actorId: activeMember.id })
              }
              className="dock-btn inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <Lock className="h-3.5 w-3.5" />
              Close Trip &amp; Unlock Reviews
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          <form
            onSubmit={handleSubmitReview}
            className="no-print space-y-3 rounded-2xl border border-amber-200 bg-amber-50/40 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                Leave a Trip Review as {activeMember.name}
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-0.5 transition hover:scale-110"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`h-4 w-4 ${
                        star <= reviewRating
                          ? "fill-amber-400 text-amber-500"
                          : "text-slate-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={2}
              required
              placeholder="Share what made this trip memorable, favorite stops, or tips for next time..."
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-amber-500"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={reviewHighlightStop}
                onChange={(e) => setReviewHighlightStop(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium outline-none"
              >
                <option value="">Favorite Stop (Optional)</option>
                {trip.stops.map((s) => (
                  <option key={s.id} value={s.name}>
                    {resolveStopBilingual(s).combinedLabel}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={busy}
                className="dock-btn inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Post Review
              </button>
            </div>
          </form>

          {sortedReviews.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
              Be the first member to share your thoughts about {trip.name}!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {sortedReviews.map((rev) => {
                const author = memberMap.get(rev.authorId);
                const upvoted = rev.upvoterIds.includes(activeMember.id);
                return (
                  <div
                    key={rev.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white"
                            style={{
                              backgroundColor: author?.avatarColor ?? "#64748b",
                            }}
                          >
                            {author?.name?.[0]?.toUpperCase() ?? "?"}
                          </span>
                          <div>
                            <div className="text-xs font-bold text-slate-900">
                              {author?.name ?? "Member"}
                            </div>
                            <div className="flex items-center gap-0.5">
                              {Array.from({ length: 5 }).map((_, idx) => (
                                <Star
                                  key={idx}
                                  className={`h-3 w-3 ${
                                    idx < rev.rating
                                      ? "fill-amber-400 text-amber-500"
                                      : "text-slate-300"
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        {rev.highlightStop && (
                          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                            Fav: {rev.highlightStop}
                          </span>
                        )}
                      </div>

                      <p className="mt-2.5 text-xs leading-relaxed text-slate-700">
                        {rev.comment}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5">
                      <span className="text-[10px] text-slate-400">
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onAction({
                            type: "TOGGLE_REVIEW_UPVOTE",
                            actorId: activeMember.id,
                            payload: { reviewId: rev.id },
                          })
                        }
                        className={`dock-btn inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-bold ${
                          upvoted
                            ? "border-brand-300 bg-brand-600 text-white shadow-sm"
                            : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700"
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        Upvote ({rev.upvoterIds.length})
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
