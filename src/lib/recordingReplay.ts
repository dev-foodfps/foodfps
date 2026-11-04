// rrweb disables canvas playback by default. Canvas commands must execute in
// the sandboxed replay iframe, including WebGL commands used by Shooter1.
export const recordingReplayOptions = {
  UNSAFE_replayCanvas: true,
  useVirtualDom: false,
};