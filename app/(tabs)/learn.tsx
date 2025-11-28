import React from 'react';
import { StatusBar } from 'expo-status-bar';
import LearnPage from '../../components/learn/LearnPage';

export default function LearnScreen() {
  return (
    <>
      <StatusBar style="light" />
      <LearnPage />
    </>
  );
}
