// Something that takes a while: what's happening in words, a bar, and Stop.
// The same for copying clips, the AI helper making a film, and Make My Movie.
import type { ReactNode } from "react";

export function Progress({ text, fraction, onStop, note, testId }: {
  text: string;
  /** 0 to 1, or null when there's no way to know (the bar then moves by itself). */
  fraction: number | null;
  onStop?: () => void;
  note?: ReactNode;
  testId?: string;
}) {
  return (
    <div className="progress" data-testid={testId}>
      <p className="status" role="status">{text}</p>
      {fraction === null ? <progress /> : <progress max={1} value={fraction} />}
      {onStop || note ? (
        <div className="row">
          {onStop ? <button type="button" onClick={onStop}>Stop</button> : null}
          {note ? <span className="note">{note}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
