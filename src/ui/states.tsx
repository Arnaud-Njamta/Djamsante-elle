// États communs : chargement (squelettes), vide, erreur, hors ligne. Mêmes formes partout dans l'application.
import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState, type DependencyList, type ReactNode } from 'react';
import { Animated, Text, View } from 'react-native';
import { CommunityError } from '../community/api.ts';
import { useSession } from '../state/session';
import { Button, Card, Txt, type IconName } from './components';
import { isReducedMotion, NATIVE } from './motion';
import { font } from './theme';

export type RemoteError = 'hors_ligne' | 'serveur';
export type Remote<T> = { data: T | null; loading: boolean; error: RemoteError | null; reload: () => void };

/** Charge une donnée distante ; garde la dernière version connue si le réseau tombe (état hors ligne). */
export function useRemote<T>(load: () => Promise<T>, deps: DependencyList): Remote<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<RemoteError | null>(null);
  const [tick, setTick] = useState(0);
  const seq = useRef(0);
  useEffect(() => {
    const n = ++seq.current;
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- début de chargement, voulu
    setLoading(true);
    load()
      .then((d) => {
        if (!alive || n !== seq.current) return;
        setData(d);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!alive || n !== seq.current) return;
        setError(e instanceof CommunityError ? e.kind : 'serveur');
      })
      .finally(() => {
        if (alive && n === seq.current) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((x) => x + 1), []);
  return { data, loading, error, reload };
}

/** Bloc gris qui pulse doucement pendant le chargement. */
export function Skeleton({ h = 16, w = '100%', r = 10 }: { h?: number; w?: number | `${number}%`; r?: number }) {
  const p = useSession().palette;
  const v = useState(() => new Animated.Value(0.55))[0];
  useEffect(() => {
    if (isReducedMotion()) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: NATIVE }),
        Animated.timing(v, { toValue: 0.55, duration: 700, useNativeDriver: NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View style={{ height: h, width: w, borderRadius: r, backgroundColor: p.line, opacity: v }} />;
}

/** Squelette d'une carte de publication. */
export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  const { t } = useSession();
  return (
    <Card>
      <View accessibilityLabel={t.social.etats.chargement} accessibilityRole="progressbar" style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Skeleton h={42} w={42} r={21} />
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton h={14} w="40%" />
            <Skeleton h={11} w="25%" />
          </View>
        </View>
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} h={13} w={i === lines - 1 ? '60%' : '100%'} />
        ))}
      </View>
    </Card>
  );
}

export function EmptyState({ emoji = '🌱', title, text, action, onAction, icon }: { emoji?: string; title: string; text?: string; action?: string; onAction?: () => void; icon?: IconName }) {
  const p = useSession().palette;
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 32 }}>
      <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: p.lavender, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
        <Text style={{ fontSize: 38 }}>{emoji}</Text>
      </View>
      <Txt variant="h2" center>
        {title}
      </Txt>
      {text ? (
        <Txt variant="muted" center>
          {text}
        </Txt>
      ) : null}
      {action && onAction ? (
        <View style={{ marginTop: 8, alignSelf: 'stretch' }}>
          <Button label={action} kind="secondary" icon={icon} onPress={onAction} />
        </View>
      ) : null}
    </Card>
  );
}

export function ErrorState({ kind, onRetry }: { kind: RemoteError; onRetry: () => void }) {
  const { t, palette: p } = useSession();
  const e = t.social.etats;
  const off = kind === 'hors_ligne';
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: off ? p.caution : p.dangerSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={off ? 'wifi-off' : 'cloud-off'} size={30} color={off ? p.onCaution : p.danger} />
      </View>
      <Txt variant="h2" center>
        {off ? e.horsLigneTitre : e.erreurTitre}
      </Txt>
      <Txt variant="muted" center>
        {off ? e.horsLigneTexte : e.erreurTexte}
      </Txt>
      <View style={{ alignSelf: 'stretch', marginTop: 6 }}>
        <Button label={e.reessayer} kind="secondary" icon="refresh-cw" onPress={onRetry} />
      </View>
    </Card>
  );
}

/** Bandeau discret quand on affiche une version déjà chargée sans réseau. */
export function OfflineBanner({ onRetry }: { onRetry: () => void }) {
  const { t, palette: p } = useSession();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: p.caution, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 }} accessibilityRole="alert">
      <Feather name="wifi-off" size={16} color={p.onCaution} />
      <Text style={{ flex: 1, fontFamily: font.semibold, fontSize: 13, color: p.onCaution }}>{t.social.etats.horsLigneBandeau}</Text>
      <Text onPress={onRetry} accessibilityRole="button" style={{ fontFamily: font.extrabold, fontSize: 13, color: p.onCaution, textDecorationLine: 'underline' }}>
        {t.social.etats.reessayer}
      </Text>
    </View>
  );
}

/** Affiche le bon état d'un chargement distant ; `children` reçoit la donnée prête. */
export function RemoteView<T>({ r, skeleton = 2, children }: { r: Remote<T>; skeleton?: number; children: (data: T) => ReactNode }) {
  if (r.data === null && r.loading)
    return (
      <View style={{ gap: 12 }}>
        {Array.from({ length: skeleton }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </View>
    );
  if (r.data === null && r.error) return <ErrorState kind={r.error} onRetry={r.reload} />;
  if (r.data === null) return null;
  return (
    <View style={{ gap: 12 }}>
      {r.error ? <OfflineBanner onRetry={r.reload} /> : null}
      {children(r.data)}
    </View>
  );
}
