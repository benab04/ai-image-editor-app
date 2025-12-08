import { Ionicons } from '@expo/vector-icons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import PosterLoading from '../Loading Screens/PosterLoading';

interface Question {
  id: string;
  question: string;
  category?: string;
  priority?: string;
  options?: Array<{ key: string; value: string; effect?: string }>;
}

interface IdeationModalProps {
  visible: boolean;
  onClose: () => void;
  onBack?: () => void;
  initialPrompt?: string;
  initialAIResponse?: string;
  questions?: Question[];
  onAnswerSubmit?: (answers: { id: string; answer: string }[]) => void;
  showLoading?: boolean;
}

export default function IdeationModal({ 
  visible, 
  onClose, 
  onBack, 
  initialPrompt, 
  initialAIResponse,
  questions = [],
  onAnswerSubmit,
  showLoading = false
}: IdeationModalProps) {
  const [message, setMessage] = useState('');
  const [chatMessages, setChatMessages] = useState<{ from: 'user' | 'ai'; text: string }[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [collectedAnswers, setCollectedAnswers] = useState<{ id: string; answer: string }[]>([]);
  const scrollViewRef = useRef<ScrollView>(null);
  
  const thinkingMessages = [
    'Thinking...',
    'Processing your request...',
    'Analyzing your prompt...',
    'Generating response...',
  ];
  const [currentThinkingMessageIndex, setCurrentThinkingMessageIndex] = useState(0);
  
  // Reset when modal opens/closes or questions change
  useEffect(() => {
    if (!visible) {
      setCurrentQuestionIndex(0);
      setCollectedAnswers([]);
      setMessage('');
      setChatMessages([]);
    } else if (questions.length > 0) {
      // Reset to first question when questions are provided
      setCurrentQuestionIndex(0);
      setCollectedAnswers([]);
      setMessage('');
      // Auto-scroll when modal opens with questions
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [visible, questions.length]);

  // Show initial prompt and AI response if available
  React.useEffect(() => {
    if (visible && initialPrompt && initialAIResponse) {
      // AI response received - show it
      setIsThinking(false);
      setChatMessages([
        { from: 'user', text: initialPrompt },
        { from: 'ai', text: initialAIResponse }
      ]);
      // Auto-scroll when messages are added
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } else if (visible && initialPrompt && !initialAIResponse) {
      // Show user prompt, PosterLoading will handle the loading state
      setChatMessages([{ from: 'user', text: initialPrompt }]);
      setIsThinking(false);
      // Auto-scroll when message is added
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } else if (!visible) {
      // Clear messages when modal closes
      setChatMessages([]);
      setMessage('');
      setIsThinking(false);
      setCurrentThinkingMessageIndex(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialPrompt, initialAIResponse]);

  const handleSend = () => {
    if (!message.trim()) return;
    
    // If we're in question-answering mode
    if (questions.length > 0 && currentQuestionIndex < questions.length) {
      const currentQuestion = questions[currentQuestionIndex];
      const answer = message.trim();
      
      // Add answer to collected answers
      const newAnswer = { id: currentQuestion.id, answer };
      const updatedAnswers = [...collectedAnswers, newAnswer];
      setCollectedAnswers(updatedAnswers);
      
      // Add question and answer as separate messages (question on left, answer on right)
      setChatMessages(prev => [
        ...prev,
        { from: 'ai', text: currentQuestion.question }, // Question on left (AI)
        { from: 'user', text: answer } // Answer on right (User)
      ]);
      
      // Clear input
      setMessage('');
      
      // Auto-scroll to bottom after adding messages
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
      
      // Check if this is the last question
      if (currentQuestionIndex === questions.length - 1) {
        // Submit all answers
        if (onAnswerSubmit) {
          onAnswerSubmit(updatedAnswers);
        }
      } else {
        // Move to next question
        setCurrentQuestionIndex(prev => prev + 1);
        // Auto-scroll when new question appears
        setTimeout(() => {
          scrollViewRef.current?.scrollToEnd({ animated: true });
        }, 100);
      }
      return;
    }
    
    // Regular chat mode
    console.log('💡 Ideation message:', message);
    setChatMessages([...chatMessages, { from: 'user', text: message }]);
    setMessage('');
    
    // Simulate AI response
    setTimeout(() => {
      setChatMessages(prev => [...prev, { 
        from: 'ai', 
        text: 'Great idea! I can help you with that. Let me know more details about what you want to create.' 
      }]);
    }, 1000);
  };

  const handleVoiceInput = () => {
    console.log('🎤 Voice input triggered in ideation');
    // Voice input functionality can be integrated here
  };

  const handleAddMedia = () => {
    console.log('📷 Add media triggered in ideation');
    // Media picker functionality can be integrated here
  };


  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.modalContainer}>
              {/* Header */}
              <View style={styles.header}>
                {onBack && (
                  <TouchableOpacity onPress={onBack} style={styles.backButton}>
                    <MaterialIcons name="arrow-back" size={24} color="#ffffff" />
                  </TouchableOpacity>
                )}
                <View style={styles.headerContent}>
                  <View style={styles.logoBox}>
                    <Image 
                      source={require('../../assets/images/icon.png')}
                      style={styles.psLogo}
                      resizeMode="contain"
                    />
                  </View>
                  <View style={styles.headerTextContainer}>
                    <Text style={styles.headerTitle}>Poster Making</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                  <MaterialIcons name="close" size={24} color="#ffffff" />
                </TouchableOpacity>
              </View>

              {/* PosterLoading overlay */}
              <PosterLoading visible={showLoading} />

              {/* Chat Area */}
              {questions.length > 0 && currentQuestionIndex < questions.length ? (
                // Question mode - show current question
                <ScrollView 
                  ref={scrollViewRef}
                  style={styles.chatArea}
                  contentContainerStyle={styles.chatContent}
                  onContentSizeChange={() => {
                    // Auto-scroll when content size changes
                    scrollViewRef.current?.scrollToEnd({ animated: true });
                  }}
                >
                  {chatMessages.map((msg, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.chatBubble,
                        msg.from === 'user' ? styles.chatBubbleUser : styles.chatBubbleAI,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chatText,
                          msg.from === 'user' ? styles.chatTextUser : styles.chatTextAI,
                        ]}
                      >
                        {msg.text}
                      </Text>
                    </View>
                  ))}
                  
                  {/* Current question */}
                  {questions[currentQuestionIndex] && (
                    <View style={[styles.chatBubble, styles.chatBubbleAI]}>
                      <Text style={[styles.chatText, styles.chatTextAI]}>
                        {questions[currentQuestionIndex].question}
                      </Text>
                      {/* Show examples (first 2 options) */}
                      {questions[currentQuestionIndex].options && 
                       questions[currentQuestionIndex].options!.length > 0 && (
                        <View style={styles.examplesContainer}>
                          <Text style={styles.examplesLabel}>Examples:</Text>
                          {questions[currentQuestionIndex].options!.slice(0, 2).map((opt, idx) => (
                            <Text key={idx} style={styles.exampleText}>
                              • {opt.value}
                            </Text>
                          ))}
                        </View>
                      )}
                      <Text style={styles.questionProgress}>
                        Question {currentQuestionIndex + 1} of {questions.length}
                      </Text>
                    </View>
                  )}
                </ScrollView>
              ) : chatMessages.length > 0 ? (
                <ScrollView 
                  ref={scrollViewRef}
                  style={styles.chatArea}
                  contentContainerStyle={styles.chatContent}
                  onContentSizeChange={() => {
                    // Auto-scroll when content size changes
                    scrollViewRef.current?.scrollToEnd({ animated: true });
                  }}
                >
                  {chatMessages.map((msg, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.chatBubble,
                        msg.from === 'user' ? styles.chatBubbleUser : styles.chatBubbleAI,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chatText,
                          msg.from === 'user' ? styles.chatTextUser : styles.chatTextAI,
                        ]}
                      >
                        {msg.text}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              ) : (
                <View style={styles.emptyState}>
                  <MaterialIcons name="lightbulb-outline" size={80} color="#31A8FF" />
                  <Text style={styles.welcomeText}>Welcome!</Text>
                  <Text style={styles.descriptionText}>
                    I&apos;m here to help you with your idea.{'\n'}
                    Start typing your message below!
                  </Text>
                </View>
              )}

              {/* Input Section */}
              <View style={styles.inputWrapper}>
                <View style={styles.inputContainer}>
                  <TouchableOpacity
                    style={styles.iconButton}
                    onPress={handleAddMedia}
                  >
                    <Ionicons name="add" size={24} color="#FFFFFF" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.iconButton}
                    onPress={handleVoiceInput}
                  >
                    <MaterialIcons name="mic-none" size={24} color="#FFFFFF" />
                  </TouchableOpacity>

                  <TextInput
                    style={styles.textInput}
                    placeholder={
                      questions.length > 0 && currentQuestionIndex < questions.length
                        ? "Type your answer..."
                        : "Type or say what you want to do?"
                    }
                    placeholderTextColor="#666666"
                    value={message}
                    onChangeText={(text) => {
                      // Limit to 50 characters for question answers
                      if (questions.length > 0 && currentQuestionIndex < questions.length) {
                        const limitedText = text.length > 50 ? text.substring(0, 50) : text;
                        setMessage(limitedText);
                      } else {
                        setMessage(text);
                      }
                    }}
                    maxLength={questions.length > 0 && currentQuestionIndex < questions.length ? 50 : undefined}
                    multiline={false}
                    editable={!showLoading}
                    onSubmitEditing={handleSend}
                    returnKeyType="send"
                  />

                  <TouchableOpacity
                    style={[styles.sendButton, message.trim() && styles.sendButtonActive]}
                    onPress={handleSend}
                    disabled={!message.trim()}
                  >
                    <MaterialIcons name="send" size={20} color="#ffffff" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#1a1a1a',
    height: '100%',
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  logoBox: {
    width: 40,
    height: 40,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  psLogo: {
    width: 40,
    height: 40,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#999999',
    marginTop: 2,
  },
  backButton: {
    padding: 4,
    marginRight: 8,
  },
  closeButton: {
    padding: 4,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  welcomeText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#ffffff',
    marginTop: 20,
    marginBottom: 12,
  },
  descriptionText: {
    fontSize: 14,
    color: '#999999',
    textAlign: 'center',
    lineHeight: 20,
  },
  chatArea: {
    flex: 1,
    paddingHorizontal: 16,
  },
  chatContent: {
    paddingVertical: 16,
  },
  chatBubble: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginVertical: 5,
    maxWidth: '85%',
  },
  chatBubbleUser: {
    backgroundColor: '#31a8ff',
    alignSelf: 'flex-end',
  },
  chatBubbleAI: {
    backgroundColor: '#2f2f31',
    alignSelf: 'flex-start',
  },
  chatText: {
    fontSize: 15,
    lineHeight: 20,
  },
  chatTextUser: {
    color: '#ffffff',
  },
  chatTextAI: {
    color: '#e8e8e8',
  },
  inputWrapper: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: 7, // Moved up by 5px (was 12, now 7)
    backgroundColor: '#1a1a1a',
    borderTopWidth: 1,
    borderTopColor: '#2a2a2a',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2a2a2a',
    borderRadius: 25,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 50,
    gap: 8,
  },
  iconButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    color: '#ffffff',
    fontSize: 15,
    maxHeight: 100,
    paddingVertical: 8,
    ...(Platform.OS === 'web' && {
      outlineStyle: 'none' as any,
      outlineWidth: 0,
    }),
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2d2d2d',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonActive: {
    backgroundColor: '#31a8ff',
  },
  questionProgress: {
    fontSize: 12,
    color: '#999999',
    marginTop: 8,
  },
  examplesContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#3a3a3a',
  },
  examplesLabel: {
    fontSize: 13,
    color: '#999999',
    marginBottom: 6,
    fontWeight: '500',
  },
  exampleText: {
    fontSize: 13,
    color: '#cccccc',
    marginTop: 4,
    lineHeight: 18,
  },
});

