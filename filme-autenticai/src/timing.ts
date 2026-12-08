import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

export const fps = 60;
export const duration = 42;
export const androidStart = 7.38;
export const workspaceStart = 19.77;
export const platformsStart = 34.98;
export const signatureStart = 35.95;
export const returnStart = 40.35;

export const ease = Easing.bezier(0.45, 0.03, 0.21, 1);
export const settle = Easing.bezier(0.18, 0.75, 0.28, 1);

export function progress(time: number, start: number, end: number, curve = ease) {
  return interpolate(time, [start, end], [0, 1], {
    easing: curve,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

export function mix(start: number, end: number, amount: number) {
  return start + (end - start) * amount;
}

export function useSeconds(offset = 0) {
  const frame = useCurrentFrame();
  const { fps: compositionFps } = useVideoConfig();
  return frame / compositionFps + offset;
}
