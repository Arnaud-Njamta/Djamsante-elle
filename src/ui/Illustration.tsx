// Illustrations vectorielles (section 7 : filles et femmes africaines, tissus wax).
// Dessinées en SVG pour rester nettes sur iPad et légères ; à remplacer par celles de l'illustratrice.
import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Pattern, Rect } from 'react-native-svg';

type Variant = 'femme' | 'jeune';

export function Portrait({ variant = 'femme', size = 160, bg = '#EEE9FB' }: { variant?: Variant; size?: number; bg?: string }) {
  const id = useId().replace(/:/g, '');
  const wax = `wax${id}`;
  const wrap = `wrap${id}`;
  const clip = `clip${id}`;
  const jeune = variant === 'jeune';
  const skin = jeune ? '#6E4228' : '#8D5A3B';
  const neck = jeune ? '#5C3620' : '#7A4A2E';
  const cheek = jeune ? '#9A5A3C' : '#B5704C';
  const dress = jeune ? '#5034A3' : '#08796F';
  const dressDeep = jeune ? '#3A2678' : '#06594F';
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" accessible={false}>
      <Defs>
        <Pattern id={wax} width={16} height={16} patternUnits="userSpaceOnUse">
          <Rect width={16} height={16} fill={dress} />
          {jeune ? (
            <>
              <Path d="M8 2 L14 8 L8 14 L2 8 Z" fill="none" stroke="#5FD3C4" strokeWidth={1.5} />
              <Circle cx={8} cy={8} r={1.6} fill="#F2C98A" />
            </>
          ) : (
            <>
              <Circle cx={8} cy={8} r={4.2} fill="none" stroke="#F2C98A" strokeWidth={1.6} />
              <Circle cx={8} cy={8} r={1.4} fill="#F9E3EA" />
              <Circle cx={0} cy={0} r={1.6} fill="#F2C98A" />
              <Circle cx={16} cy={0} r={1.6} fill="#F2C98A" />
              <Circle cx={0} cy={16} r={1.6} fill="#F2C98A" />
              <Circle cx={16} cy={16} r={1.6} fill="#F2C98A" />
            </>
          )}
        </Pattern>
        <Pattern id={wrap} width={12} height={12} patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <Rect width={12} height={12} fill="#B83A62" />
          <Rect width={12} height={4} fill="#E07A9A" />
          <Circle cx={6} cy={8.5} r={1.3} fill="#FFF3DF" />
        </Pattern>
        <ClipPath id={clip}>
          <Circle cx={100} cy={100} r={96} />
        </ClipPath>
      </Defs>
      <Circle cx={100} cy={100} r={96} fill={bg} />
      <G clipPath={`url(#${clip})`}>
        <Circle cx={150} cy={52} r={20} fill="#F2C98A" opacity={0.55} />
        <Circle cx={44} cy={128} r={9} fill="#5FD3C4" opacity={0.35} />
        {jeune ? (
          <>
            <Circle cx={66} cy={58} r={21} fill="#2B1A12" />
            <Circle cx={134} cy={58} r={21} fill="#2B1A12" />
            <Rect x={58} y={64} width={14} height={5} rx={2.5} fill="#5FD3C4" />
            <Rect x={128} y={64} width={14} height={5} rx={2.5} fill="#5FD3C4" />
          </>
        ) : null}
        <Path d="M30 210 C30 158 62 136 100 136 C138 136 170 158 170 210 Z" fill={`url(#${wax})`} />
        <Path d="M78 140 C86 152 114 152 122 140 L118 136 C110 142 90 142 82 136 Z" fill={dressDeep} />
        <Rect x={88} y={108} width={24} height={34} rx={11} fill={neck} />
        <Ellipse cx={100} cy={92} rx={29} ry={33} fill={skin} />
        {jeune ? (
          <Path d="M70 92 C64 62 82 50 100 50 C118 50 136 62 130 92 C126 76 114 68 100 68 C86 68 74 76 70 92 Z" fill="#2B1A12" />
        ) : (
          <>
            <Path d="M70 90 C62 52 86 30 110 33 C138 36 152 62 136 92 C132 72 116 60 100 61 C84 62 74 74 70 90 Z" fill={`url(#${wrap})`} />
            <Path d="M104 36 C114 14 140 16 140 30 C140 42 124 44 112 40 Z" fill={`url(#${wrap})`} />
            <Path d="M110 38 C126 22 150 30 144 44 C138 54 122 48 114 42 Z" fill="#9C2F52" />
          </>
        )}
        <Path d="M86 92 q5 4 10 0" stroke="#3B2216" strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Path d="M106 92 q5 4 10 0" stroke="#3B2216" strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Path d="M92 108 q9 7 18 0" stroke="#3B2216" strokeWidth={2.6} fill="none" strokeLinecap="round" />
        <Circle cx={84} cy={102} r={4} fill={cheek} opacity={0.6} />
        <Circle cx={118} cy={102} r={4} fill={cheek} opacity={0.6} />
        <Circle cx={71} cy={104} r={3.4} fill="#F2C98A" />
      </G>
    </Svg>
  );
}

/** Motif discret inspiré du ndop (losanges, cercles, grille), posé en fond des bandeaux. */
export function NdopPattern({ color = '#FFFFFF', opacity = 0.12, cell = 34 }: { color?: string; opacity?: number; cell?: number }) {
  const id = `ndop${useId().replace(/:/g, '')}`;
  const c = cell;
  const h = c / 2;
  return (
    <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" accessible={false} pointerEvents="none">
      <Defs>
        <Pattern id={id} width={c} height={c} patternUnits="userSpaceOnUse">
          <Path d={`M${h} 3 L${c - 3} ${h} L${h} ${c - 3} L3 ${h} Z`} fill="none" stroke={color} strokeWidth={1.4} />
          <Circle cx={h} cy={h} r={c * 0.12} fill="none" stroke={color} strokeWidth={1.4} />
          <Circle cx={0} cy={0} r={1.8} fill={color} />
          <Circle cx={c} cy={0} r={1.8} fill={color} />
          <Circle cx={0} cy={c} r={1.8} fill={color} />
          <Circle cx={c} cy={c} r={1.8} fill={color} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} opacity={opacity} />
    </Svg>
  );
}
