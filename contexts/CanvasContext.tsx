import React, { createContext, useContext, useState, ReactNode } from 'react';

interface CanvasContextType {
  canvasSize: string;
  dimensions: string;
  initialMode: 'manual' | 'ai';
  setCanvasData: (size: string, dimensions: string, mode: 'manual' | 'ai') => void;
  clearCanvasData: () => void;
}

const CanvasContext = createContext<CanvasContextType | undefined>(undefined);

export function CanvasProvider({ children }: { children: ReactNode }) {
  const [canvasSize, setCanvasSize] = useState('Instagram Square');
  const [dimensions, setDimensions] = useState('1080 x 1080');
  const [initialMode, setInitialMode] = useState<'manual' | 'ai'>('manual');

  const setCanvasData = (size: string, dims: string, mode: 'manual' | 'ai') => {
    setCanvasSize(size);
    setDimensions(dims);
    setInitialMode(mode);
  };

  const clearCanvasData = () => {
    console.log('Clearing canvas data');
    setCanvasSize('Instagram Square');
    setDimensions('1080 x 1080');
    setInitialMode('manual');
  };

  return (
    <CanvasContext.Provider value={{ canvasSize, dimensions, initialMode, setCanvasData, clearCanvasData }}>
      {children}
    </CanvasContext.Provider>
  );
}

export function useCanvas() {
  const context = useContext(CanvasContext);
  if (context === undefined) {
    throw new Error('useCanvas must be used within a CanvasProvider');
  }
  return context;
}
