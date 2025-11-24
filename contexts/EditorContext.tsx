import React, { createContext, useContext, useState, ReactNode } from 'react';

type EditorMode = 'ai' | 'manual';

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
}

const EditorContext = createContext<EditorContextType | undefined>(undefined);

export function EditorProvider({ children }: { children: ReactNode }) {
  const [editorMode, setEditorMode] = useState<EditorMode>('ai');
  const [canvasImage, setCanvasImage] = useState<string | null>(null);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [editHistory, setEditHistory] = useState<string[]>([]);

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
