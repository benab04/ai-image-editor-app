import React, { createContext, ReactNode, useContext, useState } from 'react';

interface CanvasContextType {
  canvasSize: string;
  dimensions: string;
  initialMode: 'manual' | 'ai';
  disabledButtons: number[];
  setCanvasData: (size: string, dimensions: string, mode: 'manual' | 'ai', disabledButtons?: number[]) => void;
  clearCanvasData: () => void;
}

const CanvasContext = createContext<CanvasContextType | undefined>(undefined);

export function CanvasProvider({ children }: { children: ReactNode }) {
  const [canvasSize, setCanvasSize] = useState('Instagram Square');
  const [dimensions, setDimensions] = useState('1080 x 1080');
  const [initialMode, setInitialMode] = useState<'manual' | 'ai'>('manual');
  const [disabledButtons, setDisabledButtons] = useState<number[]>([]);

  const setCanvasData = (size: string, dims: string, mode: 'manual' | 'ai', disabled: number[] = []) => {
    setCanvasSize(size);
    setDimensions(dims);
    setInitialMode(mode);
    setDisabledButtons(disabled);
  };

  const clearCanvasData = () => {
    console.log('Clearing canvas data');
    setCanvasSize('Instagram Square');
    setDimensions('1080 x 1080');
    setInitialMode('manual');
    setDisabledButtons([]);
  };

  return (
    <CanvasContext.Provider value={{ canvasSize, dimensions, initialMode, disabledButtons, setCanvasData, clearCanvasData }}>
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
