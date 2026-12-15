// Animations douces de 200 à 300 ms (section 7), désactivées si le téléphone demande moins d'animations.
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

export const NATIVE = Platform.OS !== 'web';
export const DURATION = 260;
export const EASE = Easing.bezier(0.22, 1, 0.36, 1);

let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled?.()
  .then((v) => (reduceMotion = v))
  .catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => (reduceMotion = v));

export function useReducedMotion(): boolean {
  const [v, setV] = useState(reduceMotion);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then(setV).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setV);
    return () => sub?.remove();
  }, []);
  return v;
}

export const isReducedMotion = () => reduceMotion;

/** Apparition : fondu et léger glissement vers le haut, avec un décalage selon l'ordre. */
export function FadeIn({ children, index = 0, style, from = 14 }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle>; from?: number }) {
  const reduced = useReducedMotion();
  const v = useState(() => new Animated.Value(reduced ? 1 : 0))[0];
  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return;
    }
    const a = Animated.timing(v, { toValue: 1, duration: DURATION, delay: Math.min(index, 8) * 55, easing: EASE, useNativeDriver: NATIVE });
    a.start();
    return () => a.stop();
  }, [reduced, index, v]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Bouton qui s'enfonce légèrement au toucher. */
export function PressableScale({ style, containerStyle, children, pressedScale = 0.97, ...rest }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; containerStyle?: StyleProp<ViewStyle>; children?: ReactNode; pressedScale?: number }) {
  const v = useState(() => new Animated.Value(1))[0];
  const to = (toValue: number) => {
    if (reduceMotion) return;
    Animated.spring(v, { toValue, useNativeDriver: NATIVE, speed: 40, bounciness: toValue === 1 ? 8 : 0 }).start();
  };
  return (
    <Pressable
      {...rest}
      style={containerStyle}
      onPressIn={(e) => {
        to(pressedScale);
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1);
        rest.onPressOut?.(e);
      }}
    >
      <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Valeur animée qui suit une cible (barre de progression, anneau, curseur). */
export function useAnimatedValue(target: number, duration = DURATION * 1.6, native = false) {
  const v = useState(() => new Animated.Value(reduceMotion ? target : 0))[0];
  useEffect(() => {
    if (reduceMotion) {
      v.setValue(target);
      return;
    }
    const a = Animated.timing(v, { toValue: target, duration, easing: EASE, useNativeDriver: native && NATIVE });
    a.start();
    return () => a.stop();
  }, [target, duration, native, v]);
  return v;
}

/** Flottement lent et continu (illustrations d'accueil). */
export function Float({ children, amplitude = 5, period = 3200 }: { children: ReactNode; amplitude?: number; period?: number }) {
  const reduced = useReducedMotion();
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: period / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        Animated.timing(v, { toValue: 0, duration: period / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, v, period]);
  return <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-amplitude, amplitude] }) }] }}>{children}</Animated.View>;
}
