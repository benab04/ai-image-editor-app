import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useState } from 'react';
import {
    Image,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import BackgroundEditing from './AI Studio Functions/BackgroundEditing';
import CameraControls from './AI Studio Functions/CameraControls';
import Lighting from './AI Studio Functions/Lighting';
import SubjectEditing from './AI Studio Functions/SubjectEditing';
import AddProps from './Manual Editor Tools/AddProps';
import ShareButton from './ShareButton';

interface AIStudioModalProps {
    visible: boolean;
    onClose: () => void;
    currentImage: string | null;
}

type EditTab = 'subject' | 'background' | 'props' | 'lighting' | 'camera';

export default function AIStudioModal({ visible, onClose, currentImage }: AIStudioModalProps) {
    const [selectedTab, setSelectedTab] = useState<EditTab | null>(null);
    const [showComparison, setShowComparison] = useState(false);
    const [showSubjectEditing, setShowSubjectEditing] = useState(false);
    const [showBackgroundEditing, setShowBackgroundEditing] = useState(false);
    const [showCameraControls, setShowCameraControls] = useState(false);
    const [showLighting, setShowLighting] = useState(false);
    const [showProps, setShowProps] = useState(false);

    const tabs: { id: EditTab; icon: string; label: string }[] = [
        { id: 'subject', icon: 'person-outline', label: 'Subject' },
        { id: 'background', icon: 'layers', label: 'Background' },
        { id: 'props', icon: 'auto-fix-high', label: 'Props' },
        { id: 'lighting', icon: 'lightbulb-outline', label: 'Lighting' },
        { id: 'camera', icon: 'camera-alt', label: 'Camera' },
    ];

    const handleUndo = () => {
        console.log('Undo pressed');
    };

    const handleRedo = () => {
        console.log('Redo pressed');
    };

    const handleDownload = () => {
        console.log('Download pressed');
    };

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
                    <TouchableOpacity style={styles.headerButton} onPress={onClose}>
                        <MaterialIcons name="arrow-back" size={24} color="#ffffff" />
                    </TouchableOpacity>

                    <Text style={styles.headerTitle}>AI Studio</Text>

                    <View style={styles.headerActions}>
                        <TouchableOpacity style={styles.headerButton} onPress={handleUndo}>
                            <MaterialIcons name="undo" size={24} color="#ffffff" />
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.headerButton} onPress={handleRedo}>
                            <MaterialIcons name="redo" size={24} color="#ffffff" />
                        </TouchableOpacity>
                        {/* <ShareButton isDarkMode={true} /> */}
                    </View>
                </View>

                {/* Main Content */}
                <View style={styles.mainContent}>
                    {/* Image Preview */}
                    <View style={styles.imageContainer}>
                        {currentImage ? (
                            <Image
                                source={{ uri: currentImage }}
                                style={styles.previewImage}
                                resizeMode="contain"
                            />
                        ) : (
                            <View style={styles.placeholderContainer}>
                                <MaterialIcons name="image" size={64} color="#666" />
                                {/* <Text style={styles.placeholderText}>No image loaded</Text> */}
                            </View>
                        )}
                    </View>

                    {/* Comparison Thumbnails */}
                    {currentImage && (
                        <View style={styles.thumbnailsContainer}>
                            <TouchableOpacity
                                style={[styles.thumbnail, !showComparison && styles.thumbnailActive]}
                                onPress={() => setShowComparison(false)}
                            >
                                <Image
                                    source={{ uri: currentImage }}
                                    style={styles.thumbnailImage}
                                    resizeMode="cover"
                                />
                                <View style={styles.thumbnailLabel}>
                                    <Text style={styles.thumbnailLabelText}>Edited</Text>
                                </View>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.thumbnail, showComparison && styles.thumbnailActive]}
                                onPress={() => setShowComparison(true)}
                            >
                                <Image
                                    source={{ uri: currentImage }}
                                    style={styles.thumbnailImage}
                                    resizeMode="cover"
                                />
                                <View style={styles.thumbnailLabel}>
                                    <Text style={styles.thumbnailLabelText}>Original</Text>
                                </View>
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Edit Tabs */}
                    <View style={styles.tabsContainer}>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.tabsScrollContent}
                        >
                            {tabs.map((tab) => (
                                <TouchableOpacity
                                    key={tab.id}
                                    style={[
                                        styles.tabButton,
                                        selectedTab === tab.id && styles.tabButtonActive
                                    ]}
                                    onPress={() => {
                                        setSelectedTab(tab.id);
                                        if (tab.id === 'subject') {
                                            setShowSubjectEditing(true);
                                        } else if (tab.id === 'background') {
                                            setShowBackgroundEditing(true);
                                        } else if (tab.id === 'props') {
                                            setShowProps(true);
                                        } else if (tab.id === 'camera') {
                                            setShowCameraControls(true);
                                        } else if (tab.id === 'lighting') {
                                            setShowLighting(true);
                                        }
                                    }}
                                >
                                    <MaterialIcons
                                        name={tab.icon as any}
                                        size={24}
                                        color={selectedTab === tab.id ? '#31a8ff' : '#ffffff'}
                                    />
                                    <Text
                                        style={[
                                            styles.tabLabel,
                                            selectedTab === tab.id && styles.tabLabelActive
                                        ]}
                                    >
                                        {tab.label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>

                    {/* Instructions */}
                    <View style={styles.instructionsContainer}>
                        {selectedTab ? (
                            <Text style={styles.instructionsText}>
                                Editing {selectedTab} • Apply your changes here
                            </Text>
                        ) : (
                            <Text style={styles.instructionsText}>
                                Select a tab above to start editing
                            </Text>
                        )}
                    </View>
                </View>
            </View>

            {/* Subject Editing Modal */}
            <SubjectEditing
                visible={showSubjectEditing}
                onClose={() => setShowSubjectEditing(false)}
            />

            {/* Background Editing Modal */}
            <BackgroundEditing
                visible={showBackgroundEditing}
                onClose={() => setShowBackgroundEditing(false)}
            />

            {/* Camera Controls Modal */}
            <CameraControls
                visible={showCameraControls}
                onClose={() => setShowCameraControls(false)}
            />

            {/* Lighting Modal */}
            <Lighting
                visible={showLighting}
                onClose={() => setShowLighting(false)}
            />

            {/* Props Modal */}
            <AddProps
                visible={showProps}
                onClose={() => setShowProps(false)}
            />
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#1a1a1a',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        paddingTop: 50,
        backgroundColor: '#0d1117',
        borderBottomWidth: 1,
        borderBottomColor: '#30363d',
    },
    headerButton: {
        padding: 8,
        borderRadius: 8,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#ffffff',
        flex: 1,
        marginLeft: 12,
    },
    headerActions: {
        flexDirection: 'row',
        gap: 4,
    },
    mainContent: {
        flex: 1,
    },
    imageContainer: {
        flex: 1,
        backgroundColor: '#0d1117',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    previewImage: {
        width: '100%',
        height: '100%',
        borderRadius: 12,
    },
    placeholderContainer: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    placeholderText: {
        color: '#666',
        fontSize: 16,
        marginTop: 12,
    },
    thumbnailsContainer: {
        flexDirection: 'row',
        paddingHorizontal: 20,
        paddingVertical: 16,
        gap: 12,
        backgroundColor: '#1a1a1a',
    },
    thumbnail: {
        width: 120,
        height: 120,
        borderRadius: 12,
        overflow: 'hidden',
        borderWidth: 3,
        borderColor: 'transparent',
        position: 'relative',
    },
    thumbnailActive: {
        borderColor: '#31a8ff',
    },
    thumbnailImage: {
        width: '100%',
        height: '100%',
    },
    thumbnailLabel: {
        position: 'absolute',
        bottom: 8,
        left: 8,
        right: 8,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        paddingVertical: 4,
        paddingHorizontal: 8,
        borderRadius: 6,
        alignItems: 'center',
    },
    thumbnailLabelText: {
        color: '#ffffff',
        fontSize: 12,
        fontWeight: '600',
    },
    tabsContainer: {
        backgroundColor: '#0d1117',
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: '#30363d',
    },
    tabsScrollContent: {
        paddingHorizontal: 16,
        gap: 8,
    },
    tabButton: {
        flexDirection: 'column',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 12,
        backgroundColor: '#1a1a1a',
        minWidth: 80,
    },
    tabButtonActive: {
        backgroundColor: '#232325',
    },
    tabLabel: {
        color: '#ffffff',
        fontSize: 12,
        marginTop: 6,
        fontWeight: '500',
    },
    tabLabelActive: {
        color: '#31a8ff',
    },
    instructionsContainer: {
        backgroundColor: '#0d1117',
        paddingVertical: 20,
        paddingHorizontal: 20,
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: '#30363d',
    },
    instructionsText: {
        color: '#888',
        fontSize: 14,
        textAlign: 'center',
    },
});
