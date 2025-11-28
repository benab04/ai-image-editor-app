import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useState } from 'react';
import {
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View
} from 'react-native';

interface SubjectEditingProps {
    visible: boolean;
    onClose: () => void;
}

export default function SubjectEditing({ visible, onClose }: SubjectEditingProps) {
    const [messages, setMessages] = useState([
        {
            id: '1',
            text: "Hi! I'm here to help you edit the subject. What would you like to do?",
            time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
            isUser: false
        }
    ]);

    const quickActions = [
        { id: 'remove-bg', label: 'Remove background' },
        { id: 'enhance', label: 'Enhance details' },
        { id: 'change-pose', label: 'Change pose' },
        { id: 'change-outfit', label: 'Change outfit' },
    ];

    const handleQuickAction = (actionId: string) => {
        console.log('Quick action:', actionId);
        // Add user message
        const newMessage = {
            id: Date.now().toString(),
            text: quickActions.find(a => a.id === actionId)?.label || '',
            time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
            isUser: true
        };
        setMessages([...messages, newMessage]);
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
                    <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
                        <View style={styles.modalContainer}>
                            {/* Header */}
                            <View style={styles.header}>
                                <View style={styles.headerDragHandle} />
                                <View style={styles.headerContent}>
                                    <Text style={styles.headerTitle}>Subject Editing</Text>
                                    <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                                        <MaterialIcons name="close" size={24} color="#ffffff" />
                                    </TouchableOpacity>
                                </View>
                            </View>

                            {/* Messages */}
                            <ScrollView style={styles.messagesContainer} contentContainerStyle={styles.messagesContent}>
                                {messages.map((message) => (
                                    <View
                                        key={message.id}
                                        style={[
                                            styles.messageBubble,
                                            message.isUser ? styles.userMessage : styles.aiMessage
                                        ]}
                                    >
                                        <Text style={styles.messageText}>{message.text}</Text>
                                        <Text style={styles.messageTime}>{message.time}</Text>
                                    </View>
                                ))}
                            </ScrollView>

                            {/* Quick Actions */}
                            <View style={styles.quickActionsContainer}>
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={styles.quickActionsScroll}
                                >
                                    {quickActions.map((action) => (
                                        <TouchableOpacity
                                            key={action.id}
                                            style={styles.quickActionButton}
                                            onPress={() => handleQuickAction(action.id)}
                                        >
                                            <Text style={styles.quickActionText}>{action.label}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                        </View>
                    </TouchableWithoutFeedback>
                </View>
            </TouchableWithoutFeedback>
        </Modal>
    );
} const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'flex-end',
    },
    modalContainer: {
        backgroundColor: '#1a1a1a',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        height: '70%',
        paddingBottom: 20,
    },
    header: {
        paddingTop: 8,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#30363d',
    },
    headerDragHandle: {
        width: 40,
        height: 4,
        backgroundColor: '#666',
        borderRadius: 2,
        alignSelf: 'center',
        marginBottom: 12,
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#ffffff',
    },
    closeButton: {
        padding: 4,
    },
    messagesContainer: {
        flex: 1,
        paddingHorizontal: 20,
    },
    messagesContent: {
        paddingVertical: 20,
        gap: 16,
    },
    messageBubble: {
        maxWidth: '80%',
        padding: 12,
        borderRadius: 16,
    },
    aiMessage: {
        backgroundColor: '#2d2d2d',
        alignSelf: 'flex-start',
        borderBottomLeftRadius: 4,
    },
    userMessage: {
        backgroundColor: '#31a8ff',
        alignSelf: 'flex-end',
        borderBottomRightRadius: 4,
    },
    messageText: {
        color: '#ffffff',
        fontSize: 15,
        lineHeight: 20,
        marginBottom: 4,
    },
    messageTime: {
        color: 'rgba(255, 255, 255, 0.6)',
        fontSize: 11,
        alignSelf: 'flex-end',
    },
    quickActionsContainer: {
        paddingTop: 16,
        paddingBottom: 8,
        borderTopWidth: 1,
        borderTopColor: '#30363d',
    },
    quickActionsScroll: {
        paddingHorizontal: 20,
        gap: 8,
    },
    quickActionButton: {
        backgroundColor: '#2d2d2d',
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#444',
    },
    quickActionText: {
        color: '#ffffff',
        fontSize: 14,
        fontWeight: '500',
    },
});
