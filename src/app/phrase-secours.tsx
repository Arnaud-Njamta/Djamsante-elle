// Créer, remplacer ou supprimer la phrase de secours (C3) : code, 12 mots, vérification de 3 mots, activation.
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { fill } from '../i18n/index.ts';
import { deviceRandom } from '../platform/random.ts';
import { normalizeMnemonic, type WrappedKey } from '../security/recovery.ts';
import { useSession } from '../state/session';
import { Button, Card, Note, Screen, TopBar, Txt } from '../ui/components';
import { PhraseInput } from '../ui/PhraseInput';
import { PinPad } from '../ui/PinPad';
import { formatWait, PrivateGate } from '../ui/PrivateGate';
import { font } from '../ui/theme';

type Etape = 'intro' | 'code' | 'mots' | 'verifie' | 'fait';

/** Trois positions différentes, au hasard, dans l'ordre. */
function troisPositions(): number[] {
  const restantes = Array.from({ length: 12 }, (_, i) => i);
  const r = deviceRandom(3);
  return [...r].map((x) => restantes.splice(x % restantes.length, 1)[0]).sort((a, b) => a - b);
}

function PhraseSecours() {
  const s = useSession();
  const { t, palette: p } = s;
  const c = t.secours;
  const [etape, setEtape] = useState<Etape>('intro');
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [phrase, setPhrase] = useState<{ mots: string[]; wrapped: WrappedKey } | null>(null);
  const [positions, setPositions] = useState<number[]>([]);
  const [saisies, setSaisies] = useState(['', '', '']);
  const [supprimee, setSupprimee] = useState(false);

  const verifierCode = async () => {
    setBusy(true);
    setMsg('');
    try {
      const { acces, phrase: ph } = await s.preparerPhrase(pin);
      if (ph) {
        setPhrase({ mots: ph.mnemonic.normalize('NFC').split(' '), wrapped: ph.wrapped });
        setEtape('mots');
      } else {
        const attente = acces.status === 'wrong' || acces.status === 'locked' ? acces.waitMs : 0;
        setMsg([acces.status === 'wrong' ? t.code.incorrect : '', attente ? fill(t.code.attente, { temps: formatWait(attente, s.lang) }) : ''].filter(Boolean).join(' '));
      }
    } catch {
      setMsg(c.echec);
    } finally {
      setPin('');
      setBusy(false);
    }
  };

  const activer = async () => {
    if (!phrase) return;
    if (positions.some((n, i) => normalizeMnemonic(saisies[i]) !== normalizeMnemonic(phrase.mots[n]))) return setMsg(c.motFaux);
    setBusy(true);
    setMsg('');
    try {
      await s.activerPhrase(phrase.wrapped);
      setPhrase(null);
      setEtape('fait');
    } catch {
      setMsg(c.echec);
    } finally {
      setBusy(false);
    }
  };

  const header = <TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />;
  const erreur = msg ? (
    <Note tone="warning" icon="alert-triangle">
      {msg}
    </Note>
  ) : null;

  if (etape === 'code')
    return (
      <Screen header={header} scroll={false}>
        <View style={{ flex: 1, justifyContent: 'flex-end', gap: 14, paddingBottom: 12 }}>
          <Txt variant="title" center>
            {c.code}
          </Txt>
          {msg ? (
            <Txt center color={p.danger}>
              {msg}
            </Txt>
          ) : null}
          <PinPad value={pin} onChange={setPin} onSubmit={verifierCode} busy={busy} label={c.code} errorKey={msg || undefined} />
        </View>
      </Screen>
    );

  if (etape === 'mots' && phrase)
    return (
      <Screen header={header}>
        <Txt variant="title">{c.recopie}</Txt>
        <Card>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {phrase.mots.map((m, i) => (
              <Text key={i} selectable={false} style={{ width: '50%', paddingVertical: 8, fontFamily: font.bold, fontSize: 18, color: p.ink }}>
                <Text style={{ color: p.muted }}>{i + 1}. </Text>
                {m}
              </Text>
            ))}
          </View>
        </Card>
        <Txt variant="muted">{c.recopieAide}</Txt>
        <Note icon="shield">{c.garde}</Note>
        <Button
          label={c.recopieFait}
          icon="arrow-right"
          onPress={() => {
            setPositions(troisPositions());
            setSaisies(['', '', '']);
            setMsg('');
            setEtape('verifie');
          }}
        />
      </Screen>
    );

  if (etape === 'verifie' && phrase)
    return (
      <Screen header={header}>
        <Txt variant="title">{c.verifie}</Txt>
        <Txt variant="muted">{c.verifieAide}</Txt>
        <Card>
          {positions.map((n, i) => {
            const label = fill(c.mot, { n: n + 1 });
            return (
              <View key={n} style={{ gap: 6 }}>
                <Txt variant="h3">{label}</Txt>
                <PhraseInput value={saisies[i]} onChangeText={(v) => setSaisies(saisies.map((x, k) => (k === i ? v : x)))} accessibilityLabel={label} />
              </View>
            );
          })}
        </Card>
        {erreur}
        <Button label={c.activer} icon="check" onPress={activer} busy={busy} disabled={saisies.some((x) => !x.trim())} />
        <Button label={c.revoir} kind="ghost" onPress={() => setEtape('mots')} />
      </Screen>
    );

  if (etape === 'fait')
    return (
      <Screen header={header}>
        <Txt variant="title">{c.activee}</Txt>
        <Note icon="info">{c.limites}</Note>
        <Note icon="shield">{c.garde}</Note>
        <Button label={t.common.fermer} icon="check" onPress={() => router.back()} />
      </Screen>
    );

  return (
    <Screen header={header}>
      <Txt variant="title">{s.phraseActive ? c.titreActive : c.titre}</Txt>
      <Txt variant="muted">{c.intro}</Txt>
      <Note icon="info">{c.limites}</Note>
      <Note icon="shield">{c.garde}</Note>
      {supprimee ? <Note icon="check-circle">{c.supprimee}</Note> : null}
      {erreur}
      {s.phraseActive ? (
        <Card>
          <Txt variant="h3">{c.existe}</Txt>
          <Button label={c.nouvelle} icon="refresh-cw" onPress={() => setEtape('code')} />
          <Txt variant="small">{c.nouvelleAide}</Txt>
          <Button
            label={c.supprimer}
            kind="danger"
            icon="trash-2"
            onPress={() =>
              s
                .supprimerPhrase()
                .then(() => setSupprimee(true))
                .catch(() => setMsg(t.profil.effaceIncomplet))
            }
          />
        </Card>
      ) : (
        <Button
          label={c.papier}
          icon="arrow-right"
          onPress={() => {
            setSupprimee(false);
            setEtape('code');
          }}
        />
      )}
    </Screen>
  );
}

export default function PhraseSecoursScreen() {
  return (
    <PrivateGate>
      <PhraseSecours />
    </PrivateGate>
  );
}
