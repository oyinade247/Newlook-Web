"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { Badge, Btn, EmptyState, InlineError, PageHeader, Panel, Skeleton, Textarea, errorMessage, useResource } from "@/components/admin/kit";
import type { StudioFeatures } from "@/components/admin/setup/types";
import { LotusMark } from "@/components/LotusMark";
import { api, ApiError } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";
import { transition } from "@/lib/motion";

type Proposal = { id: string; title: string; summary: string; method: string; path: string; body: unknown };
type ChatResponse = { reply: string; proposals: Proposal[]; stop_reason: string | null };
type ProposalState =
  | { status: "ready" }
  | { status: "applying" }
  | { status: "applied" }
  | { status: "dismissing" }
  | { status: "dismissed" }
  | { status: "failed"; message: string };
type Turn = { id: number; role: "user" | "assistant"; content: string; proposals?: Proposal[] };

const MAX_TURNS = 30;
const MAX_CHARS = 4000;


export default function AssistantPage() {
  return (
    <RequireAccess requires="ADMIN">
      <Assistant />
    </RequireAccess>
  );
}

function Assistant() {
  const { a } = useAdminT();
  const m = a.assistant;
  const features = useResource(() => api<StudioFeatures>("/admin/studio-features", { auth: true, cache: "no-store" }));
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [proposalState, setProposalState] = useState<Record<string, ProposalState>>({});
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length, pending]);

  const f = features.data;
  const off = switchedOff || (f ? !(f.ai_assistant_enabled && f.ai_assistant_configured) : false);

  const send = async (text: string) => {
    const content = text.trim().slice(0, MAX_CHARS);
    if (!content || pending) return;
    const userTurn: Turn = { id: nextId.current++, role: "user", content };
    const convo = [...turns, userTurn];
    // Keep the newest turns within the API's limit, always starting on the admin's message.
    let history = convo.slice(-MAX_TURNS);
    while (history.length && history[0]!.role !== "user") history = history.slice(1);
    setTurns(convo);
    setDraft("");
    setError(null);
    setPending(true);
    try {
      const res = await api<ChatResponse>("/admin/assistant/chat", {
        method: "POST",
        auth: true,
        body: { messages: history.map((t) => ({ role: t.role, content: t.content })) },
      });
      const note = res.stop_reason === "max_tokens" ? m.cutShort : "";
      setTurns((t) => [...t, { id: nextId.current++, role: "assistant", content: (res.reply || m.doneFallback) + note, proposals: res.proposals }]);
    } catch (e) {
      // Take the message back so it can be sent again without doubling up the history.
      setTurns((t) => t.filter((x) => x.id !== userTurn.id));
      setDraft(content);
      if (e instanceof ApiError && e.code === "AI_ASSISTANT_DISABLED") setSwitchedOff(true);
      else setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  };

  const apply = async (p: Proposal) => {
    setProposalState((s) => ({ ...s, [p.id]: { status: "applying" } }));
    try {
      await api(`/admin/assistant/proposals/${p.id}/apply`, { method: "POST", auth: true });
      setProposalState((s) => ({ ...s, [p.id]: { status: "applied" } }));
    } catch (e) {
      const message =
        e instanceof ApiError && e.code === "PROPOSAL_NOT_FOUND"
          ? m.proposalExpired
          : e instanceof ApiError && e.code === "AI_ASSISTANT_DISABLED"
            ? e.message
            : errorMessage(e);
      setProposalState((s) => ({ ...s, [p.id]: { status: "failed", message } }));
    }
  };

  const dismiss = async (p: Proposal) => {
    setProposalState((s) => ({ ...s, [p.id]: { status: "dismissing" } }));
    try {
      await api(`/admin/assistant/proposals/${p.id}`, { method: "DELETE", auth: true });
    } catch {
      /* already gone either way */
    }
    setProposalState((s) => ({ ...s, [p.id]: { status: "dismissed" } }));
  };

  const startOver = () => {
    setTurns([]);
    setError(null);
    setProposalState({});
    document.getElementById("assistant-input")?.focus();
  };

  if (features.loading && !f) {
    return (
      <>
        <PageHeader title={m.title} />
        <Panel>
          <Skeleton rows={3} />
        </Panel>
      </>
    );
  }
  if (features.error && !f) {
    return (
      <>
        <PageHeader title={m.title} />
        <InlineError error={features.error} onRetry={features.reload} />
      </>
    );
  }

  if (off) {
    const needsKey = f ? !f.ai_assistant_configured : false;
    return (
      <>
        <PageHeader title={m.title} description={m.descriptionOff} />
        <Panel>
          <div className="flex flex-col items-center px-2 py-8 text-center">
            <LotusMark size={44} />
            <EmptyState
              title={m.offTitle}
              body={
                needsKey ? m.offNeedsKey : m.offBody
              }
              action={
                <Link
                  href="/admin/settings?tab=alerts"
                  className="petal-sm inline-flex min-h-11 items-center justify-center bg-gradient-to-br from-magenta to-magenta-deep px-5 text-small font-medium text-pearl shadow-[0_8px_24px_-12px_rgb(255_30_138/0.8)]"
                >
                  {m.goToSettings}
                </Link>
              }
            />
          </div>
        </Panel>
      </>
    );
  }

  const left = MAX_CHARS - draft.length;

  return (
    <>
      <PageHeader
        title={m.title}
        description={m.description}
        actions={
          turns.length ? (
            <Btn variant="ghost" className="h-11" onClick={startOver} disabled={pending}>
              {m.startOver}
            </Btn>
          ) : undefined
        }
      />

      <div className="space-y-5">
        {!turns.length && !pending ? (
          <Panel>
            <div className="flex items-start gap-3">
              <LotusMark size={32} />
              <div className="min-w-0">
                <p className="font-display text-xl">{m.welcomeTitle}</p>
                <p className="mt-1 text-small text-ash">{m.welcomeBody}</p>
              </div>
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {m.suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void send(s)}
                  className="petal-sm min-h-11 border border-glass bg-charcoal-2 px-4 py-3 text-left text-small text-pearl transition-colors hover:border-magenta/60 hover:bg-magenta/10"
                >
                  {s}
                </button>
              ))}
            </div>
          </Panel>
        ) : null}

        <ol className="space-y-4" aria-live="polite">
          {turns.map((t) => (
            <motion.li key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={transition.petal} className={clsx("flex", t.role === "user" ? "justify-end" : "justify-start")}>
              {t.role === "user" ? (
                <div className="petal-sm max-w-[85%] border border-magenta/40 bg-magenta/12 px-4 py-3 text-small break-words whitespace-pre-wrap text-pearl md:max-w-[70%]">{t.content}</div>
              ) : (
                <div className="w-full max-w-3xl space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="mt-1 shrink-0">
                      <LotusMark size={22} />
                    </span>
                    <div className="min-w-0 flex-1 text-small leading-relaxed break-words whitespace-pre-wrap text-pearl">{t.content}</div>
                  </div>
                  {t.proposals?.length ? (
                    <div className="space-y-3 md:pl-[34px]">
                      {t.proposals.map((p) => (
                        <ProposalCard key={p.id} proposal={p} state={proposalState[p.id] ?? { status: "ready" }} onApply={() => void apply(p)} onDismiss={() => void dismiss(p)} />
                      ))}
                    </div>
                  ) : null}
                </div>
              )}
            </motion.li>
          ))}
          {pending ? (
            <li className="flex justify-start">
              <Thinking />
            </li>
          ) : null}
        </ol>

        {error ? <InlineError error={error} /> : null}
        <div ref={endRef} />

        <form
          className="sticky bottom-0 z-10 -mx-4 border-t border-glass bg-obsidian/90 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-xl md:mx-0 md:rounded-[1.25rem] md:border md:px-4"
          onSubmit={(e) => {
            e.preventDefault();
            void send(draft);
          }}
        >
          <label htmlFor="assistant-input" className="sr-only">
            {m.inputLabel}
          </label>
          <Textarea
            id="assistant-input"
            rows={2}
            value={draft}
            maxLength={MAX_CHARS}
            disabled={pending}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(draft);
              }
            }}
            placeholder={m.placeholder}
            className="resize-none"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-micro text-ash">{left < 400 ? m.charsLeft({ n: left }) : m.enterHint}</p>
            <Btn type="submit" variant="primary" className="h-11 shrink-0" disabled={pending || !draft.trim()}>
              {pending ? m.thinkingBtn : m.send}
            </Btn>
          </div>
        </form>
      </div>
    </>
  );
}

function Thinking() {
  const { a } = useAdminT();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="flex items-start gap-3" role="status">
      <span className="mt-1 shrink-0">
        <LotusMark size={22} />
      </span>
      <div className="petal-sm border border-glass bg-charcoal px-4 py-3">
        <span className="flex items-center gap-1.5" aria-hidden>
          {[0, 1, 2].map((i) => (
            <motion.span key={i} className="size-1.5 rounded-full bg-rose" animate={{ opacity: [0.25, 1, 0.25] }} transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }} />
          ))}
        </span>
        <p className="mt-2 text-micro text-ash">{seconds < 8 ? a.assistant.thinking : a.assistant.stillWorking({ s: seconds })}</p>
      </div>
    </div>
  );
}

function ProposalCard({ proposal, state, onApply, onDismiss }: { proposal: Proposal; state: ProposalState; onApply: () => void; onDismiss: () => void }) {
  const { a } = useAdminT();
  const m = a.assistant.proposal;
  const busy = state.status === "applying" || state.status === "dismissing";
  return (
    <motion.div
      layout
      transition={transition.petal}
      className={clsx(
        "petal border p-4 md:p-5",
        state.status === "applied" ? "border-rose/40 bg-rose/[0.06]" : state.status === "dismissed" ? "border-glass bg-transparent opacity-70" : "border-glass bg-charcoal",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-display text-lg break-words">{proposal.title}</p>
        {state.status === "applied" ? (
          <Badge tone="positive">{m.applied}</Badge>
        ) : state.status === "dismissed" ? (
          <Badge>{m.dismissed}</Badge>
        ) : state.status === "failed" ? (
          <Badge>{m.notApplied}</Badge>
        ) : (
          <Badge tone="attention">{m.suggested}</Badge>
        )}
      </div>
      {state.status !== "dismissed" ? <p className="mt-1.5 text-small break-words whitespace-pre-wrap text-ash">{proposal.summary}</p> : null}
      <AnimatePresence initial={false} mode="wait">
        {state.status === "applied" ? (
          <motion.p key="ok" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex items-center gap-2 text-small text-rose">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            {m.live}
          </motion.p>
        ) : state.status === "failed" ? (
          <motion.div key="fail" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3">
            <InlineError error={state.message} />
          </motion.div>
        ) : state.status === "ready" || busy ? (
          <motion.div key="actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 flex flex-wrap gap-2">
            <Btn variant="primary" className="h-11" onClick={onApply} disabled={busy}>
              {state.status === "applying" ? m.applying : m.apply}
            </Btn>
            <Btn variant="ghost" className="h-11" onClick={onDismiss} disabled={busy}>
              {state.status === "dismissing" ? m.dismissing : m.dismiss}
            </Btn>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}
