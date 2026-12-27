// The picture guide for getting clips off the camera (SPEC 4.7, step 1). Our own simple
// drawings, never the camera maker's. Separate Mac and Windows pictures of the folder window.
// The camera's drive name is a guess until the real camera arrives (SPEC 13).
import { useState } from "react";

type System = "mac" | "windows";

function guessSystem(): System {
  const p = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? "";
  return /mac/i.test(p) ? "mac" : "windows";
}

const ink = "#1e1b4b";
const indigo = "#4f46e5";
const yellow = "#ffd23f";

function PlugIn() {
  return (
    <svg viewBox="0 0 220 120" role="img" aria-label="A cable going from the camera into the laptop">
      <rect x="10" y="20" width="110" height="70" rx="6" fill="#fff" stroke={ink} strokeWidth="4" />
      <rect x="20" y="30" width="90" height="50" fill="#dff1ff" />
      <path d="M0 98 H130 L120 90 H10 Z" fill="#ccc" stroke={ink} strokeWidth="3" />
      <rect x="160" y="40" width="50" height="38" rx="6" fill={indigo} stroke={ink} strokeWidth="3" />
      <circle cx="185" cy="59" r="11" fill={yellow} stroke={ink} strokeWidth="3" />
      <path d="M128 92 C150 110, 150 70, 160 66" fill="none" stroke={ink} strokeWidth="5" />
    </svg>
  );
}

function SwitchOn() {
  return (
    <svg viewBox="0 0 220 120" role="img" aria-label="The camera with its power button being pressed">
      <rect x="55" y="30" width="110" height="76" rx="10" fill={indigo} stroke={ink} strokeWidth="4" />
      <circle cx="110" cy="68" r="24" fill={yellow} stroke={ink} strokeWidth="4" />
      <circle cx="110" cy="68" r="10" fill={ink} />
      <rect x="130" y="18" width="24" height="14" rx="4" fill="#ec4899" stroke={ink} strokeWidth="3" />
      <path d="M142 2 V14 M128 6 L134 14 M156 6 L150 14" stroke={ink} strokeWidth="3" />
    </svg>
  );
}

function PressButton() {
  return (
    <svg viewBox="0 0 220 120" role="img" aria-label="Pressing the From my camera button on this page">
      <rect x="30" y="35" width="160" height="50" rx="14" fill={indigo} stroke={ink} strokeWidth="4" />
      <text x="110" y="67" textAnchor="middle" fontSize="18" fontWeight="700" fill="#fff" fontFamily="system-ui, sans-serif">From my camera</text>
      <path d="M150 74 L150 108 L160 98 L168 116 L174 113 L166 95 L180 95 Z" fill="#fff" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

function FolderWindow({ system }: { system: System }) {
  const mac = system === "mac";
  return (
    <svg viewBox="0 0 320 170" role="img"
      aria-label={mac ? "The Mac folder window, with the camera under Locations on the left" : "The Windows folder window, with the camera under This PC on the left"}>
      <rect x="4" y="4" width="312" height="162" rx={mac ? 10 : 2} fill="#fff" stroke={ink} strokeWidth="3" />
      <rect x="4" y="4" width="312" height="24" rx={mac ? 10 : 2} fill={mac ? "#e9e6ef" : "#f3f3f3"} />
      {mac ? (
        <>
          <circle cx="20" cy="16" r="5" fill="#ff5f57" />
          <circle cx="36" cy="16" r="5" fill="#febc2e" />
          <circle cx="52" cy="16" r="5" fill="#28c840" />
        </>
      ) : (
        <text x="290" y="21" fontSize="14" fill={ink} fontFamily="system-ui, sans-serif">✕</text>
      )}
      <rect x="4" y="28" width="110" height="138" fill={mac ? "#f4f2f8" : "#fafafa"} />
      <g fontFamily="system-ui, sans-serif" fontSize="13" fill={ink}>
        <text x="14" y="50" fontWeight="700" fill="#777">{mac ? "Locations" : "This PC"}</text>
        <text x="20" y="72">{mac ? "Macintosh HD" : "Local Disk (C:)"}</text>
        <rect x="10" y="82" width="100" height="24" rx="5" fill={yellow} stroke={ink} strokeWidth="2" />
        <text x="18" y="99" fontWeight="700">{mac ? "⏏ NO NAME" : "USB Drive (D:)"}</text>
        <text x="20" y="128" fill="#777">{mac ? "Network" : "Network"}</text>
      </g>
      <g fontFamily="system-ui, sans-serif" fontSize="13" fill={ink}>
        <rect x="160" y="50" width="42" height="34" rx="3" fill="#8ec5f0" stroke={ink} strokeWidth="2" />
        <text x="181" y="102" textAnchor="middle">DCIM</text>
      </g>
      <path d="M118 94 L150 76" stroke="#ec4899" strokeWidth="4" markerEnd="url(#arrow)" />
      <defs>
        <marker id="arrow" markerWidth="8" markerHeight="8" refX="2" refY="4" orient="auto">
          <path d="M0 0 L8 4 L0 8 Z" fill="#ec4899" />
        </marker>
      </defs>
    </svg>
  );
}

export function CameraGuide({ startOpen = false }: { startOpen?: boolean }) {
  const [system, setSystem] = useState<System>(guessSystem);
  return (
    <details className="field guide" open={startOpen}>
      <summary>How to get clips off your camera</summary>
      <ol className="guide-steps">
        <li><PlugIn /><span>Plug the camera into the laptop with its cable.</span></li>
        <li><SwitchOn /><span>Switch the camera on.</span></li>
        <li><PressButton /><span>Press <strong>From my camera</strong>.</span></li>
      </ol>
      <div className="choices" role="group" aria-label="Which computer">
        <button type="button" aria-pressed={system === "mac"} onClick={() => setSystem("mac")}>Mac</button>
        <button type="button" aria-pressed={system === "windows"} onClick={() => setSystem("windows")}>Windows</button>
      </div>
      <div className="guide-window">
        <FolderWindow system={system} />
        <p>
          A folder window opens. Click the camera on the left. It might be called{" "}
          {system === "mac" ? "NO NAME or the camera's name" : "USB Drive or the camera's name"}. Then press{" "}
          <strong>{system === "mac" ? "Open" : "Select Folder"}</strong>. If the browser says no, open the camera and choose its <strong>DCIM</strong> folder instead.
        </p>
      </div>
    </details>
  );
}
