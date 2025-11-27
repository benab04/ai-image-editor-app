import React, { createContext, useContext, useState, ReactNode } from 'react';

interface DragDropState {
  segmentedObject: string | null;
  sourcePosition: { x: number; y: number } | null;
  currentPosition: { x: number; y: number } | null;
  isDragging: boolean;
}

interface DragDropContextType {
  dragDropState: DragDropState;
  setSegmentedObject: (object: string | null) => void;
  setSourcePosition: (position: { x: number; y: number } | null) => void;
  setCurrentPosition: (position: { x: number; y: number } | null) => void;
  setIsDragging: (dragging: boolean) => void;
  resetDragDrop: () => void;
}

const DragDropContext = createContext<DragDropContextType | undefined>(undefined);

export function DragDropProvider({ children }: { children: ReactNode }) {
  const [dragDropState, setDragDropState] = useState<DragDropState>({
    segmentedObject: null,
    sourcePosition: null,
    currentPosition: null,
    isDragging: false,
  });

  const setSegmentedObject = (object: string | null) => {
    setDragDropState(prev => ({ ...prev, segmentedObject: object }));
  };

  const setSourcePosition = (position: { x: number; y: number } | null) => {
    setDragDropState(prev => ({ ...prev, sourcePosition: position }));
  };

  const setCurrentPosition = (position: { x: number; y: number } | null) => {
    setDragDropState(prev => ({ ...prev, currentPosition: position }));
  };

  const setIsDragging = (dragging: boolean) => {
    setDragDropState(prev => ({ ...prev, isDragging: dragging }));
  };

  const resetDragDrop = () => {
    setDragDropState({
      segmentedObject: null,
      sourcePosition: null,
      currentPosition: null,
      isDragging: false,
    });
  };

  return (
    <DragDropContext.Provider
      value={{
        dragDropState,
        setSegmentedObject,
        setSourcePosition,
        setCurrentPosition,
        setIsDragging,
        resetDragDrop,
      }}
    >
      {children}
    </DragDropContext.Provider>
  );
}

export function useDragDrop() {
  const context = useContext(DragDropContext);
  if (context === undefined) {
    throw new Error('useDragDrop must be used within a DragDropProvider');
  }
  return context;
}