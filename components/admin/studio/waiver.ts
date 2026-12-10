import type { WaiverQuestionDef, WaiverSubmission, WaiverTemplateFull } from "./types";

export type AnswerLevel = "disqualifying" | "flagged" | "clear";
export type AnswerRow = { key: string; label: string; answer: string; level: AnswerLevel };

const HARD = new Set(["HARD_REJECT", "DISQUALIFY", "HARD", "REJECT", "CONTRAINDICATED"]);
const FLAG = new Set(["PRACTITIONER_FLAG", "FLAG", "REVIEW", "SOFT"]);

const truthy = (v: unknown) => v === true || (typeof v === "string" && ["yes", "true", "oui"].includes(v.toLowerCase())) || (Array.isArray(v) && v.length > 0);

/** Words for yes/no/empty answers in the active language (`t.common.yes`, `a.studio.answers.*`). */
export type AnswerWords = { yes: string; no: string; noAnswer: string; none: string };

const show = (v: unknown, w: AnswerWords): string => {
  if (v === true) return w.yes;
  if (v === false) return w.no;
  if (v === null || v === undefined || v === "") return w.noAnswer;
  if (Array.isArray(v)) return v.length ? v.join(", ") : w.none;
  return String(v);
};

const humanize = (key: string) => key.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/**
 * Lines up a submission's answers with its template and marks which answers raised a flag (practitioner
 * review) or rule the treatment out, using the same rule fields the backend evaluator reads.
 */
export function classifyAnswers(sub: WaiverSubmission, template: WaiverTemplateFull | null, words: AnswerWords): AnswerRow[] {
  const answers = sub.answers_json ?? {};
  const schema = template?.questions_schema_json ?? null;
  const questions: WaiverQuestionDef[] = schema?.questions ?? [];
  const hardKeys = new Set([...(schema?.hard_stop_keys ?? []), ...(schema?.disqualifying_keys ?? [])]);
  const flagKeys = new Set([...(schema?.practitioner_flag_keys ?? []), ...(schema?.flag_keys ?? [])]);
  const codes = new Set(sub.red_flag_codes.map((c) => c.toUpperCase()));
  const seen = new Set<string>();
  const rows: AnswerRow[] = [];

  for (const q of questions) {
    const key = q.id ?? q.key;
    if (!key) continue;
    seen.add(key);
    const ans = answers[key];
    const severity = String(q.severity ?? q.effect ?? "").toUpperCase();
    const isHard = HARD.has(severity) || Boolean(q.disqualifying || q.hard_disqualifying) || hardKeys.has(key);
    const isFlag = FLAG.has(severity) || Boolean(q.flag_for_practitioner) || flagKeys.has(key);
    const raised = truthy(ans);
    rows.push({
      key,
      label: q.label ?? humanize(key),
      answer: show(ans, words),
      level: raised ? (isHard ? "disqualifying" : isFlag ? "flagged" : "clear") : "clear",
    });
  }
  for (const [key, ans] of Object.entries(answers)) {
    if (seen.has(key)) continue;
    const raised = codes.has(key.toUpperCase()) && truthy(ans);
    rows.push({ key, label: humanize(key), answer: show(ans, words), level: raised ? (hardKeys.has(key) ? "disqualifying" : "flagged") : "clear" });
  }
  return rows;
}
