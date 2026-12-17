// Step 3: change anything. The Phase 1 editor (cutting, then look, words and sound),
// working on the AI's film or on the directors' own.
import { useState } from "react";
import { AiNotesView } from "./AiNotesView.tsx";
import { CutStep } from "./CutStep.tsx";
import type { StepProps } from "./Editor.tsx";
import { MagicStep } from "./MagicStep.tsx";

export function ChangeStep(props: StepProps) {
  const [tab, setTab] = useState<"cut" | "magic">("cut");
  const { project } = props;
  return (
    <>
      {project.ai ? (
        <section className="panel" aria-label="The AI helper's idea">
          <AiNotesView notes={project.ai} bin={project.bin} compact />
          <p className="note">That was the AI helper's idea. Change anything you like: it's your film.</p>
        </section>
      ) : null}
      <div className="subtabs change-tabs" role="tablist" aria-label="Change it">
        <button type="button" role="tab" aria-selected={tab === "cut"} aria-pressed={tab === "cut"} onClick={() => setTab("cut")}>✂ Cut and order</button>
        <button type="button" role="tab" aria-selected={tab === "magic"} aria-pressed={tab === "magic"} onClick={() => setTab("magic")}>✨ Look, words and sounds</button>
      </div>
      {tab === "cut" ? <CutStep {...props} /> : <MagicStep {...props} />}
    </>
  );
}
