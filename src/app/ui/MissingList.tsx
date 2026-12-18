// For grown-ups: what this browser is missing, in words (backlog B8).
import { FEATURE_WORDS, missing, type Support } from "../support.ts";

/** For grown-ups: exactly what this browser is missing. */
export function MissingList({ support }: { support: Support }) {
  const gone = missing(support);
  if (!gone.length) return null;
  return (
    <details>
      <summary>For grown-ups: what this browser is missing</summary>
      <ul data-testid="missing">
        {gone.map((f) => <li key={f}>{FEATURE_WORDS[f]}</li>)}
      </ul>
    </details>
  );
}
