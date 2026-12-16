import { describe, expect, it } from "vitest";
import { classifyFile, comparePaths, scanFiles } from "../../src/import/scan.ts";

describe("classifyFile", () => {
  it.each([
    ["DCIM/100MEDIA/MOV_0001.MP4", "video"],
    ["clip.mov", "video"],
    ["clip.webm", "video"],
    ["DCIM/100MEDIA/MOV_0001.AVI", "unsupported-video"],
    ["DCIM/100MEDIA/._MOV_0001.MP4", "ignore"],
    [".Trashes/OLD.MP4", "ignore"],
    [".Trash-1000/files/a.mp4", "ignore"],
    ["$RECYCLE.BIN/a.mp4", "ignore"],
    ["System Volume Information/a.mp4", "ignore"],
    ["DCIM/THUMBNAILS/a.mp4", "ignore"],
    ["README.TXT", "ignore"],
    [".DS_Store", "ignore"],
    ["DCIM/100MEDIA/IMG_0001.JPG", "ignore"],
  ])("%s is %s", (path, kind) => {
    expect(classifyFile(path).kind).toBe(kind);
  });
});

describe("scanFiles", () => {
  it("uses the folder path when there is one", () => {
    const f = new File(["x"], "MOV_0001.MP4");
    Object.defineProperty(f, "webkitRelativePath", { value: "card/DCIM/100MEDIA/MOV_0001.MP4" });
    const r = scanFiles([f, new File(["x"], "notes.txt")]);
    expect(r.videos.map((v) => v.path)).toEqual(["card/DCIM/100MEDIA/MOV_0001.MP4"]);
    expect(r.ignored).toEqual([{ path: "notes.txt", reason: "not a video" }]);
  });
});

it("sorts names naturally", () => {
  expect(["MOV_10.MP4", "MOV_2.MP4", "mov_1.mp4"].sort(comparePaths)).toEqual(["mov_1.mp4", "MOV_2.MP4", "MOV_10.MP4"]);
});
