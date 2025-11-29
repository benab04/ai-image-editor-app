import React from 'react';
import {
    Modal,
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    FlatList,
    Dimensions,

} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface AddPropsProps {
    visible: boolean;
    onClose: () => void;
}

const { width: screenWidth } = Dimensions.get('window');

const primaryProps = [
    { id: 'chair', label: 'Chair', color: '#37474F' },
    { id: 'stool', label: 'Stool', color: '#263238' },
    { id: 'plant', label: 'Plant', color: '#2E7D32' },
    { id: 'softbox', label: 'Softbox', color: '#BF360C' },
    { id: 'table', label: 'Table', color: '#6A1B9A' },
    { id: 'reflector', label: 'Reflector', color: '#FFB300' },
];

const popularProps = [
    'Backdrop', 'Tripod', 'Monitor', 'Lamp', 'Camera', 'Lens'
];

export default function AddProps({ visible, onClose }: AddPropsProps) {
    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={true}
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />

                <View style={styles.modalContainer}>
                    <View style={styles.header}>
                        <View style={styles.dragHandle} />
                        <View style={styles.headerRow}>
                            <Text style={styles.title}>Add Props</Text>
                            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                                <MaterialIcons name="close" size={20} color="#ffffff" />
                            </TouchableOpacity>
                        </View>
                        <Text style={styles.subtitle}>Tap any prop to add it to the canvas. You can drag and resize props on the canvas.</Text>
                    </View>

                    <View style={styles.content}>
                        {/* First row: horizontally scrollable primary props */}
                        <View style={styles.firstRowContainer}>
                            <FlatList
                                data={primaryProps}
                                keyExtractor={(item) => item.id}
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.firstRowScroll}
                                renderItem={({ item }) => (
                                    <TouchableOpacity style={[styles.propCard, { backgroundColor: '#121418' }]} activeOpacity={0.85}>
                                        <View style={[styles.propIcon, { borderColor: item.color }]}>
                                            <MaterialIcons name="inventory" size={28} color={item.color} />
                                        </View>
                                        <Text style={styles.propLabel}>{item.label}</Text>
                                    </TouchableOpacity>
                                )}
                            />
                        </View>

                        {/* Divider */}
                        <View style={styles.divider} />

                        {/* Popular Props grid */}
                        <View style={styles.popularSection}>
                            <Text style={styles.sectionTitle}>Popular Props</Text>
                            <View style={styles.popularGrid}>
                                {popularProps.map((p) => (
                                    <TouchableOpacity key={p} style={styles.popularCard} activeOpacity={0.85}>
                                        <MaterialIcons name="crop-free" size={20} color="#ffffff" />
                                        <Text style={styles.popularLabel}>{p}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>

                        <View style={styles.footerSpace} />
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.6)'
    },
    backdrop: { flex: 1 },
    modalContainer: {
        height: '70%',
        backgroundColor: '#0e1114',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        overflow: 'hidden'
    },
    header: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#202428'
    },
    dragHandle: {
        width: 48,
        height: 4,
        backgroundColor: '#202428',
        borderRadius: 2,
        alignSelf: 'center',
        marginBottom: 10
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },
    title: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700'
    },
    closeButton: { padding: 6 },
    subtitle: { color: '#9aa1a9', marginTop: 8, fontSize: 13 },
    content: { flex: 1, paddingHorizontal: 12, paddingTop: 12 },
    firstRowContainer: { height: 140 },
    firstRowScroll: { paddingLeft: 6, paddingRight: 12, alignItems: 'center' },
    propCard: {
        width: Math.round(screenWidth * 0.38),
        marginRight: 12,
        borderRadius: 12,
        padding: 14,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'transparent'
    },
    propIcon: {
        width: 64,
        height: 64,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: '#333',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
        backgroundColor: 'rgba(255,255,255,0.02)'
    },
    propLabel: { color: '#fff', fontSize: 14, fontWeight: '600' },
    divider: { height: 1, backgroundColor: '#202428', marginVertical: 12 },
    popularSection: { paddingHorizontal: 6 },
    sectionTitle: { color: '#c9ced2', fontSize: 14, marginBottom: 10 },
    popularGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    popularCard: {
        width: (screenWidth - 48) / 3,
        height: 72,
        backgroundColor: '#0b0d0f',
        borderRadius: 10,
        marginRight: 12,
        marginBottom: 12,
        justifyContent: 'center',
        alignItems: 'center'
    },
    popularLabel: { color: '#fff', marginTop: 6, fontSize: 12 },
    footerSpace: { height: 24 }
});
