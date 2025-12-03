import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import LearnPage from '../../components/learn/LearnPage';

export default function LearnScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }} edges={['top']}>
      <StatusBar style="light" />
      <LearnPage />
    </SafeAreaView>
  );
}
