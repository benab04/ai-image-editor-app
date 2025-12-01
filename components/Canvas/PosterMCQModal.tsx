import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useState } from 'react';
import {
    ActivityIndicator,
    Image,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { MCQQuestion } from '../../services/PosterService';

interface PosterMCQModalProps {
    visible: boolean;
    onClose: () => void;
    questions: MCQQuestion[];
    onSubmit: (answers: Record<string, string>) => void;
    loading?: boolean;
    generatedImageBase64?: string | null;
    isTextOverlayStage?: boolean;
    textQuestion?: {
        category: string;
        id: string;
        options: string[];
        question: string;
    } | null;
    onTextDecision?: (answer: string) => void;
}

export default function PosterMCQModal({
    visible,
    onClose,
    questions,
    onSubmit,
    loading = false,
    generatedImageBase64 = null,
    isTextOverlayStage = false,
    textQuestion = null,
    onTextDecision
}: PosterMCQModalProps) {
    const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
    const [customTexts, setCustomTexts] = useState<Record<string, string>>({});
    const [isLocked, setIsLocked] = useState(false);

    const handleOptionSelect = (questionId: string, optionKey: string) => {
        // Don't allow changes if locked
        if (isLocked) return;

        // Don't allow selecting regular options if custom text exists
        if (customTexts[questionId]?.trim()) {
            return;
        }

        // If selecting a regular option, clear custom text for this question
        if (customTexts[questionId]) {
            setCustomTexts(prev => {
                const updated = { ...prev };
                delete updated[questionId];
                return updated;
            });
        }
        setSelectedAnswers(prev => ({
            ...prev,
            [questionId]: optionKey
        }));
    };

    const handleCustomTextChange = (questionId: string, text: string) => {
        // Don't allow changes if locked
        if (isLocked) return;

        setCustomTexts(prev => ({
            ...prev,
            [questionId]: text
        }));
        // When custom text is entered, set the answer as the custom text
        if (text.trim()) {
            setSelectedAnswers(prev => ({
                ...prev,
                [questionId]: text.trim()
            }));
        } else {
            // If text is cleared, remove the answer
            setSelectedAnswers(prev => {
                const updated = { ...prev };
                delete updated[questionId];
                return updated;
            });
        }
    };

    const handleCustomOptionSelect = (questionId: string) => {
        // When clicking the custom option, focus on the text input
        // Clear any previously selected standard option
        setSelectedAnswers(prev => {
            const updated = { ...prev };
            // Only keep the answer if there's custom text
            if (!customTexts[questionId] || !customTexts[questionId].trim()) {
                delete updated[questionId];
            }
            return updated;
        });
    };

    const handleSubmit = () => {
        // Validate all questions are answered (either regular option or custom text)
        const allAnswered = questions.every(q =>
            selectedAnswers[q.id] || customTexts[q.id]?.trim()
        );

        if (!allAnswered) {
            alert('Please answer all questions before submitting.');
            return;
        }

        setIsLocked(true);
        onSubmit(selectedAnswers);
    };

    const handleTextDecision = (optionKey: string) => {
        if (onTextDecision) {
            setIsLocked(true);
            onTextDecision(optionKey);
        }
    };

    const allQuestionsAnswered = questions.every(q =>
        selectedAnswers[q.id] || customTexts[q.id]?.trim()
    );

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={false}
            onRequestClose={onClose}
        >
            <View style={styles.container}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backButton} onPress={onClose}>
                        <MaterialIcons name="arrow-back" size={24} color="#ffffff" />
                    </TouchableOpacity>

                    <View style={styles.headerTitleContainer}>
                        <Text style={styles.headerTitle}>Customize Your Poster</Text>
                        <Text style={styles.headerSubtitle}>
                            {Object.keys(selectedAnswers).length} of {questions.length} answered
                        </Text>
                    </View>

                    <View style={{ width: 40 }} />
                </View>

                {/* Generated Image Preview (for text overlay stage) */}
                {generatedImageBase64 && isTextOverlayStage && (
                    <View style={styles.imagePreviewContainer}>
                        <Text style={styles.imagePreviewTitle}>Generated Poster</Text>
                        <Image
                            source={{ uri: generatedImageBase64 }}
                            style={styles.imagePreview}
                            resizeMode="contain"
                        />
                    </View>
                )}

                {/* Text Decision Question (special case) */}
                {isTextOverlayStage && textQuestion && questions.length === 0 && (
                    <View style={styles.textDecisionContainer}>
                        <Text style={styles.textDecisionMessage}>{textQuestion.question}</Text>
                        <View style={styles.textDecisionOptions}>
                            {textQuestion.options.map((option, idx) => {
                                const optionKey = String.fromCharCode(65 + idx); // A, B, C...
                                return (
                                    <TouchableOpacity
                                        key={optionKey}
                                        style={styles.textDecisionButton}
                                        onPress={() => handleTextDecision(optionKey)}
                                        disabled={loading}
                                    >
                                        <Text style={styles.textDecisionButtonText}>{option}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                )}

                {/* Questions */}
                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {questions.map((question, qIndex) => {
                        const hasCustomText = customTexts[question.id]?.trim();
                        const hasRegularAnswer = selectedAnswers[question.id] && !hasCustomText;

                        return (
                            <View key={`${question.id}-${qIndex}`} style={styles.questionCard}>
                                {/* Question Header */}
                                <View style={styles.questionHeader}>
                                    <View style={styles.questionBadge}>
                                        <Text style={styles.questionBadgeText}>{qIndex + 1}</Text>
                                    </View>
                                    <View style={styles.questionTitleContainer}>
                                        <Text style={styles.questionTitle}>{question.question}</Text>
                                        <Text style={styles.questionCategory}>
                                            {question.category.replace(/_/g, ' ').toUpperCase()} • {question.priority}
                                        </Text>
                                    </View>
                                </View>

                                {/* Options */}
                                <View style={styles.optionsContainer}>
                                    {question.options.map((option) => {
                                        const isSelected = selectedAnswers[question.id] === option.key;

                                        return (
                                            <TouchableOpacity
                                                key={option.key}
                                                style={[
                                                    styles.optionCard,
                                                    isSelected && styles.optionCardSelected,
                                                    (isLocked || hasCustomText) && styles.optionCardDisabled
                                                ]}
                                                onPress={() => handleOptionSelect(question.id, option.key)}
                                                activeOpacity={0.7}
                                                disabled={Boolean(isLocked || hasCustomText)}
                                            >
                                                <View style={styles.optionHeader}>
                                                    <View style={[
                                                        styles.optionRadio,
                                                        isSelected && styles.optionRadioSelected
                                                    ]}>
                                                        {isSelected && (
                                                            <View style={styles.optionRadioInner} />
                                                        )}
                                                    </View>
                                                    <Text style={[
                                                        styles.optionKey,
                                                        isSelected && styles.optionKeySelected
                                                    ]}>
                                                        {option.key}
                                                    </Text>
                                                    <Text style={[
                                                        styles.optionValue,
                                                        isSelected && styles.optionValueSelected
                                                    ]}>
                                                        {option.value}
                                                    </Text>
                                                </View>

                                                <Text style={[
                                                    styles.optionEffect,
                                                    isSelected && styles.optionEffectSelected
                                                ]}>
                                                    {option.effect}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}

                                    {/* Custom Option */}
                                    <View style={styles.customOptionContainer}>
                                        <TouchableOpacity
                                            style={[
                                                styles.optionCard,
                                                customTexts[question.id]?.trim() && styles.optionCardSelected,
                                                (isLocked || hasRegularAnswer) && styles.optionCardDisabled
                                            ]}
                                            onPress={() => handleCustomOptionSelect(question.id)}
                                            activeOpacity={0.7}
                                            disabled={Boolean(isLocked || hasRegularAnswer)}
                                        >
                                            <View style={styles.optionHeader}>
                                                <View style={[
                                                    styles.optionRadio,
                                                    customTexts[question.id]?.trim() && styles.optionRadioSelected
                                                ]}>
                                                    {customTexts[question.id]?.trim() && (
                                                        <View style={styles.optionRadioInner} />
                                                    )}
                                                </View>
                                                <MaterialIcons name="edit" size={16} color="#58a6ff" style={{ marginRight: 8 }} />
                                                <Text style={[
                                                    styles.optionValue,
                                                    customTexts[question.id]?.trim() && styles.optionValueSelected
                                                ]}>
                                                    Describe yourself
                                                </Text>
                                            </View>
                                            <TextInput
                                                style={styles.customTextInput}
                                                placeholder="Type your custom answer..."
                                                placeholderTextColor="#6e7681"
                                                value={customTexts[question.id] || ''}
                                                onChangeText={(text) => handleCustomTextChange(question.id, text)}
                                                multiline
                                                editable={!isLocked && !hasRegularAnswer}
                                            />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        );
                    })}
                </ScrollView>

                {/* Submit Button */}
                {!(isTextOverlayStage && questions.length === 0) && (
                    <View style={styles.footer}>
                        <TouchableOpacity
                            style={[
                                styles.submitButton,
                                !allQuestionsAnswered && styles.submitButtonDisabled
                            ]}
                            onPress={handleSubmit}
                            disabled={!allQuestionsAnswered || loading}
                        >
                            {loading ? (
                                <ActivityIndicator size="small" color="#ffffff" />
                            ) : (
                                <Text style={styles.submitButtonText}>
                                    {isTextOverlayStage ? 'Apply Text' : 'Answer'}
                                </Text>
                            )}
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0d1117',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        paddingTop: 50,
        backgroundColor: '#161b22',
        borderBottomWidth: 1,
        borderBottomColor: '#30363d',
    },
    backButton: {
        padding: 8,
        borderRadius: 8,
    },
    headerTitleContainer: {
        flex: 1,
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#ffffff',
    },
    headerSubtitle: {
        fontSize: 12,
        color: '#8b949e',
        marginTop: 2,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        padding: 16,
        paddingBottom: 100,
    },
    questionCard: {
        backgroundColor: '#161b22',
        borderRadius: 12,
        padding: 16,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: '#30363d',
    },
    questionHeader: {
        flexDirection: 'row',
        marginBottom: 16,
        gap: 12,
    },
    questionBadge: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#31a8ff',
        justifyContent: 'center',
        alignItems: 'center',
    },
    questionBadgeText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '700',
    },
    questionTitleContainer: {
        flex: 1,
    },
    questionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ffffff',
        lineHeight: 22,
    },
    questionCategory: {
        fontSize: 11,
        color: '#8b949e',
        marginTop: 4,
        fontWeight: '500',
    },
    optionsContainer: {
        gap: 10,
    },
    optionCard: {
        backgroundColor: '#0d1117',
        borderRadius: 10,
        padding: 14,
        borderWidth: 2,
        borderColor: '#30363d',
    },
    optionCardSelected: {
        borderColor: '#31a8ff',
        backgroundColor: 'rgba(49, 168, 255, 0.1)',
    },
    optionCardDisabled: {
        opacity: 0.5,
    },
    optionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
        gap: 10,
    },
    optionRadio: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: '#30363d',
        justifyContent: 'center',
        alignItems: 'center',
    },
    optionRadioSelected: {
        borderColor: '#31a8ff',
    },
    optionRadioInner: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: '#31a8ff',
    },
    optionKey: {
        fontSize: 16,
        fontWeight: '700',
        color: '#8b949e',
        width: 24,
    },
    optionKeySelected: {
        color: '#31a8ff',
    },
    optionValue: {
        flex: 1,
        fontSize: 15,
        fontWeight: '600',
        color: '#c9d1d9',
    },
    optionValueSelected: {
        color: '#ffffff',
    },
    optionEffect: {
        fontSize: 13,
        color: '#8b949e',
        lineHeight: 18,
        fontStyle: 'italic',
        paddingLeft: 54,
    },
    optionEffectSelected: {
        color: '#b0c4de',
    },
    customOptionContainer: {
        marginTop: 4,
    },
    customTextInput: {
        backgroundColor: '#0d1117',
        borderRadius: 8,
        padding: 12,
        marginTop: 8,
        color: '#ffffff',
        fontSize: 14,
        borderWidth: 1,
        borderColor: '#30363d',
        minHeight: 80,
        textAlignVertical: 'top',
    },
    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: 16,
        paddingBottom: 24,
        backgroundColor: '#161b22',
        borderTopWidth: 1,
        borderTopColor: '#30363d',
    },
    submitButton: {
        backgroundColor: '#31a8ff',
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    submitButtonDisabled: {
        backgroundColor: '#30363d',
        opacity: 0.6,
    },
    submitButtonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
    },
    imagePreviewContainer: {
        padding: 16,
        backgroundColor: '#161b22',
        borderBottomWidth: 1,
        borderBottomColor: '#30363d',
    },
    imagePreviewTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ffffff',
        marginBottom: 12,
        textAlign: 'center',
    },
    imagePreview: {
        width: '100%',
        height: 400,
        borderRadius: 12,
        backgroundColor: '#0d1117',
    },
    textDecisionContainer: {
        padding: 16,
        backgroundColor: '#161b22',
    },
    textDecisionMessage: {
        fontSize: 18,
        fontWeight: '600',
        color: '#ffffff',
        marginBottom: 20,
        textAlign: 'center',
        lineHeight: 26,
    },
    textDecisionOptions: {
        gap: 12,
    },
    textDecisionButton: {
        backgroundColor: '#31a8ff',
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    textDecisionButtonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
    },
});
