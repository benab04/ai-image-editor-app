import React from 'react';
import LoadingScreen from '../LoadingScreen';

interface ProcessingOverlayProps {
    visible: boolean;
}

export default function ProcessingOverlay({ visible }: ProcessingOverlayProps) {
    if (!visible) return null;

    return <LoadingScreen />;
}
