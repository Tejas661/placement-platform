import { useEffect, useRef, useState } from "react";
import { countFaces, createWatcher } from "./faceMonitor";

/**
 * Small always-on camera tile. It reports to its parent:
 *   onState({ on, problem })  on: true | false, problem: null | "no_face" | "multiple_faces"
 *   onViolation(type)         once per problem: "no_face" | "multiple_faces" | "camera_off"
 */
export default function CameraDock({ monitor = true, onState, onViolation }) {
  const videoRef = useRef(null);
  const callbacks = useRef({ onState, onViolation });
  const [chip, setChip] = useState({ text: "Starting camera…", tone: "idle" });

  useEffect(() => {
    callbacks.current = { onState, onViolation };
  });

  useEffect(() => {
    let stopped = false;
    let timer = null;
    let stream = null;
    let detectorOk = monitor;
    const watch = createWatcher();
    const say = (text, tone) => setChip({ text, tone });

    const cameraLost = () => {
      if (stopped) return;
      stopped = true;
      say("Camera is off", "bad");
      callbacks.current.onState({ on: false, problem: null });
      callbacks.current.onViolation("camera_off");
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: "user" },
          audio: false,
        });
      } catch {
        stopped = true;
        say("Camera is off", "bad");
        callbacks.current.onState({ on: false, problem: null });
        return;
      }
      if (stopped) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const video = videoRef.current;
      const track = stream.getVideoTracks()[0];
      video.srcObject = stream;
      await video.play().catch(() => {});
      track.addEventListener("ended", cameraLost);

      say("Camera on", "ok");
      callbacks.current.onState({ on: true, problem: null });

      const tick = async () => {
        if (stopped) return;
        if (track.readyState === "ended") return cameraLost();

        if (detectorOk && video.readyState >= 2 && !document.hidden) {
          try {
            const count = await countFaces(video);
            const { problem, fired } = watch(count);
            say(
              count === 1 ? "You are visible" : count === 0 ? "No face seen" : `${count} people seen`,
              count === 1 ? "ok" : "warn"
            );
            callbacks.current.onState({ on: true, problem });
            if (fired) callbacks.current.onViolation(fired);
          } catch {
            detectorOk = false; // the camera keeps running, only the face check is off
            say("Camera on (AI check unavailable)", "idle");
          }
        }
        timer = setTimeout(tick, 1000);
      };
      tick();
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [monitor]);

  return (
    <div className={`cd cd-${chip.tone}`}>
      <style>{css}</style>
      <video ref={videoRef} muted playsInline aria-label="Your camera" />
      <span className="cd-chip" role="status">{chip.text}</span>
    </div>
  );
}

const css = `
.cd{position:fixed;right:16px;bottom:16px;z-index:880;width:200px;aspect-ratio:4/3;border-radius:14px;overflow:hidden;
  background:#09100C;border:2px solid rgba(160,200,180,.35);box-shadow:0 10px 30px rgba(0,0,0,.5)}
.cd video{width:100%;height:100%;object-fit:cover;transform:scaleX(-1);display:block}
.cd-chip{position:absolute;left:6px;bottom:6px;padding:3px 9px;border-radius:99px;background:rgba(0,0,0,.65);color:#fff;font:600 11px 'Space Grotesk',Arial,sans-serif}
.cd-ok{border-color:#4dffb0}
.cd-warn{border-color:#ffd36b}
.cd-bad{border-color:#ff5c78}
@media (max-width:640px){.cd{width:120px;right:8px;bottom:8px}}
`;
