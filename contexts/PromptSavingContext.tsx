import React, { createContext, ReactNode, useContext, useState } from 'react';

interface PromptSavingContextType {
    savedPrompt: string | null;
    generatedImage: string | null;
    setSavedPrompt: (prompt: string) => void;
    setGeneratedImage: (image: string) => void;
    clearPromptData: () => void;
}

const PromptSavingContext = createContext<PromptSavingContextType | undefined>(undefined);

export function PromptSavingProvider({ children }: { children: ReactNode }) {
    const [savedPrompt, setSavedPrompt] = useState<string | null>(null);
    const [generatedImage, setGeneratedImage] = useState<string | null>(null);

    const clearPromptData = () => {
        console.log('🗑️ Clearing prompt data from PromptSavingContext');
        setSavedPrompt(null);
        setGeneratedImage(null);
    };

    return (
        <PromptSavingContext.Provider
            value={{
                savedPrompt,
                generatedImage,
                setSavedPrompt,
                setGeneratedImage,
                clearPromptData,
            }}
        >
            {children}
        </PromptSavingContext.Provider>
    );
}

export function usePromptSaving() {
    const context = useContext(PromptSavingContext);
    if (context === undefined) {
        throw new Error('usePromptSaving must be used within a PromptSavingProvider');
    }
    return context;
}
