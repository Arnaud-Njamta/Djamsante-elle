// Statistiques personnelles (M14, F14.1) : tout est calculé ici, à partir des données chiffrées du téléphone.
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { computeStats } from '../domain/stats.ts';
import { fill } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { useCycle } from '../state/useCycle';
import { Motifs } from '../ui/SuiviNotes';
import { Button, Card, Grid, Note, Screen, TopBar, Txt } from '../ui/components';
import { useLayout } from '../ui/layout';
import { useAnimatedValue } from '../ui/motion';
import { PrivateGate } from '../ui/PrivateGate';
import { font } from '../ui/theme';

/** Une valeur animée de 0 à 1 pour faire pousser les barres à l'ouverture. */
function useGrow() {
  const v = useAnimatedValue(1, 650);
  const [k, setK] = useState(0);
  useEffect(() => {
    const id = v.addListener(({ value }) => setK(value));
    return () => v.removeListener(id);
  }, [v]);
  return k;
}

function Kpi({ label, value, sub, color }: { label: string; value: string; sub?: string; color: string }) {
  const { palette: p } = useSession();
  const L = useLayout();
  return (
    <Card fill>
      <Text style={{ fontFamily: font.bold, fontSize: 13, color: p.muted }}>{label}</Text>
      <Text style={{ fontFamily: font.extrabold, fontSize: value.length > 7 ? (L.tablet ? 22 : 18) : L.tablet ? 36 : 28, letterSpacing: value.length > 7 ? -0.3 : -1, color }}>{value}</Text>
      {sub ? <Text style={{ fontFamily: font.medium, fontSize: 12, color: p.muted }}>{sub}</Text> : null}
    </Card>
  );
}

/** Barres verticales avec bande de repère et valeur au-dessus de chaque barre. */
function Bars({ data, band, max, color, width, labels }: { data: { v: number; dim?: boolean; label: string }[]; band?: [number, number]; max: number; color: string; width: number; labels: (i: number) => string }) {
  const { palette: p } = useSession();
  const k = useGrow();
  const H = 180;
  const top = 22;
  const bottom = 26;
  const h = H - top - bottom;
  const y = (v: number) => top + h - (Math.min(v, max) / max) * h;
  const slot = width / Math.max(1, data.length);
  const bw = Math.min(36, slot * 0.6);
  return (
    <Svg width={width} height={H}>
      {band ? <Rect x={0} y={y(band[1])} width={width} height={y(band[0]) - y(band[1])} fill={p.mint} opacity={0.7} rx={6} /> : null}
      <Line x1={0} x2={width} y1={top + h} y2={top + h} stroke={p.line} strokeWidth={1} />
      {data.map((d, i) => {
        const x = i * slot + (slot - bw) / 2;
        const v = d.v * k;
        return (
          <G key={i}>
            <Rect x={x} y={y(v)} width={bw} height={top + h - y(v)} rx={Math.min(8, bw / 2)} fill={d.dim ? p.line : color} />
            <SvgText x={x + bw / 2} y={y(v) - 6} fontSize={12} fontWeight="700" fill={d.dim ? p.muted : p.ink} textAnchor="middle">
              {d.label}
            </SvgText>
            <SvgText x={x + bw / 2} y={H - 8} fontSize={11} fill={p.muted} textAnchor="middle">
              {labels(i)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** Courbe de douleur moyenne par jour du cycle ; les jours sans donnée coupent la ligne. */
function PainCurve({ values, width, dayLabel }: { values: (number | null)[]; width: number; dayLabel: (n: number) => string }) {
  const { palette: p } = useSession();
  const k = useGrow();
  const H = 170;
  const top = 12;
  const bottom = 24;
  const left = 22;
  const h = H - top - bottom;
  const w = width - left - 6;
  const x = (i: number) => left + (i / Math.max(1, values.length - 1)) * w;
  const y = (v: number) => top + h - (v / 10) * h * k;
  let d = '';
  values.forEach((v, i) => {
    if (v == null) return;
    d += `${d && values[i - 1] != null ? 'L' : 'M'} ${x(i)} ${y(v)} `;
  });
  return (
    <Svg width={width} height={H}>
      {[0, 5, 10].map((g) => (
        <G key={g}>
          <Line x1={left} x2={width} y1={top + h - (g / 10) * h} y2={top + h - (g / 10) * h} stroke={p.line} strokeDasharray={g ? '3 5' : undefined} />
          <SvgText x={left - 6} y={top + h - (g / 10) * h + 4} fontSize={11} fill={p.muted} textAnchor="end">
            {g}
          </SvgText>
        </G>
      ))}
      <Path d={d} stroke={p.period} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {values.map((v, i) => (v == null ? null : <Circle key={i} cx={x(i)} cy={y(v)} r={3.5} fill={p.surface} stroke={p.period} strokeWidth={2} />))}
      {[0, 6, 13, 20, 27].filter((i) => i < values.length).map((i) => (
        <SvgText key={i} x={x(i)} y={H - 6} fontSize={11} fill={p.muted} textAnchor="middle">
          {dayLabel(i + 1)}
        </SvgText>
      ))}
    </Svg>
  );
}

function Statistiques() {
  const s = useSession();
  const { t, profil, palette: p } = s;
  const st = t.stats;
  const L = useLayout();
  const c = useCycle();
  const [w, setW] = useState(0);
  const stats = useMemo(() => (profil ? computeStats({ periodes: c.periodes, ressentis: c.ressentis, today: c.today, profil: profil.type_profil }) : null), [c, profil]);
  if (!profil || !stats) return null;
  const adulte = profil.type_profil === 'adulte';
  const nothing = !stats.cycles.length && !stats.regles.length && !stats.douleurParJour.some((v) => v != null);
  const cardInner = (e: { nativeEvent: { layout: { width: number } } }) => setW(e.nativeEvent.layout.width);
  const chartW = Math.max(200, w);
  const short = (d: string) => `${Number(d.slice(8))}/${d.slice(5, 7)}`;
  const symMax = Math.max(1, ...stats.symptomes.map((x) => x.n));

  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <Txt variant="eyebrow">{st.eyebrow}</Txt>
      <Txt variant={L.tablet ? 'big' : 'title'}>{st.titre}</Txt>
      <Txt variant="muted">{st.sousTitre}</Txt>

      <Grid cols={L.wide ? 4 : 2}>
        <Kpi label={st.cycleMoyen} value={stats.cycleMoyen ? fill(st.jours, { n: Math.round(stats.cycleMoyen) }) : '—'} sub={stats.cycleMin ? `${stats.cycleMin}–${stats.cycleMax}` : undefined} color={p.primary} />
        <Kpi label={st.reglesMoyennes} value={stats.reglesMoyennes ? fill(st.jours, { n: Math.round(stats.reglesMoyennes * 10) / 10 }) : '—'} color={p.period} />
        <Kpi label={st.regularite} value={st.regularites[stats.regularite]} sub={stats.cycleMin != null && stats.regularite !== 'inconnue' ? fill(st.regulariteAide, { n: stats.cycleMax! - stats.cycleMin }) : undefined} color={p.teal} />
        <Kpi label={st.douleursFortes} value={String(stats.joursDouleurForte90)} sub={st.sur90} color={stats.joursDouleurForte90 >= 5 ? p.danger : p.ink} />
      </Grid>

      {nothing ? (
        <Card style={{ alignItems: 'center' }}>
          <Text style={{ fontSize: 44 }}>📊</Text>
          <Txt variant="muted" center>
            {st.pasAssez}
          </Txt>
        </Card>
      ) : null}

      <Grid>
        {stats.cycles.length ? (
          <Card fill>
            <Txt variant="h2">{st.dureeCycles}</Txt>
            <View onLayout={cardInner}>
              <Bars
                width={chartW}
                max={Math.max(50, ...stats.cycles.map((x) => x.duree))}
                band={[stats.repere.cycleMin, stats.repere.cycleMax]}
                color={p.primary}
                data={stats.cycles.map((x) => ({ v: x.duree, dim: !x.valide, label: String(x.duree) }))}
                labels={(i) => short(stats.cycles[i].debut)}
              />
            </View>
            <Txt variant="small">{fill(st.dureeCyclesAide, { min: stats.repere.cycleMin, max: stats.repere.cycleMax })}</Txt>
          </Card>
        ) : null}
        {stats.regles.length ? (
          <Card fill>
            <Txt variant="h2">{st.dureeRegles}</Txt>
            <View onLayout={cardInner}>
              <Bars
                width={chartW}
                max={Math.max(10, ...stats.regles.map((x) => x.duree))}
                color={p.period}
                data={stats.regles.map((x) => ({ v: x.duree, label: String(x.duree) }))}
                labels={(i) => short(stats.regles[i].debut)}
              />
            </View>
            <Txt variant="small">{fill(st.dureeReglesAide, { max: stats.repere.reglesMax })}</Txt>
          </Card>
        ) : null}
      </Grid>

      <Grid>
        {stats.douleurParJour.some((v) => v != null) ? (
          <Card fill>
            <Txt variant="h2">{st.douleurCycle}</Txt>
            <View onLayout={cardInner}>
              <PainCurve width={chartW} values={stats.douleurParJour} dayLabel={(n) => fill(st.jourN, { n })} />
            </View>
            <Txt variant="small">{st.douleurCycleAide}</Txt>
          </Card>
        ) : null}
        {stats.symptomes.length ? (
          <Card fill>
            <Txt variant="h2">{st.symptomes}</Txt>
            {stats.symptomes.map((x) => (
              <View key={x.code} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Txt variant="h3">{t.ressenti.symptomesList[x.code]}</Txt>
                  <Txt variant="small">{x.n}</Txt>
                </View>
                <View style={{ height: 10, borderRadius: 5, backgroundColor: p.lavender, overflow: 'hidden' }}>
                  <View style={{ width: `${(x.n / symMax) * 100}%`, height: '100%', borderRadius: 5, backgroundColor: p.primary2 }} />
                </View>
              </View>
            ))}
            <Txt variant="small">{st.symptomesAide}</Txt>
          </Card>
        ) : null}
      </Grid>

      <Motifs motifs={c.motifs} />
      <Button label={t.moment.recit.carteTitre} kind="secondary" icon="film" onPress={() => router.push('/recit')} />
      <Button label={t.suivi.bilan.bouton} kind="secondary" icon="file-text" onPress={() => router.push('/bilan')} />
      <Note icon="info">{st.reperesNote}</Note>
      {adulte ? (
        <Card style={{ backgroundColor: p.lavender, borderColor: p.lavender }}>
          <Txt variant="h3">{st.etude}</Txt>
          <Txt variant="muted">{st.etudeTexte}</Txt>
        </Card>
      ) : null}
      <Note icon="info">{t.common.remplacePas}</Note>
    </Screen>
  );
}

export default function StatistiquesScreen() {
  return (
    <PrivateGate>
      <Statistiques />
    </PrivateGate>
  );
}
