"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Lock,
  Megaphone,
  Pin,
  Plus,
  Trash2,
  Vote,
  X,
} from "lucide-react";
import type { Trip, TripMember } from "@/lib/types";
import type { TripAction } from "@/lib/mutations";

interface CommunityTabProps {
  trip: Trip;
  activeMember: TripMember;
  busy: boolean;
  onAction: (action: TripAction) => Promise<void>;
}

const PRIORITY_STYLE = {
  urgent: {
    badge: "bg-rose-100 text-rose-800 border-rose-200",
    border: "border-rose-200 bg-rose-50/40",
    label: "Urgent",
  },
  important: {
    badge: "bg-amber-100 text-amber-800 border-amber-200",
    border: "border-amber-200 bg-amber-50/40",
    label: "Important",
  },
  info: {
    badge: "bg-brand-50 text-brand-700 border-brand-200",
    border: "border-slate-200/80 bg-white",
    label: "Update",
  },
};

export default function CommunityTab({
  trip,
  activeMember,
  busy,
  onAction,
}: CommunityTabProps) {
  const isAdmin = activeMember.role === "admin";
  const memberMap = useMemo(
    () => new Map(trip.members.map((m) => [m.id, m])),
    [trip.members]
  );

  // Announcement composer state (Admin only)
  const [annTitle, setAnnTitle] = useState("");
  const [annMessage, setAnnMessage] = useState("");
  const [annPriority, setAnnPriority] = useState<"info" | "important" | "urgent">("important");
  const [annPinned, setAnnPinned] = useState(false);

  // Poll composer state
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollDescription, setPollDescription] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);

  const announcements = useMemo(
    () =>
      [...(trip.announcements ?? [])].sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      }),
    [trip.announcements]
  );

  const polls = useMemo(
    () =>
      [...(trip.polls ?? [])].sort((a, b) => {
        if (a.status !== b.status) return a.status === "open" ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      }),
    [trip.polls]
  );

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) return;
    await onAction({
      type: "ADD_ANNOUNCEMENT",
      actorId: activeMember.id,
      payload: {
        title: annTitle.trim(),
        message: annMessage.trim(),
        priority: annPriority,
        pinned: annPinned,
      },
    });
    setAnnTitle("");
    setAnnMessage("");
    setAnnPinned(false);
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!pollQuestion.trim() || cleaned.length < 2) return;
    await onAction({
      type: "CREATE_POLL",
      actorId: activeMember.id,
      payload: {
        question: pollQuestion.trim(),
        description: pollDescription.trim() || undefined,
        options: cleaned,
      },
    });
    setPollQuestion("");
    setPollDescription("");
    setPollOptions(["", ""]);
    setShowPollForm(false);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Admin Announcements Section */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
                <Megaphone className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Trip Announcements
                </h2>
                <p className="text-xs text-slate-500">
                  Official notices &amp; boarding updates from Trip Admins
                </p>
              </div>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
              {announcements.length}
            </span>
          </div>

          {/* Admin Announcement Composer */}
          {isAdmin ? (
            <form
              onSubmit={handlePostAnnouncement}
              className="mt-4 space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
            >
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Notify Group (Trip Admin)
              </div>
              <input
                type="text"
                required
                placeholder="Announcement title (e.g. Cab pickup at 8:30 AM)"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-brand-500"
              />
              <textarea
                rows={2}
                required
                placeholder="Share meeting point, train platform, ticket instructions..."
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-brand-500"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <select
                    value={annPriority}
                    onChange={(e) =>
                      setAnnPriority(e.target.value as "info" | "important" | "urgent")
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold outline-none"
                  >
                    <option value="info">Update</option>
                    <option value="important">Important</option>
                    <option value="urgent">Urgent</option>
                  </select>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-slate-600">
                    <input
                      type="checkbox"
                      checked={annPinned}
                      onChange={(e) => setAnnPinned(e.target.checked)}
                      className="rounded border-slate-300 text-brand-600"
                    />
                    Pin to top
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="dock-btn inline-flex items-center gap-1 rounded-xl bg-brand-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  Post Notice
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-500">
              Only Trip Admins can publish official announcements. Switch to an Admin persona to post a notice.
            </div>
          )}

          {/* Announcements Feed */}
          <div className="mt-4 space-y-3">
            {announcements.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                No announcements posted yet.
              </div>
            ) : (
              announcements.map((ann) => {
                const style = PRIORITY_STYLE[ann.priority] ?? PRIORITY_STYLE.info;
                const author = memberMap.get(ann.createdById);
                return (
                  <div
                    key={ann.id}
                    className={`rounded-2xl border p-4 transition ${style.border}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ann.pinned && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                            <Pin className="h-2.5 w-2.5" /> Pinned
                          </span>
                        )}
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.badge}`}
                        >
                          {style.label}
                        </span>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={busy}
                          title="Delete announcement"
                          onClick={() =>
                            onAction({
                              type: "DELETE_ANNOUNCEMENT",
                              actorId: activeMember.id,
                              payload: { announcementId: ann.id },
                            })
                          }
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-slate-900">
                      {ann.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">
                      {ann.message}
                    </p>
                    <div className="mt-2.5 text-[10px] font-medium text-slate-400">
                      Posted by {author?.name ?? "Admin"} ·{" "}
                      {new Date(ann.createdAt).toLocaleString()}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right: Group Voting Polls Section */}
      <div className="space-y-4 lg:col-span-7">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                <Vote className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Group Decision Voting Polls
                </h2>
                <p className="text-xs text-slate-500">
                  Vote as <strong>{activeMember.name}</strong> on hotels, dining spots, departure times &amp; activities
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPollForm((prev) => !prev)}
              className="dock-btn inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              New Poll
            </button>
          </div>

          {/* Create New Poll Drawer */}
          {showPollForm && (
            <form
              onSubmit={handleCreatePoll}
              className="mt-4 space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-950">
                  Create a Trip Decision Poll
                </span>
                <button
                  type="button"
                  onClick={() => setShowPollForm(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                required
                placeholder="Question (e.g. Which hotel should we book in Udaipur?)"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold outline-none focus:border-indigo-500"
              />
              <input
                type="text"
                placeholder="Optional context or budget note..."
                value={pollDescription}
                onChange={(e) => setPollDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-indigo-500"
              />
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      required={idx < 2}
                      placeholder={`Option ${idx + 1}`}
                      value={opt}
                      onChange={(e) =>
                        setPollOptions((prev) =>
                          prev.map((v, i) => (i === idx ? e.target.value : v))
                        )
                      }
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setPollOptions((prev) => [...prev, ""])}
                  className="text-xs font-bold text-indigo-700 hover:underline"
                >
                  + Add another option
                </button>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPollForm(false)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="dock-btn rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                >
                  Launch Poll
                </button>
              </div>
            </form>
          )}

          {/* Polls List */}
          <div className="mt-4 space-y-4">
            {polls.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
                No polls yet. Create a poll so everyone can vote on stops, stays, or meal plans.
              </div>
            ) : (
              polls.map((poll) => {
                const totalVotes = poll.options.reduce(
                  (acc, o) => acc + o.voterIds.length,
                  0
                );
                const maxVotes = Math.max(
                  0,
                  ...poll.options.map((o) => o.voterIds.length)
                );
                const creator = memberMap.get(poll.createdById);

                return (
                  <div
                    key={poll.id}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">
                            {poll.question}
                          </h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              poll.status === "open"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {poll.status === "open" ? "Open for Voting" : "Closed"}
                          </span>
                        </div>
                        {poll.description && (
                          <p className="mt-1 text-xs text-slate-500">
                            {poll.description}
                          </p>
                        )}
                      </div>

                      {isAdmin && poll.status === "open" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onAction({
                              type: "CLOSE_POLL",
                              actorId: activeMember.id,
                              payload: { pollId: poll.id },
                            })
                          }
                          className="dock-btn inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          <Lock className="h-3 w-3" /> Close Poll
                        </button>
                      )}
                    </div>

                    <div className="mt-3 space-y-2">
                      {poll.options.map((opt) => {
                        const myVote = opt.voterIds.includes(activeMember.id);
                        const pct =
                          totalVotes > 0
                            ? Math.round((opt.voterIds.length / totalVotes) * 100)
                            : 0;
                        const isLeading =
                          maxVotes > 0 && opt.voterIds.length === maxVotes;

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={busy || poll.status === "closed"}
                            onClick={() =>
                              onAction({
                                type: "VOTE_POLL",
                                actorId: activeMember.id,
                                payload: { pollId: poll.id, optionId: opt.id },
                              })
                            }
                            className={`dock-btn relative w-full overflow-hidden rounded-xl border p-3 text-left transition disabled:cursor-default ${
                              myVote
                                ? "border-brand-400 bg-white ring-2 ring-brand-100"
                                : "border-slate-200 bg-white hover:border-slate-300"
                            }`}
                          >
                            {/* Progress fill bar */}
                            <div
                              className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-300 ${
                                myVote
                                  ? "bg-brand-100/70"
                                  : isLeading && poll.status === "closed"
                                    ? "bg-emerald-100/70"
                                    : "bg-slate-100/80"
                              }`}
                              style={{ width: `${pct}%` }}
                            />

                            <div className="relative flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                                {myVote && (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" />
                                )}
                                <span>{opt.label}</span>
                                {isLeading && poll.status === "closed" && (
                                  <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                    Winner
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <div className="flex -space-x-1">
                                  {opt.voterIds.map((vid) => {
                                    const m = memberMap.get(vid);
                                    return (
                                      <span
                                        key={vid}
                                        title={m?.name ?? vid}
                                        className="flex h-5 w-5 items-center justify-center rounded-full border border-white text-[9px] font-bold text-white"
                                        style={{
                                          backgroundColor: m?.avatarColor ?? "#64748b",
                                        }}
                                      >
                                        {m?.name?.[0]?.toUpperCase() ?? "?"}
                                      </span>
                                    );
                                  })}
                                </div>
                                <span className="min-w-[44px] text-right font-mono text-xs font-bold text-slate-700">
                                  {pct}% ({opt.voterIds.length})
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
                      <span>
                        Started by {creator?.name ?? "Member"} · {totalVotes} vote
                        {totalVotes === 1 ? "" : "s"} cast
                      </span>
                      {poll.status === "open" && (
                        <span>Click any option to vote or change your vote</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
