// Changer de code (I6) : code actuel, nouveau code, confirmation. Les données et leur clé ne bougent pas.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { fill } from '../i18n/index.ts';
import { PIN_MIN_LENGTH, pinProblem } from '../security/pin.ts';
import { useSession } from '../state/session';
import { Button, Screen, TopBar, Txt } from '../ui/components';
import { PinPad } from '../ui/PinPad';
import { formatWait, PrivateGate } from '../ui/PrivateGate';

type Etape = 'actuel' | 'nouveau' | 'confirmer' | 'fait';

function ChangerCode() {
  const s = useSession();
  const { t } = s;
  const c = t.code;
  const [etape, setEtape] = useState<Etape>('actuel');
  const [actuel, setActuel] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const aller = (e: Etape, message = '') => {
    setEtape(e);
    setPin('');
    setMsg(message);
  };

  const submit = async () => {
    if (etape === 'actuel') {
      setActuel(pin);
      return aller('nouveau');
    }
    if (etape === 'nouveau') {
      const probleme = pinProblem(pin, s.profil?.annee_naissance ?? null);
      if (probleme) return aller('nouveau', c.refus[probleme]);
      setNouveau(pin);
      return aller('confirmer');
    }
    if (pin !== nouveau) return aller('nouveau', c.differents);
    setBusy(true);
    setMsg(c.calcul);
    try {
      const r = await s.changePin(actuel, nouveau);
      if (r.status === 'ok') return aller('fait');
      const attente = r.status === 'wrong' || r.status === 'locked' ? r.waitMs : 0;
      aller('actuel', [r.status === 'wrong' ? c.incorrect : '', attente ? fill(c.attente, { temps: formatWait(attente, s.lang) }) : ''].filter(Boolean).join(' '));
    } finally {
      setBusy(false);
      setActuel('');
      setNouveau('');
    }
  };

  const titre = { actuel: c.changerActuel, nouveau: c.changerNouveau, confirmer: c.confirmer, fait: c.changerFait }[etape];
  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} />} scroll={false}>
      <View style={{ flex: 1, justifyContent: 'flex-end', gap: 14, paddingBottom: 12 }}>
        <Txt variant="title" center>
          {titre}
        </Txt>
        {etape === 'nouveau' ? (
          <Txt variant="muted" center>
            {fill(c.texte, { min: PIN_MIN_LENGTH })}
          </Txt>
        ) : null}
        {msg ? (
          <Txt center color={busy ? s.palette.muted : s.palette.danger}>
            {msg}
          </Txt>
        ) : null}
        {etape === 'fait' ? (
          <Button label={t.common.fermer} icon="check" onPress={() => router.back()} />
        ) : (
          <PinPad value={pin} onChange={setPin} onSubmit={submit} busy={busy} label={titre} errorKey={msg || undefined} />
        )}
      </View>
    </Screen>
  );
}

export default function ChangerCodeScreen() {
  return (
    <PrivateGate>
      <ChangerCode />
    </PrivateGate>
  );
}
