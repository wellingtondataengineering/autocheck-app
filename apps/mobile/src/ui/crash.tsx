import type { ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { hideSplash } from '../lib/splash';
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  useEffect(hideSplash, []);
  return <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 14, backgroundColor: '#f6f9fc' }}>
    <Text style={{ fontSize: 22, fontWeight: '700', color: '#071123' }}>Esta tela parou de funcionar</Text>
    <Text style={{ fontSize: 16, color: '#56606e' }}>O que você já preencheu na inspeção está salvo neste aparelho.</Text>
    <Pressable role="button" onPress={() => { void retry(); }} style={{ backgroundColor: '#2e64ea', borderRadius: 12, padding: 15 }}><Text style={{ color: '#fff', fontWeight: '700', textAlign: 'center', fontSize: 16 }}>Tentar de novo</Text></Pressable>
  </View>;
}
