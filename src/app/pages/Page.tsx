// A page of words: privacy, the grown-ups' guide and credits. Works on phones and in every
// browser, because that's where grown-ups open the link.
import { useEffect, type ReactNode } from "react";
import { Footer } from "../ui/Footer.tsx";

export function Page({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    window.scrollTo(0, 0);
    const before = document.title;
    document.title = `${title} | Directed by Kids`;
    return () => {
      document.title = before;
    };
  }, [title]);
  return (
    <main className="films words-page">
      <p><a className="button" href="#/">← Directed by Kids</a></p>
      <h1>{title}</h1>
      {children}
      <Footer />
    </main>
  );
}
