// Couvertures éditoriales illustrées : dégradé, formes organiques, motif ndop discret, portrait.
// Pas de photographie : illustrations originales en attendant celles de l'illustratrice (et jamais de photo de mineure).
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Cover as CoverSpec } from '../content/magazine';
import { NdopPattern, Portrait } from './Illustration';

export function Cover({ cover, height, radius = 24, children, style, artSize }: { cover: CoverSpec; height: number; radius?: number; children?: ReactNode; style?: StyleProp<ViewStyle>; artSize?: number }) {
  const a = artSize ?? Math.round(height * 0.78);
  return (
    <LinearGradient colors={[cover.from, cover.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ height, borderRadius: radius, overflow: 'hidden' }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute' }}>
        <Path d="M250 -20 C330 10 420 40 410 130 C400 210 320 250 250 230 C190 212 210 150 230 110 C250 70 190 -40 250 -20 Z" fill="#FFFFFF" opacity={0.1} />
        <Path d="M-30 170 C20 140 90 160 110 200 C130 240 60 270 0 260 C-50 252 -70 190 -30 170 Z" fill="#FFFFFF" opacity={0.08} />
        <Path d="M300 190 C330 180 360 200 350 225 C340 248 300 245 292 222 C286 206 288 194 300 190 Z" fill="#F2C98A" opacity={0.35} />
      </Svg>
      <NdopPattern opacity={0.08} />
      <View style={{ position: 'absolute', right: cover.art === 'duo' ? 8 : 12, bottom: -Math.round(a * 0.06), flexDirection: 'row', alignItems: 'flex-end' }} accessible={false}>
        {cover.art === 'motif' ? (
          <Text style={{ fontSize: Math.round(a * 0.5), marginRight: 18, marginBottom: Math.round(a * 0.2) }}>{cover.emoji ?? '✨'}</Text>
        ) : cover.art === 'duo' ? (
          <>
            <Portrait variant="femme" size={a} bg="#FFFFFF22" />
            <View style={{ marginLeft: -a * 0.28 }}>
              <Portrait variant="jeune" size={Math.round(a * 0.74)} bg="#FFFFFF33" />
            </View>
          </>
        ) : (
          <Portrait variant={cover.art} size={a} bg="#FFFFFF22" />
        )}
      </View>
      {children}
    </LinearGradient>
  );
}
