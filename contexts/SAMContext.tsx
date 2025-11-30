import React, { createContext, ReactNode, useContext, useState } from 'react';
import { clearFailedImageCache, createMasks, CreateMasksResponse } from '../services/SAMService';

interface SelectedMask {
    index: number;
    offsetX: number; // in image-space pixels (original image coordinates)
    offsetY: number;
}

interface SAMContextType extends Partial<CreateMasksResponse> {
    loading: boolean;
    error: string | null;
    masks: string[]; // base64
    sessionId?: string;
    totalMasks?: number;
    imageSize?: any;
    setMasksFromService: (data: CreateMasksResponse) => void;
    fetchMasksForImage: (imageBase64: string) => Promise<void>;
    selectedMasks: SelectedMask[];
    toggleSelectMask: (index: number) => void;
    updateMaskOffset: (index: number, offsetX: number, offsetY: number) => void;
    clearSelection: () => void;
    resetForNewImage: () => void;
}

const SAMContext = createContext<SAMContextType | undefined>(undefined);

export function SAMProvider({ children }: { children: ReactNode }) {
    const [masks, setMasks] = useState<string[]>([]);
    const [sessionId, setSessionId] = useState<string | undefined>(undefined);
    const [totalMasks, setTotalMasks] = useState<number | undefined>(undefined);
    const [imageSize, setImageSize] = useState<any>(undefined);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [selectedMasks, setSelectedMasks] = useState<SelectedMask[]>([]);

    const setMasksFromService = (data: CreateMasksResponse) => {
        // Extract base64 strings from masks, whether they are strings or objects
        const maskStrings = (data.masks || []).map((mask: any) => {
            if (typeof mask === 'string') {
                return mask;
            } else if (typeof mask === 'object' && mask.mask_base64) {
                return mask.mask_base64;
            }
            return '';
        }).filter(m => m); // Remove empty strings

        console.log('📦 SAM Context: Extracted', maskStrings.length, 'mask base64 strings from response');
        setMasks(maskStrings);
        setSessionId(data.session_id);
        setTotalMasks(data.total_masks ?? maskStrings.length);
        setImageSize(data.image_size);
    };

    const resetForNewImage = () => {
        console.log('🔄 SAM: Resetting for new image');
        setMasks([]);
        setSessionId(undefined);
        setTotalMasks(undefined);
        setImageSize(undefined);
        setError(null);
        setSelectedMasks([]);
        clearFailedImageCache();
    };

    const fetchMasksForImage = async (imageBase64: string) => {
        try {
            setLoading(true);
            setError(null);
            const data = await createMasks(imageBase64, 64);
            setMasksFromService(data as CreateMasksResponse);
        } catch (err: any) {
            setError(err.message || 'Failed to fetch masks');
        } finally {
            setLoading(false);
        }
    };

    const toggleSelectMask = (index: number) => {
        setSelectedMasks(prev => {
            const found = prev.find(p => p.index === index);
            if (found) {
                return prev.filter(p => p.index !== index);
            }
            return [...prev, { index, offsetX: 0, offsetY: 0 }];
        });
    };

    const updateMaskOffset = (index: number, offsetX: number, offsetY: number) => {
        setSelectedMasks(prev => prev.map(p => p.index === index ? { ...p, offsetX, offsetY } : p));
    };

    const clearSelection = () => setSelectedMasks([]);

    return (
        <SAMContext.Provider value={{
            loading,
            error,
            masks,
            sessionId,
            totalMasks,
            imageSize,
            setMasksFromService,
            fetchMasksForImage,
            selectedMasks,
            toggleSelectMask,
            updateMaskOffset,
            clearSelection,
            resetForNewImage,
        }}>
            {children}
        </SAMContext.Provider>
    );
}

export function useSAM() {
    const ctx = useContext(SAMContext);
    if (!ctx) throw new Error('useSAM must be used within a SAMProvider');
    return ctx;
}
