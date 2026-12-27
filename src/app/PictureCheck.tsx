// For a grown-up, before the first pictures go to the AI on this laptop (SPEC 8): exactly the
// pictures that will be sent, and a way to take any out.
import { useState } from "react";

export function PictureCheck({ pictures, onSend, onStop }: {
  pictures: { jpegBase64: string }[];
  onSend: (removed: ReadonlySet<number>) => void;
  onStop: () => void;
}) {
  const [removed, setRemoved] = useState<ReadonlySet<number>>(new Set());
  const left = pictures.length - removed.size;
  return (
    <div className="question-card" data-testid="picture-check">
      <h2>Fetch a grown-up!</h2>
      <p>
        Grown-ups: the AI helper is a computer program made by Anthropic. These pictures from the clips will be sent to it.
        Press a picture to leave it out. This is asked once on this laptop. After that, pictures from new clips are sent without asking.
      </p>
      <ul className="picture-check" aria-label="Pictures to send">
        {pictures.map((p, i) => {
          const out = removed.has(i);
          return (
            <li key={i}>
              <button type="button" aria-pressed={!out} aria-label={`Picture ${i + 1}: ${out ? "left out" : "will be sent"}`} onClick={() => {
                const next = new Set(removed);
                if (out) next.delete(i);
                else next.add(i);
                setRemoved(next);
              }}>
                <img src={`data:image/jpeg;base64,${p.jpegBase64}`} alt="" />
                <span>{out ? "Left out" : "✓ Send"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="actions">
        <button type="button" className="main" disabled={left === 0} onClick={() => onSend(removed)}>
          Send {left} {left === 1 ? "picture" : "pictures"}
        </button>
        <button type="button" onClick={onStop}>Don't send any</button>
      </div>
    </div>
  );
}
