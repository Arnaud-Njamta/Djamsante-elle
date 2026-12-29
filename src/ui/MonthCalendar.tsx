// Vue mois, semaine commençant le lundi. Règles : bande de couleur pleine ET point blanc (lisible sans couleurs) ;
// fourchette : contour pointillé ; aujourd'hui : anneau turquoise. On change de mois avec les flèches ou en glissant le doigt.
import { Feather } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { addDays, monthGrid, type CivilDate } from '../domain/dates.ts';
import { useSession } from '../state/session';
import { useLayout } from './layout';
import { EASE, isReducedMotion, NATIVE, PressableScale } from './motion';
import { font } from './theme';

export type DayMark = { period?: boolean; forecast?: boolean; feeling?: boolean; fertile?: boolean };

export function MonthCalendar({
  year,
  month,
  marks,
  today,
  selected,
  onSelect,
  onPrev,
  onNext,
  onToday,
  disableFuture,
}: {
  year: number;
  month: number;
  marks: Record<CivilDate, DayMark>;
  today: CivilDate;
  selected?: CivilDate | null;
  onSelect: (d: CivilDate) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday?: () => void;
  disableFuture?: boolean;
}) {
  const { palette: p, t } = useSession();
  const L = useLayout();
  const weeks = monthGrid(year, month);
  const ym = year * 12 + month;

  // Glissement du mois : le nouveau mois arrive du côté où l'on va.
  const slide = useState(() => new Animated.Value(0))[0];
  const fade = useState(() => new Animated.Value(1))[0];
  const lastYm = useRef(ym);
  useEffect(() => {
    const dir = Math.sign(ym - lastYm.current);
    lastYm.current = ym;
    if (!dir || isReducedMotion()) return;
    slide.setValue(dir * 48);
    fade.setValue(0);
    Animated.parallel([
      Animated.timing(slide, { toValue: 0, duration: 260, easing: EASE, useNativeDriver: NATIVE }),
      Animated.timing(fade, { toValue: 1, duration: 220, easing: EASE, useNativeDriver: NATIVE }),
    ]).start();
  }, [ym, slide, fade]);

  const nav = useRef({ onPrev, onNext });
  useEffect(() => {
    nav.current = { onPrev, onNext };
  }, [onPrev, onNext]);
  const pan = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs -- refs lues seulement dans les callbacks (gestes/événements), jamais au rendu
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (g.dx > 50) nav.current.onPrev();
          else if (g.dx < -50) nav.current.onNext();
        },
      }),
    [],
  );

  const isCurrentMonth = today.slice(0, 7) === `${year}-${String(month).padStart(2, '0')}`;
  const daySize = L.tablet ? 22 : 16;

  return (
    <View>
      <View style={styles.head}>
        <PressableScale onPress={onPrev} style={[styles.nav, { backgroundColor: p.lavender }]} accessibilityRole="button" accessibilityLabel={t.cycle.precedent} pressedScale={0.88}>
          <Feather name="chevron-left" size={22} color={p.primary} />
        </PressableScale>
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Text style={{ fontFamily: font.extrabold, fontSize: L.tablet ? 24 : 19, letterSpacing: -0.5, color: p.ink, textTransform: 'capitalize' }} accessibilityRole="header">
            {t.cycle.mois[month - 1]} {year}
          </Text>
          {onToday && !isCurrentMonth ? (
            <Pressable onPress={onToday} accessibilityRole="button" hitSlop={10}>
              <Text style={{ fontFamily: font.bold, fontSize: 13, color: p.teal }}>{t.common.aujourdhui}</Text>
            </Pressable>
          ) : null}
        </View>
        <PressableScale onPress={onNext} style={[styles.nav, { backgroundColor: p.lavender }]} accessibilityRole="button" accessibilityLabel={t.cycle.suivant} pressedScale={0.88}>
          <Feather name="chevron-right" size={22} color={p.primary} />
        </PressableScale>
      </View>
      <View style={styles.row}>
        {t.cycle.jours.map((j, i) => (
          <Text key={i} style={[styles.weekday, { color: i >= 5 ? p.primary2 : p.muted, fontSize: L.tablet ? 14 : 12 }]} importantForAccessibility="no">
            {j}
          </Text>
        ))}
      </View>
      <Animated.View {...pan.panHandlers} style={{ opacity: fade, transform: [{ translateX: slide }] }}>
        {weeks.map((w, wi) => (
          <View key={`${ym}-${wi}`} style={styles.row}>
            {w.map((d, di) => {
              if (!d) return <View key={di} style={[styles.cell, { minHeight: L.tablet ? 64 : 44 }]} />;
              const m = marks[d] ?? {};
              const inRow = (x: CivilDate, delta: number) => {
                const col = di + delta;
                return col >= 0 && col < 7 && w[col] === x;
              };
              const prevP = m.period && inRow(addDays(d, -1), -1) && marks[addDays(d, -1)]?.period;
              const nextP = m.period && inRow(addDays(d, 1), 1) && marks[addDays(d, 1)]?.period;
              const future = d > today;
              const off = !!(disableFuture && future);
              const isSel = selected === d;
              const isToday = d === today;
              const label = [
                `${Number(d.slice(8))} ${t.cycle.mois[month - 1]}`,
                isToday ? t.cycle.legendeAujourdhui : '',
                m.period ? t.cycle.legendeRegles : '',
                m.forecast ? t.cycle.legendeFourchette : '',
                m.fertile && !m.period ? t.suivi.legendeFertile : '',
              ]
                .filter(Boolean)
                .join(', ');
              return (
                <View key={di} style={[styles.cell, { minHeight: L.tablet ? 64 : 44 }]}>
                  {m.period ? (
                    <View
                      style={[
                        styles.band,
                        { backgroundColor: p.period },
                        prevP ? { left: 0, borderTopLeftRadius: 0, borderBottomLeftRadius: 0 } : null,
                        nextP ? { right: 0, borderTopRightRadius: 0, borderBottomRightRadius: 0 } : null,
                      ]}
                    />
                  ) : null}
                  {m.forecast && !m.period ? <View style={[styles.band, styles.forecast, { borderColor: p.primary, backgroundColor: p.lavender }]} /> : null}
                  {m.fertile && !m.period && !m.forecast ? <View style={[styles.fertile, { backgroundColor: p.teal }]} /> : null}
                  <PressableScale
                    onPress={() => onSelect(d)}
                    disabled={off}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityState={{ selected: isSel, disabled: off }}
                    pressedScale={0.85}
                    containerStyle={StyleSheet.absoluteFill}
                    style={[
                      styles.day,
                      isToday && !m.period ? { borderWidth: 2, borderColor: p.teal } : null,
                      isSel ? { borderWidth: 2.5, borderColor: m.period ? '#FFFFFF' : p.ink, transform: [{ scale: 1.04 }] } : null,
                    ]}
                  >
                    <Text style={{ fontFamily: isToday ? font.extrabold : font.bold, fontSize: daySize * (L.tablet ? 0.86 : 0.94), color: m.period ? '#FFFFFF' : off ? p.line : isToday ? p.teal : p.ink }}>
                      {Number(d.slice(8))}
                    </Text>
                    <View style={styles.marks}>
                      {m.period ? <View style={[styles.mini, { backgroundColor: '#FFFFFF' }]} /> : null}
                      {m.feeling ? <View style={[styles.mini, { backgroundColor: m.period ? '#FFFFFF' : p.primary2, opacity: 0.85 }]} /> : null}
                    </View>
                  </PressableScale>
                </View>
              );
            })}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

export function Legend({ sansEstimation, fertile }: { sansEstimation?: boolean; fertile?: boolean }) {
  const { palette: p, t } = useSession();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 14 }}>
      <View style={styles.legendItem}>
        <View style={[styles.swatch, { backgroundColor: p.period, alignItems: 'center', justifyContent: 'center' }]}>
          <View style={[styles.mini, { backgroundColor: '#FFF' }]} />
        </View>
        <Text style={[styles.legendText, { color: p.muted }]}>{t.cycle.legendeRegles}</Text>
      </View>
      {sansEstimation ? null : (
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { borderWidth: 1.5, borderStyle: 'dashed', borderColor: p.primary, backgroundColor: p.lavender }]} />
          <Text style={[styles.legendText, { color: p.muted }]}>{t.cycle.legendeFourchette}</Text>
        </View>
      )}
      {fertile ? (
        <View style={styles.legendItem}>
          <View style={{ width: 18, height: 4, borderRadius: 2, backgroundColor: p.teal }} />
          <Text style={[styles.legendText, { color: p.muted }]}>{t.suivi.legendeFertile}</Text>
        </View>
      ) : null}
      <View style={styles.legendItem}>
        <View style={[styles.swatch, { borderWidth: 2, borderColor: p.teal }]} />
        <Text style={[styles.legendText, { color: p.muted }]}>{t.cycle.legendeAujourdhui}</Text>
      </View>
      <View style={styles.legendItem}>
        <View style={[styles.mini, { backgroundColor: p.primary2, width: 8, height: 8, borderRadius: 4 }]} />
        <Text style={[styles.legendText, { color: p.muted }]}>{t.ressenti.eyebrow}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  nav: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', marginBottom: 2 },
  weekday: { flex: 1, textAlign: 'center', fontFamily: font.extrabold, paddingVertical: 6 },
  cell: { flex: 1, aspectRatio: 1 },
  band: { position: 'absolute', top: 4, bottom: 4, left: 3, right: 3, borderRadius: 999 },
  forecast: { borderWidth: 1.5, borderStyle: 'dashed' },
  fertile: { position: 'absolute', bottom: 1, left: '22%', right: '22%', height: 4, borderRadius: 2 },
  day: { flex: 1, margin: 4, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  marks: { flexDirection: 'row', gap: 3, position: 'absolute', bottom: '14%' },
  mini: { width: 5, height: 5, borderRadius: 3 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 18, height: 18, borderRadius: 9 },
  legendText: { fontFamily: font.semibold, fontSize: 13 },
});
