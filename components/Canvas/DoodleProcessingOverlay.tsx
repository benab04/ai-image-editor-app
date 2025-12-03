import React from 'react';
import LoadingScreen from '../LoadingScreen';

interface DoodleProcessingOverlayProps {
  visible: boolean;
}

export default function DoodleProcessingOverlay({ visible }: DoodleProcessingOverlayProps) {
  if (!visible) return null;

  return <LoadingScreen />;
}

