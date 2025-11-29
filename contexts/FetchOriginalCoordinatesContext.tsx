import React, { createContext, useCallback, useContext, useState } from 'react';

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
}

const FetchOriginalCoordinatesContext = createContext<FetchOriginalCoordinatesContextType | undefined>(undefined);

export function FetchOriginalCoordinatesProvider({ children }: { children: React.ReactNode }) {
    const [originalWidth, setOriginalWidth] = useState(0);
    const [originalHeight, setOriginalHeight] = useState(0);
    const [renderedWidth, setRenderedWidth] = useState(0);
    const [renderedHeight, setRenderedHeight] = useState(0);
    const [ratios, setRatios] = useState<CoordinateRatios | null>(null);

    const setOriginalDimensions = useCallback((width: number, height: number) => {
        console.log('📐 Setting original image dimensions - Width:', width, 'Height:', height);
        setOriginalWidth(width);
        setOriginalHeight(height);

        // Recalculate ratios if rendered dimensions are already set
        if (renderedWidth > 0 && renderedHeight > 0) {
            const widthRatio = width / renderedWidth;
            const heightRatio = height / renderedHeight;
            setRatios({ widthRatio, heightRatio });
            console.log('🔢 Calculated ratios - Width:', widthRatio.toFixed(2), 'Height:', heightRatio.toFixed(2));
        }
    }, [renderedWidth, renderedHeight]);

    const setRenderedDimensions = useCallback((width: number, height: number) => {
        console.log('📏 Setting rendered container dimensions - Width:', width, 'Height:', height);
        setRenderedWidth(width);
        setRenderedHeight(height);

        // Calculate ratios if original dimensions are already set
        if (originalWidth > 0 && originalHeight > 0) {
            const widthRatio = originalWidth / width;
            const heightRatio = originalHeight / height;
            setRatios({ widthRatio, heightRatio });
            console.log('🔢 Calculated ratios - Width:', widthRatio.toFixed(2), 'Height:', heightRatio.toFixed(2));
        }
    }, [originalWidth, originalHeight]);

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