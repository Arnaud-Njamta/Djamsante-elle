// Porte de l'espace personnel : rien n'est lu ni affiché avant le code.
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, View } from 'react-native';
import { fill } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { Button, Screen, TopBar, Txt } from './components';
import { PinPad } from './PinPad';

export function formatWait(ms: number, lang: 'fr' | 'en') {
  const s = Math.ceil(ms / 1000);
  if (s >= 60) return `${Math.ceil(s / 60)} min`;
  return lang === 'fr' ? `${s} s` : `${s} s`;
}

export function PrivateGate({ children }: { children: ReactNode }) {
  const s = useSession();
  const { t } = s;
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  if (s.unlocked) return <>{children}</>;

  if (!s.hasPin)
    return (
      <Screen header={<TopBar onHelp={() => router.push('/aide')} />}>
        <Txt variant="title">{t.code.titre}</Txt>
        <Txt variant="muted">{t.code.pasDeCode}</Txt>
        <Button label={t.code.creer} icon="lock" onPress={() => router.push('/code')} />
      </Screen>
    );

  const submit = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await s.unlock(pin);
      if (r.status === 'wrong') setMsg(r.waitMs > 0 ? `${t.code.incorrect} ${fill(t.code.attente, { temps: formatWait(r.waitMs, s.lang) })}` : t.code.incorrect);
      if (r.status === 'locked') setMsg(fill(t.code.attente, { temps: formatWait(r.waitMs, s.lang) }));
    } finally {
      setBusy(false);
      setPin('');
    }
  };

  const forgot = () =>
    Alert.alert(t.code.oublie, t.code.oublieTexte, [
      { text: t.common.annuler, style: 'cancel' },
      { text: t.profil.effacer, style: 'destructive', onPress: () => router.push('/profil') },
    ]);

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} />} scroll={false}>
      <View style={{ flex: 1, justifyContent: 'flex-end', gap: 16, paddingBottom: 12 }}>
        <Txt variant="title" center>
          {t.code.deverrouiller}
        </Txt>
        <Txt variant="muted" center>
          {t.code.verrouille}
        </Txt>
        {msg ? (
          <Txt center color={s.palette.danger} accessibilityRole="text">
            {msg}
          </Txt>
        ) : null}
        <PinPad value={pin} onChange={setPin} onSubmit={submit} busy={busy} label={t.code.deverrouiller} errorKey={msg ?? undefined} />
        <Button label={t.code.oublie} kind="ghost" onPress={forgot} />
      </View>
    </Screen>
  );
}
