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
        Version {BUILD}
      </p>
      <a href="https://www.psyclone.co.za/#directed-by-kids" target="_blank" rel="noopener">
        <picture><source media="(prefers-reduced-motion: reduce)" srcSet="/by-psyclone-still.svg" /><img src="/by-psyclone.svg" alt="by psyclone" width="126" height="28" /></picture>
      </a>
    </footer>
  );
}
