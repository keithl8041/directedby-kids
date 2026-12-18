// Step 3: change anything. The film in order, then its look, words and sounds, working on
// the AI's film or on the directors' own.
import { useState } from "react";
import { AiNotesView } from "./AiNotesView.tsx";
import { CutStep } from "./CutStep.tsx";
import type { StepProps } from "./Editor.tsx";
import { LookPanel, SoundsPanel, WordsPanel } from "./MagicStep.tsx";
import { Message } from "./ui/Message.tsx";
import { Tabs } from "./ui/Tabs.tsx";

type Tab = "cut" | "look" | "words" | "sounds";
const TABS: { id: Tab; label: string }[] = [
  { id: "cut", label: "✂ Cut and order" },
  { id: "look", label: "🎨 Look" },
  { id: "words", label: "🔤 Words" },
  { id: "sounds", label: "🎵 Sounds" },
];

export function ChangeStep(props: StepProps) {
  const [tab, setTab] = useState<Tab>("cut");
  const { project } = props;
  return (
    <>
      {project.ai ? (
        <Message live={false}>
          <AiNotesView notes={project.ai} bin={project.bin} compact />
          <p className="note">That was the AI helper's idea. Change anything you like: it's your film.</p>
        </Message>
      ) : null}
      <Tabs label="Change it" items={TABS} current={tab} onChange={setTab} />
      {tab === "cut" ? <CutStep {...props} /> : null}
      {tab === "look" ? <LookPanel {...props} /> : null}
      {tab === "words" ? <WordsPanel {...props} /> : null}
      {tab === "sounds" ? <SoundsPanel {...props} /> : null}
    </>
  );
}
