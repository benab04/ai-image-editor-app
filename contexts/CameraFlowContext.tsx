import React, { createContext, useContext, useState, ReactNode } from 'react';

interface CameraFlowContextType {
  cameraImage: string | null;
  setCameraImage: (uri: string | null) => void;
}

const CameraFlowContext = createContext<CameraFlowContextType | undefined>(undefined);

export function CameraFlowProvider({ children }: { children: ReactNode }) {
  const [cameraImage, setCameraImage] = useState<string | null>(null);

  return (
    <CameraFlowContext.Provider value={{ cameraImage, setCameraImage }}>
      {children}
    </CameraFlowContext.Provider>
  );
}

export function useCameraFlow() {
  const ctx = useContext(CameraFlowContext);
  if (!ctx) throw new Error('useCameraFlow must be used within a CameraFlowProvider');
  return ctx;
}
