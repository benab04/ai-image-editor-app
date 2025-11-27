import React, { createContext, useContext, useState, ReactNode } from 'react';

type EditorMode = 'ai' | 'manual';

export interface TextElement {
  id: string;
  text: string;
  x: number;
  y: number;
  color: 'white' | 'black';
  fontSize: number;
}

interface EditorContextType {
  editorMode: EditorMode;
  setEditorMode: (mode: EditorMode) => void;
  canvasImage: string | null;
  setCanvasImage: (imageUri: string | null) => void;
  referenceImage: string | null;
  setReferenceImage: (imageUri: string | null) => void;
  editHistory: string[];
  addToHistory: (imageUri: string) => void;
  undo: () => void;
  canUndo: boolean;
  clearAllState: () => void;
  
  // Text elements persistence
  textElements: TextElement[];
  setTextElements: (texts: TextElement[]) => void;
}

const EditorContext = createContext<EditorContextType | undefined>(undefined);

export function EditorProvider({ children }: { children: ReactNode }) {
  const [editorMode, setEditorModeState] = useState<EditorMode>('ai');
  const [canvasImage, setCanvasImage] = useState<string | null>(null);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [editHistory, setEditHistory] = useState<string[]>([]);
  const [textElements, setTextElements] = useState<TextElement[]>([]);

  const setEditorMode = (mode: EditorMode) => {
    console.log('Switching editor mode to:', mode);
    setEditorModeState(mode);
  };

  const addToHistory = (imageUri: string) => {
    setEditHistory(prev => [...prev, imageUri]);
    setCanvasImage(imageUri);
  };

  const undo = () => {
    if (editHistory.length > 1) {
      const newHistory = [...editHistory];
      newHistory.pop();
      setEditHistory(newHistory);
      setCanvasImage(newHistory[newHistory.length - 1] || null);
    }
  };

  // Clear all editor state
  const clearAllState = () => {
    console.log('Clearing all editor state');
    setCanvasImage(null);
    setReferenceImage(null);
    setEditHistory([]);
    setEditorModeState('ai');
    setTextElements([]); // Clear text elements
  };

  return (
    <EditorContext.Provider
      value={{
        editorMode,
        setEditorMode,
        canvasImage,
        setCanvasImage,
        referenceImage,
        setReferenceImage,
        editHistory,
        addToHistory,
        undo,
        canUndo: editHistory.length > 1,
        clearAllState,
        textElements,
        setTextElements,
      }}
    >
      {children}
    </EditorContext.Provider>
  );
}

export function useEditor() {
  const context = useContext(EditorContext);
  if (context === undefined) {
    throw new Error('useEditor must be used within an EditorProvider');
  }
  return context;
}