// Code oublié (C3) : la phrase de secours, puis un nouveau code. Rien n'est affiché de l'espace avant la fin.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { fill } from '../i18n/index.ts';
import { PIN_MIN_LENGTH, pinProblem } from '../security/pin.ts';
import { useSession } from '../state/session';
import { Button, Note, Screen, TopBar, Txt } from '../ui/components';
import { PhraseInput } from '../ui/PhraseInput';
import { PinPad } from '../ui/PinPad';

export default function Recuperation() {
  const s = useSession();
  const { t } = s;
  const c = t.secours;
  const [etape, setEtape] = useState<'phrase' | 'code' | 'confirmer' | 'fait'>('phrase');
  const [phrase, setPhrase] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const header = <TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} />;
  const aller = (e: typeof etape, message = '') => {
    setEtape(e);
    setPin('');
    setMsg(message);
  };

  const verifier = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await s.recuperer(phrase);
      if (r.status !== 'ok') return setMsg(c.refus[r.status]);
      setPhrase('');
      aller('code');
    } catch {
      setMsg(c.refus.base);
    } finally {
      setBusy(false);
    }
  };

  const choisir = async () => {
    if (etape === 'code') {
      const probleme = pinProblem(pin);
      if (probleme) return aller('code', t.code.refus[probleme]);
      setNouveau(pin);
      return aller('confirmer');
    }
    if (pin !== nouveau) return aller('code', t.code.differents);
    setBusy(true);
    setMsg(t.code.calcul);
    try {
      if (await s.terminerRecuperation(pin)) aller('fait');
      else aller('phrase', c.expiree);
    } catch {
      aller('phrase', c.refus.base);
    } finally {
      setNouveau('');
      setBusy(false);
    }
  };

  if (etape === 'fait')
    return (
      <Screen header={header}>
        <Txt variant="title">{c.reussi}</Txt>
        <Txt variant="muted">{c.reussiTexte}</Txt>
        <Button label={c.ouvrir} icon="unlock" onPress={() => router.replace('/accueil')} />
        <Button label={c.nouvelle} kind="secondary" icon="refresh-cw" onPress={() => router.replace('/phrase-secours')} />
      </Screen>
    );

  if (etape !== 'phrase')
    return (
      <Screen header={header} scroll={false}>
        <View style={{ flex: 1, justifyContent: 'flex-end', gap: 14, paddingBottom: 12 }}>
          <Txt variant="title" center>
            {etape === 'code' ? t.code.changerNouveau : t.code.confirmer}
          </Txt>
          <Txt variant="muted" center>
            {fill(t.code.texte, { min: PIN_MIN_LENGTH })}
          </Txt>
          {msg ? (
            <Txt center color={busy ? s.palette.muted : s.palette.danger}>
              {msg}
            </Txt>
          ) : null}
          <PinPad value={pin} onChange={setPin} onSubmit={choisir} busy={busy} label={t.code.changerNouveau} errorKey={msg || undefined} />
        </View>
      </Screen>
    );

  return (
    <Screen header={header}>
      <Txt variant="title">{t.code.oublie}</Txt>
      <Txt variant="muted">{t.code.oublieTexte}</Txt>
      {s.phraseActive ? (
        <>
          <Txt variant="h3">{c.saisir}</Txt>
          <PhraseInput value={phrase} onChangeText={setPhrase} multiline accessibilityLabel={c.saisir} placeholder={c.saisirAide} style={{ minHeight: 130, textAlignVertical: 'top' }} />
          {msg ? (
            <Note tone="warning" icon="alert-triangle">
              {msg}
            </Note>
          ) : null}
          <Button label={c.verifier} icon="key" onPress={verifier} busy={busy} disabled={!phrase.trim()} />
        </>
      ) : (
        <Note icon="info">{c.aucune}</Note>
      )}
      <Button label={c.effacer} kind="ghost" icon="trash-2" onPress={() => router.push('/profil')} />
    </Screen>
  );
}
