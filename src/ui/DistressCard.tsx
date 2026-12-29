// Aide immédiate quand un message contient des mots de détresse (C1). Affichée avant tout envoi, pendant l'écriture.
// Elle n'annonce ni surveillance ni alerte : l'application ne prévient personne.
import { router } from 'expo-router';
import { Linking } from 'react-native';
import { localToday } from '../domain/dates.ts';
import { useSession } from '../state/session';
import { Button, Card, Txt } from './components';

/** « Le garder pour moi » : le texte devient une page du journal privé, puis le journal s'ouvre. */
export function useGarderPourMoi() {
  const { repo } = useSession();
  return async (texte: string) => {
    if (!repo) throw new Error('verrouille');
    await repo.saveJournal({ date: localToday(), texte, humeur: null, etiquettes: [], question: null });
    router.push('/journal');
  };
}

/** `choix` : que faire du message ; absent pendant l'écriture, présent au moment d'envoyer. */
export function DistressCard({ choix, busy }: { choix?: { envoyer: () => void; garder: () => void; effacer: () => void }; busy?: boolean }) {
  const { t, palette: p } = useSession();
  const d = t.detresse;
  return (
    <Card style={{ borderColor: p.danger, borderWidth: 1.5 }}>
      <Txt variant="h2">{d.titre}</Txt>
      <Txt>{d.texte}</Txt>
      <Button label={d.appeler} kind="danger" icon="phone" onPress={() => void Linking.openURL('tel:117')} />
      <Button label={d.numeros} kind="secondary" icon="life-buoy" onPress={() => router.push('/aide')} />
      <Button label={t.securite.lien} kind="secondary" icon="shield" onPress={() => router.push('/securite')} />
      <Txt variant="small">{d.limites}</Txt>
      {choix ? (
        <>
          <Txt variant="h3">{d.choix}</Txt>
          <Button label={d.garder} kind="secondary" icon="bookmark" onPress={choix.garder} />
          <Button label={d.effacer} kind="ghost" icon="trash-2" onPress={choix.effacer} />
          <Button label={d.envoyer} kind="ghost" icon="send" onPress={choix.envoyer} busy={busy} />
          <Txt variant="small">{d.envoyerAide}</Txt>
        </>
      ) : null}
    </Card>
  );
}
