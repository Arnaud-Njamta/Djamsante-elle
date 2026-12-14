import { router } from 'expo-router';
import { View } from 'react-native';
import type { Signal } from '../domain/signals.ts';
import { fill } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { uniqueSignals } from '../state/useCycle';
import { Button, Card, Note, Txt } from './components';

/** Encadré « À signaler à un professionnel » (niveau 2) et alerte d'urgence (niveau 3). */
export function SignalCard({ signals }: { signals: Signal[] }) {
  const { t, palette: p } = useSession();
  const list = uniqueSignals(signals);
  const urgent = list.filter((s) => s.niveau === 3);
  const pro = list.filter((s) => s.niveau === 2);
  const info = list.filter((s) => s.niveau === 1);
  if (!list.length) return null;
  return (
    <View style={{ gap: 12 }}>
      {urgent.length ? (
        <Card style={{ borderColor: p.danger }}>
          <Txt variant="h2" color={p.danger}>
            {t.signaux.urgenceTitre}
          </Txt>
          {urgent.map((s) => (
            <Txt key={s.code}>{fill(t.signaux.codes[s.code] ?? s.code, { valeur: s.valeur ?? '' })}</Txt>
          ))}
          <Txt variant="muted">{t.signaux.urgenceTexte}</Txt>
          <Button label={t.signaux.voirAide} icon="phone-call" kind="danger" onPress={() => router.push('/aide')} />
        </Card>
      ) : null}
      {pro.length ? (
        <Card>
          <Txt variant="h2">{t.signaux.titre}</Txt>
          {pro.map((s) => (
            <Txt key={s.code} variant="muted">
              {fill(t.signaux.codes[s.code] ?? s.code, { valeur: s.valeur ?? '' })}
            </Txt>
          ))}
        </Card>
      ) : null}
      {info.map((s) => (
        <Note key={s.code} tone="warning" icon="alert-circle">
          {fill(t.signaux.codes[s.code] ?? s.code, { valeur: s.valeur ?? '' })}
        </Note>
      ))}
    </View>
  );
}
