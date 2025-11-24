import React from 'react';
import { FlatList, Image, View, StyleSheet, Dimensions, TouchableOpacity, Text } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

const { width } = Dimensions.get('window');
const ITEM_WIDTH = (width - 60) / 2;

interface Project {
  id: string;
  uri: string;
  name: string;
  date: string;
}

interface PreviousProjectsProps {
  projects: Project[];
}

export default function PreviousProjects({ projects }: PreviousProjectsProps) {
  return (
    <FlatList
      data={projects}
      keyExtractor={item => item.id}
      numColumns={2}
      contentContainerStyle={styles.listContainer}
      columnWrapperStyle={styles.row}
      scrollEnabled={false}
      renderItem={({ item }) => (
        <TouchableOpacity style={styles.projectCard}>
          <Image 
            source={{ uri: item.uri }} 
            style={styles.projectImage}
            resizeMode="cover"
          />
          <View style={styles.checkIcon}>
            <Ionicons name="checkmark" size={16} color="#ffffff" />
          </View>
          <View style={styles.moreIcon}>
            <Ionicons name="ellipsis-vertical" size={16} color="#ffffff" />
          </View>
          <View style={styles.projectInfo}>
            <Text style={styles.projectName}>{item.name}</Text>
            <Text style={styles.projectDate}>{item.date}</Text>
          </View>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  listContainer: {
    paddingHorizontal: 20,
  },
  row: {
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  projectCard: {
    width: ITEM_WIDTH,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  projectImage: {
    width: '100%',
    height: 200,
    backgroundColor: '#2a2a2a',
  },
  checkIcon: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#00d084',
    justifyContent: 'center',
    alignItems: 'center',
  },
  moreIcon: {
    position: 'absolute',
    bottom: 50,
    right: 10,
  },
  projectInfo: {
    padding: 12,
    backgroundColor: '#1a1a1a',
  },
  projectName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '500',
  },
  projectDate: {
    color: '#888',
    fontSize: 11,
    marginTop: 2,
  },
});
