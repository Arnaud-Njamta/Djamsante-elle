import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { Rappel } from '../domain/rappels.ts';
import { fill } from '../i18n/index.ts';
import { demanderPermission, RAPPELS_POSSIBLES } from '../platform/notifications.ts';
import { useSession } from '../state/session';
import { useCycle } from '../state/useCycle';
import { Card, IconButton, Note, Screen, ToggleRow, TopBar, Txt } from '../ui/components';
import { PrivateGate } from '../ui/PrivateGate';

const decaler = (heure: string, minutes: number) => {
  const [h, m] = heure.split(':').map(Number);
  const x = (h * 60 + m + minutes + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};

function Reglage({ label, valeur, moins, plus }: { label: string; valeur: string; moins: () => void; plus: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Txt variant="small" style={{ flex: 1 }}>{label}</Txt>
      <IconButton icon="minus" label={`${label} −`} onPress={moins} />
      <Txt variant="h3" center style={{ minWidth: 104 }}>{valeur}</Txt>
      <IconButton icon="plus" label={`${label} +`} onPress={plus} />
    </View>
  );
}

function Rappels() {
  const s = useSession();
  const { t, repo, profil } = s;
  const x = t.suivi.rappels;
  const c = useCycle();
  const [liste, setListe] = useState<Rappel[]>([]);
  const [refuse, setRefuse] = useState(false);
  useEffect(() => {
    repo?.listRappels().then(setListe).catch(() => {});
  }, [repo]);
  if (!repo || !profil) return null;

  const change = async (r: Rappel) => {
    if (r.actif && RAPPELS_POSSIBLES && !(await demanderPermission())) return setRefuse(true);
    setRefuse(false);
    setListe((l) => l.map((y) => (y.type === r.type ? r : y)));
    await repo.saveRappel(r);
    s.bump();
  };
  const textes = { regles: [x.regles, x.reglesSous], ressenti: [x.ressenti, x.ressentiSous], comprime: [x.comprime, x.comprimeSous] } as const;
  const visibles = liste.filter((r) => (r.type === 'regles' ? profil.type_profil !== 'avant_regles' : r.type === 'comprime' ? profil.type_profil === 'adulte' || r.actif : true));

  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <Txt variant="title">{x.titre}</Txt>
      <Txt variant="muted">{x.sousTitre}</Txt>
      {!RAPPELS_POSSIBLES ? <Note tone="warning">{x.indisponible}</Note> : null}
      {refuse ? <Note tone="danger" icon="bell-off">{x.refuse}</Note> : null}
      <Card>
        <Txt variant="small">{x.apercu}</Txt>
        <Txt variant="h2">{t.brandDiscret}</Txt>
        <Txt>{x.message}</Txt>
      </Card>
      {visibles.map((r) => (
        <Card key={r.type}>
          <ToggleRow title={textes[r.type][0]} subtitle={textes[r.type][1]} value={r.actif} onChange={(actif) => void change({ ...r, actif })} disabled={!RAPPELS_POSSIBLES} />
          {r.actif ? (
            <>
              <Reglage label={x.heure} valeur={r.heure} moins={() => void change({ ...r, heure: decaler(r.heure, -30) })} plus={() => void change({ ...r, heure: decaler(r.heure, 30) })} />
              {r.type === 'regles' ? (
                <>
                  <Reglage
                    label={x.regles}
                    valeur={r.avance === 0 ? x.avanceZero : r.avance === 1 ? x.avanceUn : fill(x.avance, { n: r.avance })}
                    moins={() => void change({ ...r, avance: Math.max(0, r.avance - 1) })}
                    plus={() => void change({ ...r, avance: Math.min(7, r.avance + 1) })}
                  />
                  <Txt variant="small">{c.forecast?.status === 'ok' ? x.ouvrir : x.suspendu}</Txt>
                </>
              ) : null}
            </>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

export default function RappelsScreen() {
  return (
    <PrivateGate>
      <Rappels />
    </PrivateGate>
  );
}
