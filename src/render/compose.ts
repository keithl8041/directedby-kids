// Draws the words for a frame: title cards and captions. Shared by the preview
// player and the export worker, so both show exactly the same thing.
import type { TitleShot } from "../film/film.ts";
import { drawCaption, drawCard } from "./titles.ts";

export class Words {
  private cardCanvas: OffscreenCanvas;
  private captionCanvas: OffscreenCanvas;
  private cardKey = "";
  private captionKey = "";

  constructor(readonly width: number, readonly height: number) {
    this.cardCanvas = new OffscreenCanvas(width, height);
    this.captionCanvas = new OffscreenCanvas(width, height);
  }

  /** The card for a title shot. Drawn again only when its words or style change. */
  card(shot: TitleShot): { source: OffscreenCanvas; key: string } {
    const credits = shot.id === "credits";
    const key = `${shot.style}|${credits}|${shot.text}`;
    if (key !== this.cardKey) {
      const ctx = this.cardCanvas.getContext("2d");
      if (!ctx) throw new Error("This laptop can't draw words");
      drawCard(ctx, this.width, this.height, shot.text, shot.style, credits);
      this.cardKey = key;
    }
    return { source: this.cardCanvas, key };
  }

  caption(text: string): { source: OffscreenCanvas; key: string } {
    const key = text;
    if (key !== this.captionKey) {
      const ctx = this.captionCanvas.getContext("2d");
      if (!ctx) throw new Error("This laptop can't draw words");
      drawCaption(ctx, this.width, this.height, text);
      this.captionKey = key;
    }
    return { source: this.captionCanvas, key };
  }
}
