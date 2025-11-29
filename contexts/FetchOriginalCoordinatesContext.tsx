import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface CoordinateRatios {
    widthRatio: number;
    heightRatio: number;
}

interface FetchOriginalCoordinatesContextType {
    // Original image dimensions
    originalWidth: number;
    originalHeight: number;
    setOriginalDimensions: (width: number, height: number) => void;

    // Rendered container dimensions
    renderedWidth: number;
    renderedHeight: number;
    setRenderedDimensions: (width: number, height: number) => void;

    // Calculated ratios
    ratios: CoordinateRatios | null;

    // Convert screen coordinates to original image coordinates
    convertToOriginalCoordinates: (screenX: number, screenY: number) => { x: number; y: number } | null;
}

const FetchOriginalCoordinatesContext = createContext<FetchOriginalCoordinatesContextType | undefined>(undefined);

export function FetchOriginalCoordinatesProvider({ children }: { children: React.ReactNode }) {
    const [originalWidth, setOriginalWidth] = useState(0);
    const [originalHeight, setOriginalHeight] = useState(0);
    const [renderedWidth, setRenderedWidth] = useState(0);
    const [renderedHeight, setRenderedHeight] = useState(0);
    const [ratios, setRatios] = useState<CoordinateRatios | null>(null);

    // Calculate ratios whenever both dimensions are available
    useEffect(() => {
        if (originalWidth > 0 && originalHeight > 0 && renderedWidth > 0 && renderedHeight > 0) {
            const widthRatio = originalWidth / renderedWidth;
            const heightRatio = originalHeight / renderedHeight;
            setRatios({ widthRatio, heightRatio });
            console.log('✅ Ratios calculated:', {
                original: `${originalWidth} x ${originalHeight}`,
                rendered: `${renderedWidth.toFixed(2)} x ${renderedHeight.toFixed(2)}`,
                ratios: `${widthRatio.toFixed(4)} x ${heightRatio.toFixed(4)}`
            });
        } else {
            if (ratios !== null) {
                setRatios(null);
                console.log('⚠️ Ratios reset - incomplete dimensions');
            }
        }
    }, [originalWidth, originalHeight, renderedWidth, renderedHeight]);

    const setOriginalDimensions = useCallback((width: number, height: number) => {
        console.log('📐 Setting original image dimensions - Width:', width, 'Height:', height);
        setOriginalWidth(width);
        setOriginalHeight(height);
    }, []);

    const setRenderedDimensions = useCallback((width: number, height: number) => {
        console.log('📏 Setting rendered container dimensions - Width:', width, 'Height:', height);
        setRenderedWidth(width);
        setRenderedHeight(height);
    }, []);

    const convertToOriginalCoordinates = useCallback((screenX: number, screenY: number) => {
        if (!ratios) {
            console.log('⚠️ Cannot convert coordinates - ratios not calculated yet');
            return null;
        }

        const originalX = Math.round(screenX * ratios.widthRatio);
        const originalY = Math.round(screenY * ratios.heightRatio);

        console.log(`🔄 Converting: screen (${screenX.toFixed(1)}, ${screenY.toFixed(1)}) → original (${originalX}, ${originalY}) using ratios (${ratios.widthRatio.toFixed(2)}, ${ratios.heightRatio.toFixed(2)})`);

        return {
            x: originalX,
            y: originalY,
        };
    }, [ratios]);

    return (
        <FetchOriginalCoordinatesContext.Provider
            value={{
                originalWidth,
                originalHeight,
                setOriginalDimensions,
                renderedWidth,
                renderedHeight,
                setRenderedDimensions,
                ratios,
                convertToOriginalCoordinates,
            }}
        >
            {children}
        </FetchOriginalCoordinatesContext.Provider>
    );
}

export function useFetchOriginalCoordinates() {
    const context = useContext(FetchOriginalCoordinatesContext);
    if (context === undefined) {
        throw new Error('useFetchOriginalCoordinates must be used within a FetchOriginalCoordinatesProvider');
    }
    return context;
}