// rrweb disables canvas playback by default. Canvas commands must execute in
// the sandboxed replay iframe, including WebGL commands used by Shooter1.
export const recordingReplayOptions = {
  UNSAFE_replayCanvas: true,
  useVirtualDom: false,
};

// Numeric-FPS rrweb capture clears non-preserved WebGL buffers before sampling.
// Preserve the rendered scene so recorded frames include geometry, not just sky.
export const recordingWebGLContextOptions = {
  preserveDrawingBuffer: true,
};