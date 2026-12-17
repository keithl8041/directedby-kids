// What the AI helper said about its film: the story it went for, why it chose each part,
// and what it left out. AI text is shown as text, never as HTML.
import type { AiNotes, BinClip } from "../project/project.ts";

const SECTION = { beginning: "Beginning", middle: "Middle", end: "End" } as const;

export function AiNotesView({ notes, bin, compact = false }: { notes: AiNotes; bin: BinClip[]; compact?: boolean }) {
  const name = (clipId: string) => bin.find((c) => c.clipId === clipId)?.name ?? "a clip";
  const parts = Object.values(notes.parts);
  return (
    <div className="ai-notes">
      <p className="status" data-testid="ai-summary">{notes.storySummary}</p>
      {compact ? null : (
        <>
          <ol className="ai-parts">
            {parts.map((p, i) => (
              <li key={i}><strong>{SECTION[p.section]}:</strong> {p.reason}</li>
            ))}
          </ol>
          {notes.unused.length ? (
            <details>
              <summary>Clips it left out ({notes.unused.length})</summary>
              <ul>
                {notes.unused.map((u) => <li key={u.clipId}>{name(u.clipId)}: {u.reason}</li>)}
              </ul>
            </details>
          ) : null}
        </>
      )}
    </div>
  );
}
