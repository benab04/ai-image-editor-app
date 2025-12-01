import React, { createContext, ReactNode, useContext, useState } from 'react';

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
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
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
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [textElements, setTextElements] = useState<TextElement[]>([]);

  const setEditorMode = (mode: EditorMode) => {
    console.log('Switching editor mode to:', mode);
    setEditorModeState(mode);
  };

  const addToHistory = (imageUri: string) => {
    // console.log('📝 Adding to history. Current index:', historyIndex, 'History length:', editHistory.length);

    // Remove any future history when adding new item
    const newHistory = editHistory.slice(0, historyIndex + 1);
    newHistory.push(imageUri);

    setEditHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setCanvasImage(imageUri);

    // console.log('📝 New history length:', newHistory.length, 'New index:', newHistory.length - 1);
  };

  const undo = () => {
    console.log('🔙 Undo - Current index:', historyIndex, 'History length:', editHistory.length);

    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setCanvasImage(editHistory[newIndex]);
      console.log('🔙 Moved to index:', newIndex);
    } else {
      console.log('🔙 Cannot undo - at beginning of history');
    }
  };

  const redo = () => {
    console.log('🔜 Redo - Current index:', historyIndex, 'History length:', editHistory.length);

    if (historyIndex < editHistory.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setCanvasImage(editHistory[newIndex]);
      console.log('🔜 Moved to index:', newIndex);
    } else {
      console.log('🔜 Cannot redo - at end of history');
    }
  };

  // Clear all editor state
  const clearAllState = () => {
    // console.log('Clearing all editor state');
    setCanvasImage(null);
    setReferenceImage(null);
    setEditHistory([]);
    setHistoryIndex(-1);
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
        redo,
        canUndo: historyIndex > 0,
        canRedo: historyIndex < editHistory.length - 1,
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