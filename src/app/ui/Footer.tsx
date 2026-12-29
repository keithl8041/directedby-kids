// The foot of every page outside the editor: the pages for grown-ups, and how to reach us.
import { BUILD, CONTACT } from "../../site.ts";

export function Footer() {
  return (
    <footer className="site-footer">
      <nav aria-label="About this site">
        <a href="#/grown-ups">For grown-ups</a>
        <a href="#/privacy">Privacy</a>
        <a href="#/credits">Credits</a>
        <a href={`mailto:${CONTACT}`}>Contact</a>
      </nav>
      <p className="note">
        Version {BUILD} · <a href="https://www.psyclone.co.za/#directed-by-kids" target="_blank" rel="noopener">by psyclone</a>
      </p>
    </footer>
  );
}
