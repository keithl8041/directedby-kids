import { useEffect, useState } from "react";
import "./app/app.css";
import { Editor } from "./app/Editor.tsx";
import { FilmsList } from "./app/FilmsList.tsx";

/** "#/film/<id>" opens a film; anything else shows the list. Reloading keeps you where you were. */
function filmFromHash(): string | null {
  const m = /^#\/film\/([0-9a-f-]{36})$/.exec(location.hash);
  return m?.[1] ?? null;
}

export function App() {
  const [filmId, setFilmId] = useState(filmFromHash);
  useEffect(() => {
    const onHash = () => setFilmId(filmFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const open = (id: string | null) => {
    location.hash = id ? `#/film/${id}` : "";
  };
  if (!supported()) return <Unsupported />;
  return filmId ? <Editor key={filmId} filmId={filmId} onClose={() => open(null)} /> : <FilmsList onOpen={open} />;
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
