import { useState, useEffect } from "react";

interface HitMarkerProps {
  show: boolean;
  onComplete: () => void;
}

export const HitMarker = ({ show, onComplete }: HitMarkerProps) => {
  const [visible, setVisible] = useState(false);

  useEffect((): void | (() => void) => {
    if (show) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
        onComplete();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [show, onComplete]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 pointer-events-none flex items-center justify-center z-50">
      {/* Hit marker X shape */}
      <div className="relative w-12 h-12">
        {/* Top-left to bottom-right line */}
        <div 
          className="absolute top-1/2 left-1/2 w-5 h-0.5 bg-white shadow-lg"
          style={{ 
            transform: 'translate(-50%, -50%) rotate(45deg)',
            boxShadow: '0 0 8px rgba(255,255,255,0.8)'
          }}
        />
        {/* Top-right to bottom-left line */}
        <div 
          className="absolute top-1/2 left-1/2 w-5 h-0.5 bg-white shadow-lg"
          style={{ 
            transform: 'translate(-50%, -50%) rotate(-45deg)',
            boxShadow: '0 0 8px rgba(255,255,255,0.8)'
          }}
        />
      </div>
    </div>
  );
};
