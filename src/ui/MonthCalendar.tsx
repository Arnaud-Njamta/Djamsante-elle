// Vue mois, semaine commençant le lundi. Règles : couleur pleine ET point blanc (lisible sans couleurs) ;
// fourchette : contour pointillé ; aujourd'hui : point turquoise.
import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { monthGrid, type CivilDate } from '../domain/dates.ts';
import { useSession } from '../state/session';
import { font } from './theme';

export type DayMark = { period?: boolean; forecast?: boolean; feeling?: boolean };

export function MonthCalendar({
  year,
  month,
  marks,
  today,
  selected,
  onSelect,
  onPrev,
  onNext,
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
  disableFuture?: boolean;
}) {
  const { palette: p, t } = useSession();
  const weeks = monthGrid(year, month);
  return (
    <View>
      <View style={styles.head}>
        <Pressable onPress={onPrev} style={styles.nav} accessibilityRole="button" accessibilityLabel={t.cycle.precedent}>
          <Feather name="chevron-left" size={24} color={p.ink} />
        </Pressable>
        <Text style={{ fontFamily: font.extrabold, fontSize: 18, color: p.ink, textTransform: 'capitalize' }} accessibilityRole="header">
          {t.cycle.mois[month - 1]} {year}
        </Text>
        <Pressable onPress={onNext} style={styles.nav} accessibilityRole="button" accessibilityLabel={t.cycle.suivant}>
          <Feather name="chevron-right" size={24} color={p.ink} />
        </Pressable>
      </View>
      <View style={styles.row}>
        {t.cycle.jours.map((j, i) => (
          <Text key={i} style={[styles.weekday, { color: p.muted }]} importantForAccessibility="no">
            {j}
          </Text>
        ))}
      </View>
      {weeks.map((w, wi) => (
        <View key={wi} style={styles.row}>
          {w.map((d, di) => {
            if (!d) return <View key={di} style={styles.cell} />;
            const m = marks[d] ?? {};
            const future = d > today;
            const isSel = selected === d;
            const label = [
              `${Number(d.slice(8))} ${t.cycle.mois[month - 1]}`,
              d === today ? t.cycle.legendeAujourdhui : '',
              m.period ? t.cycle.legendeRegles : '',
              m.forecast ? t.cycle.legendeFourchette : '',
            ]
              .filter(Boolean)
              .join(', ');
            return (
              <Pressable
                key={di}
                onPress={() => onSelect(d)}
                disabled={disableFuture && future}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: isSel, disabled: !!(disableFuture && future) }}
                style={[
                  styles.cell,
                  styles.day,
                  m.period ? { backgroundColor: p.period } : null,
                  m.forecast && !m.period ? { borderWidth: 1.5, borderStyle: 'dashed', borderColor: p.primary } : null,
                  isSel ? { borderWidth: 2.5, borderStyle: 'solid', borderColor: p.ink } : null,
                ]}
              >
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: m.period ? '#FFFFFF' : future && disableFuture ? p.line : p.ink }}>{Number(d.slice(8))}</Text>
                <View style={styles.marks}>
                  {m.period ? <View style={[styles.mini, { backgroundColor: '#FFFFFF' }]} /> : null}
                  {d === today ? <View style={[styles.mini, { backgroundColor: p.teal }]} /> : null}
                  {m.feeling ? <View style={[styles.mini, { backgroundColor: m.period ? '#FFFFFF' : p.primary2, opacity: 0.8 }]} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function Legend() {
  const { palette: p, t } = useSession();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 12 }}>
      <View style={styles.legendItem}>
        <View style={[styles.swatch, { backgroundColor: p.period, alignItems: 'center', justifyContent: 'center' }]}>
          <View style={[styles.mini, { backgroundColor: '#FFF' }]} />
        </View>
        <Text style={[styles.legendText, { color: p.muted }]}>{t.cycle.legendeRegles}</Text>
      </View>
      <View style={styles.legendItem}>
        <View style={[styles.swatch, { borderWidth: 1.5, borderStyle: 'dashed', borderColor: p.primary }]} />
        <Text style={[styles.legendText, { color: p.muted }]}>{t.cycle.legendeFourchette}</Text>
      </View>
      <View style={styles.legendItem}>
        <View style={[styles.mini, { backgroundColor: p.teal, width: 8, height: 8 }]} />
        <Text style={[styles.legendText, { color: p.muted }]}>{t.cycle.legendeAujourdhui}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  nav: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 4, marginBottom: 4 },
  weekday: { flex: 1, textAlign: 'center', fontFamily: font.extrabold, fontSize: 12, paddingVertical: 6 },
  cell: { flex: 1, aspectRatio: 1, minHeight: 40 },
  day: { borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  marks: { flexDirection: 'row', gap: 3, position: 'absolute', bottom: 5 },
  mini: { width: 5, height: 5, borderRadius: 3 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 16, height: 16, borderRadius: 5 },
  legendText: { fontFamily: font.semibold, fontSize: 13 },
});
