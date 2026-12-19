import { useEffect, useState } from "react";
import "./app/app.css";
import { AiSetup } from "./app/AiSetup.tsx";
import { Editor } from "./app/Editor.tsx";
import { FilmsList } from "./app/FilmsList.tsx";
import { Message } from "./app/ui/Message.tsx";
import { level, missing, useSupport, type Support } from "./app/support.ts";
import { MissingList } from "./app/ui/MissingList.tsx";
import { loadPower } from "./power.ts";
import { tidyOnStart } from "./project/space.ts";

/** "#/film/<id>" opens a film; anything else shows the list. Reloading keeps you where you were. */
function filmFromHash(): string | null {
  const m = /^#\/film\/([0-9a-f-]{36})$/.exec(location.hash);
  return m?.[1] ?? null;
}

/**
 * The editor is being built on lab.directedby.kids (the lab build) and the dev server.
 * directedby.kids itself stays "coming soon" until the phase 3 checks are done (docs/phase-1.md).
 */
const EDITOR_LIVE = import.meta.env.MODE !== "production";

// Keep the editor working offline (backlog B10): only in a real build, never on the dev server,
// and only where the editor is live.
if (EDITOR_LIVE && import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
}

export function App() {
  return EDITOR_LIVE ? <EditorApp /> : <ComingSoon />;
}

function ComingSoon() {
  return (
    <main className="films">
      <h1 className="brand">Directed by Kids</h1>
      <p>A movie maker for young directors. Coming soon.</p>
      <p>
        <a className="button" href="https://lab.directedby.kids/">Try the editor while it's being built</a>
      </p>
    </main>
  );
}

/** Phones are too small for making films (Keith, 2026-12-18). Tablets and laptops carry on. */
const PHONE = "(max-width: 599px)";

function usePhone(): boolean {
  const [phone, setPhone] = useState(() => matchMedia(PHONE).matches);
  useEffect(() => {
    const m = matchMedia(PHONE);
    const on = () => setPhone(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return phone;
}

function EditorApp() {
  const phone = usePhone();
  const support = useSupport();
  const [powerLoaded, setPowerLoaded] = useState(false);
  useEffect(() => {
    void loadPower().finally(() => setPowerLoaded(true));
    void tidyOnStart();
  }, []);
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const onHash = () => setHash(location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const go = (to: string) => {
    location.hash = to;
  };
  if (phone) return <PhoneScreen />;
  if (!support || !powerLoaded) return null;
  // For tests and for grown-ups looking at the page: what this browser can do.
  document.documentElement.dataset.support = `${level(support)} ${missing(support).join(" ")}`.trim();
  if (level(support) === "none") return <Unsupported support={support} />;
  if (hash === "#/ai") return <AiSetup onClose={() => go("")} />;
  const filmId = filmFromHash();
  return filmId
    ? <Editor key={filmId} filmId={filmId} onClose={() => go("")} onAiSetup={() => go("#/ai")} />
    : <FilmsList onOpen={(id) => go(`#/film/${id}`)} onAiSetup={() => go("#/ai")} />;
}

function PhoneScreen() {
  const [copied, setCopied] = useState(false);
  return (
    <main className="films phone">
      <h1 className="brand">Directed by Kids</h1>
      <p className="status">🎬 Directed by Kids works best on a laptop.</p>
      <p>Making a film needs a bigger screen. Open this page on a laptop or computer. On a laptop, make this window wider.</p>
      <div className="actions row center">
        <button type="button" onClick={() => void navigator.clipboard?.writeText(location.origin + "/").then(() => setCopied(true), () => undefined)}>
          {copied ? "✅ Link copied" : "🔗 Copy the link to send to yourself"}
        </button>
      </div>
    </main>
  );
}

function Unsupported({ support }: { support: Support }) {
  return (
    <main className="films" data-testid="unsupported">
      <h1 className="brand">Directed by Kids</h1>
      <Message kind="problem" live={false}>Directed by Kids needs Chrome or Edge on a laptop for now. This browser can't make films yet.</Message>
      <MissingList support={support} />
    </main>
  );
}
