import React, { createContext, useContext, useState, ReactNode } from 'react';
import { PathData } from '../components/Canvas/DrawingCanvas';

interface DoodleHistoryItem {
  paths: PathData[];
  timestamp: number;
}

interface DoodleContextType {
  originalImage: string | null;
  setOriginalImage: (image: string | null) => void;
  doodleHistory: DoodleHistoryItem[];
  currentDoodleIndex: number;
  addDoodle: (paths: PathData[]) => void;
  undoDoodle: () => PathData[] | null;
  redoDoodle: () => PathData[] | null;
  clearDoodleHistory: () => void;
  canUndoDoodle: boolean;
  canRedoDoodle: boolean;
  getCurrentPaths: () => PathData[];
  clearAllDoodle: () => void;
  
  // New: For capturing composite image when switching modes
  capturedCompositeImage: string | null;
  setCapturedCompositeImage: (image: string | null) => void;
}

const DoodleContext = createContext<DoodleContextType | undefined>(undefined);

export const DoodleProvider = ({ children }: { children: ReactNode }) => {
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [doodleHistory, setDoodleHistory] = useState<DoodleHistoryItem[]>([]);
  const [currentDoodleIndex, setCurrentDoodleIndex] = useState(-1);
  const [capturedCompositeImage, setCapturedCompositeImage] = useState<string | null>(null);

  const addDoodle = (paths: PathData[]) => {
    console.log('💾 Adding doodle to history. Paths:', paths.length, 'Current index:', currentDoodleIndex);
    
    const newDoodle: DoodleHistoryItem = {
      paths: [...paths],
      timestamp: Date.now()
    };
    
    // Remove any future history when adding new doodle
    let newHistory = doodleHistory.slice(0, currentDoodleIndex + 1);
    
    // If this is the very first doodle, add an empty initial state
    if (newHistory.length === 0) {
      console.log('💾 Adding initial empty state to history');
      newHistory.push({
        paths: [],
        timestamp: Date.now()
      });
    }
    
    newHistory.push(newDoodle);
    console.log('💾 New history length:', newHistory.length);
    
    setDoodleHistory(newHistory);
    setCurrentDoodleIndex(newHistory.length - 1);
  };

  const undoDoodle = (): PathData[] | null => {
    console.log('🔙 Undo - Current index:', currentDoodleIndex, 'History length:', doodleHistory.length);
    if (currentDoodleIndex < 1 || doodleHistory.length === 0) {
      console.log('🔙 Cannot undo - no history or already at initial state');
      return null;
    }
    
    const newIndex = currentDoodleIndex - 1;
    setCurrentDoodleIndex(newIndex);
    console.log('🔙 New index:', newIndex, 'Paths:', doodleHistory[newIndex].paths.length);
    return doodleHistory[newIndex].paths;
  };

  const redoDoodle = (): PathData[] | null => {
    console.log('🔜 Redo - Current index:', currentDoodleIndex, 'History length:', doodleHistory.length);
    if (currentDoodleIndex < doodleHistory.length - 1) {
      const newIndex = currentDoodleIndex + 1;
      setCurrentDoodleIndex(newIndex);
      console.log('🔜 New index:', newIndex);
      return doodleHistory[newIndex].paths;
    }
    console.log('🔜 No future history to redo');
    return null;
  };

  const clearDoodleHistory = () => {
    console.log('🗑️ Clearing doodle history');
    setDoodleHistory([]);
    setCurrentDoodleIndex(-1);
  };

  const clearAllDoodle = () => {
    console.log('🗑️ Clearing all doodle state');
    setOriginalImage(null);
    setDoodleHistory([]);
    setCurrentDoodleIndex(-1);
    setCapturedCompositeImage(null);
  };

  const getCurrentPaths = (): PathData[] => {
    if (currentDoodleIndex >= 0 && currentDoodleIndex < doodleHistory.length) {
      return doodleHistory[currentDoodleIndex].paths;
    }
    return [];
  };

  const canUndoDoodle = currentDoodleIndex >= 1;
  const canRedoDoodle = currentDoodleIndex < doodleHistory.length - 1;

  console.log('📊 Doodle state - Index:', currentDoodleIndex, 'History:', doodleHistory.length, 'CanUndo:', canUndoDoodle, 'CanRedo:', canRedoDoodle);

  return (
    <DoodleContext.Provider
      value={{
        originalImage,
        setOriginalImage,
        doodleHistory,
        currentDoodleIndex,
        addDoodle,
        undoDoodle,
        redoDoodle,
        clearDoodleHistory,
        canUndoDoodle,
        canRedoDoodle,
        getCurrentPaths,
        clearAllDoodle,
        capturedCompositeImage,
        setCapturedCompositeImage
      }}
    >
      {children}
    </DoodleContext.Provider>
  );
};

export const useDoodle = () => {
  const context = useContext(DoodleContext);
  if (!context) {
    throw new Error('useDoodle must be used within DoodleProvider');
  }
  return context;
};