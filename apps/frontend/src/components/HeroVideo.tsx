import React from 'react';
import { Image, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C } from '../theme';

const clear = C.bg + '00';

// Native: статичний кадр ролика. Саме відео грає лише у вебверсії, див. HeroVideo.web.tsx.
export function HeroVideo() {
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: '100%', aspectRatio: 16 / 9 }}>
    <Image source={require('../../public/video/kladka-hero-iso-poster.jpg')} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
    <LinearGradient colors={[C.bg, clear, clear, C.bg]} locations={[0, 0.16, 0.84, 1]} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
  </View>;
}
