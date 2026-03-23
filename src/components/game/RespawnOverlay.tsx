interface RespawnOverlayProps {
  visible: boolean;
  onRespawn: () => void;
}

export const RespawnOverlay = ({ visible, onRespawn }: RespawnOverlayProps) => {
  if (!visible) return null;

  return (
    <div className="absolute inset-0 flex items-center justify-center" style={{ pointerEvents: 'none', zIndex: 10 }}>
      <button
        onClick={onRespawn}
        style={{ pointerEvents: 'auto' }}
        className="mt-32 px-8 py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white font-bold text-lg shadow-lg hover:scale-105 transition-all animate-pulse"
      >
        🔄 RESPAWN
      </button>
    </div>
  );
};
