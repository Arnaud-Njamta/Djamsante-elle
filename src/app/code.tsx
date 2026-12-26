import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { diffDays, localToday } from '../domain/dates.ts';
import { classifyProfile } from '../domain/profile.ts';
import { fill } from '../i18n/index.ts';
import { PIN_MIN_LENGTH, pinProblem } from '../security/pin.ts';
import { draft } from '../state/draft';
import { useSession } from '../state/session';
import { Note, Screen, TopBar, Txt } from '../ui/components';
import { PinPad } from '../ui/PinPad';

export default function CreateCode() {
  const s = useSession();
  const { t } = s;
  const [first, setFirst] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (first === null) {
      const problem = pinProblem(pin, draft.current.annee_naissance);
      if (problem) {
        setMsg(t.code.refus[problem]);
        setPin('');
        return;
      }
      setFirst(pin);
      setPin('');
      setMsg('');
      return;
    }
    if (pin !== first) {
      setMsg(t.code.differents);
      setFirst(null);
      setPin('');
      return;
    }
    setBusy(true);
    setMsg(t.code.calcul);
    try {
      const repo = await s.createPin(pin);
      setPin('');
      setFirst(null);
      setMsg('');
      if (await repo.getProfil()) {
        // Espace retrouvé (coffre perdu puis phrase de secours) : ne jamais écraser le profil existant.
        await s.setAccueil('fait');
        return router.replace('/accueil');
      }
      // Le profil et la date des dernières règles sont écrits seulement maintenant, dans la base chiffrée.
      const d = draft.current;
      const currentYear = new Date().getFullYear();
      await s.saveProfil({
        pseudo: null,
        annee_naissance: d.annee_naissance,
        premieres_regles: d.premieres_regles,
        type_profil: classifyProfile({ birthYear: d.annee_naissance, premieresRegles: d.premieres_regles, currentYear }),
        regularite: d.regularite,
        douleurs: d.douleurs,
        sujet_interet: d.sujet_interet,
        langue: s.lang,
        theme: s.themePref,
        mode_discret: s.discret,
        duree_cycle_habituelle: d.duree_cycle_habituelle,
        duree_regles_habituelle: d.duree_regles_habituelle,
        contraception: d.contraception,
        diagnostics: d.diagnostics.filter((x) => x !== 'aucun'),
      });
      if (d.dernieres_regles) {
        // Fin inconnue, sauf si les règles ont commencé il y a moins de 8 jours : alors « en cours ».
        const ago = diffDays(d.dernieres_regles, localToday());
        await repo.savePeriode({ date_debut: d.dernieres_regles, date_fin: null, en_cours: ago < 8 });
      }
      await s.setAccueil('fait');
      router.replace('/accueil');
    } catch (e) {
      setMsg(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} />} scroll={false}>
      <View style={{ flex: 1, justifyContent: 'flex-end', gap: 14, paddingBottom: 12 }}>
        <Txt variant="title" center>
          {first === null ? t.code.titre : t.code.confirmer}
        </Txt>
        {first === null ? (
          <Txt variant="muted" center>
            {fill(t.code.texte, { min: PIN_MIN_LENGTH })}
          </Txt>
        ) : null}
        {msg ? (
          <Txt center color={busy ? s.palette.muted : s.palette.danger}>
            {msg}
          </Txt>
        ) : null}
        <PinPad value={pin} onChange={setPin} onSubmit={submit} busy={busy} label={t.code.titre} errorKey={msg || undefined} />
        {first === null ? <Note icon="info">{t.code.oubli}</Note> : null}
      </View>
    </Screen>
  );
}
