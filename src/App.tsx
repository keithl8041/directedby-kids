import { useEffect, useState } from "react";
import "./app/app.css";
import { AiSetup } from "./app/AiSetup.tsx";
import { Editor } from "./app/Editor.tsx";
import { FilmsList } from "./app/FilmsList.tsx";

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

function EditorApp() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const onHash = () => setHash(location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const go = (to: string) => {
    location.hash = to;
  };
  if (!supported()) return <Unsupported />;
  if (hash === "#/ai") return <AiSetup onClose={() => go("")} />;
  const filmId = filmFromHash();
  return filmId
    ? <Editor key={filmId} filmId={filmId} onClose={() => go("")} onAiSetup={() => go("#/ai")} />
    : <FilmsList onOpen={(id) => go(`#/film/${id}`)} onAiSetup={() => go("#/ai")} />;
}

/** Checks for what the editor needs, not for a browser name (SPEC 7). */
function supported(): boolean {
  return typeof VideoEncoder !== "undefined" && typeof OffscreenCanvas !== "undefined" && !!navigator.storage?.getDirectory;
}

function Unsupported() {
  return (
    <main className="films">
      <h1 className="brand">Directed by Kids</h1>
      <p className="message warn">This browser can't make films yet. Please use Chrome or Edge on a laptop or desktop computer.</p>
    </main>
  );
}
