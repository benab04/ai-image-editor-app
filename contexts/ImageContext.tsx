import React, { createContext, useContext, useState, ReactNode } from 'react';

interface ImageContextType {
  sharedImage: string | null;
  setSharedImage: (uri: string | null) => void;
  originalImage: string | null;
  setOriginalImage: (uri: string | null) => void;
  clearImages: () => void;
}

const ImageContext = createContext<ImageContextType | undefined>(undefined);

export function ImageProvider({ children }: { children: ReactNode }) {
  const [sharedImage, setSharedImage] = useState<string | null>(null);
  const [originalImage, setOriginalImage] = useState<string | null>(null);

  const clearImages = () => {
    // console.log('🗑️ Clearing all images from ImageContext');
    setSharedImage(null);
    setOriginalImage(null);
  };

  return (
    <ImageContext.Provider
      value={{
        sharedImage,
        setSharedImage,
        originalImage,
        setOriginalImage,
        clearImages,
      }}
    >
      {children}
    </ImageContext.Provider>
  );
}

export function useImage() {
  const context = useContext(ImageContext);
  if (context === undefined) {
    throw new Error('useImage must be used within an ImageProvider');
  }
  return context;
}