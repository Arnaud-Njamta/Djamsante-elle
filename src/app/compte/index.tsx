// Mon compte : téléphones reliés, code de récupération, export, historique, suppression.
import { router } from 'expo-router';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { compte, useAction, useServeur } from '../../state/compte';
import { useSession } from '../../state/session';
import { fill } from '../../i18n/index.ts';
import { Alerte, Echec, PageCompte } from '../../ui/compte';
import { Button, Card, Divider, Pill, Txt } from '../../ui/components';
import { ActionSheet } from '../../ui/kit';

const jour = (d: string) => d.slice(0, 10).split('-').reverse().join('/');

export default function MonCompte() {
  const { t } = useSession();
  const c = t.compte.gestion;
  const { vue, erreur, recharger } = useServeur(async () => {
    const [moi, telephones] = await Promise.all([compte.moi(), compte.telephones()]);
    return { moi, telephones };
  });
  const [fermer, setFermer] = useState<string | 'autres' | null>(null);
  const { occupe, message, lancer } = useAction(t);
  if (!vue) return <PageCompte titre={c.titre}>{erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}</PageCompte>;
  const actif = vue.moi.etat === 'actif';
  return (
    <PageCompte titre={c.titre}>
      {erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}
      <Alerte>{message}</Alerte>
      <Card>
        <Txt variant="h2">{c.telephones}</Txt>
        {vue.telephones.map((x, i) => (
          <View key={x.id} style={{ gap: 8 }}>
            {i ? <Divider /> : null}
            <Txt variant="h3">{c.appareils[x.appareil === 'tablette' ? 'tablette' : 'telephone']}</Txt>
            {x.actuelle ? <Pill label={c.actuel} tone="mint" /> : <Txt variant="small">{fill(c.vu, { date: jour(x.vueLe) })}</Txt>}
            {x.actuelle ? null : <Button label={c.fermer} kind="secondary" icon="x" disabled={occupe} onPress={() => setFermer(x.id)} />}
          </View>
        ))}
        {vue.telephones.length > 2 ? <Button label={c.fermerAutres} kind="secondary" icon="log-out" disabled={occupe} onPress={() => setFermer('autres')} /> : null}
        {actif ? <Button label={t.compte.ajouter.titre} icon="smartphone" onPress={() => router.push('/compte/ajouter')} /> : null}
      </Card>
      <Card>
        <Button label={actif ? t.compte.code.titre : t.compte.incomplet.bouton} kind="secondary" icon="key" onPress={() => router.push('/compte/code')} />
        {/* Partage par le menu du système, après une action de la personne. */}
        <Button label={c.exporter} kind="secondary" icon="share" busy={occupe} onPress={() => lancer(async () => void (await Share.share({ message: JSON.stringify(await compte.exporter(), null, 2) })))} />
        <Button label={t.compte.supprimer.bouton} kind="danger" icon="user-x" onPress={() => router.push('/compte/supprimer')} />
      </Card>
      <Card>
        <Txt variant="h2">{c.historique}</Txt>
        {vue.moi.evenements.map((e, i) => (
          <Txt key={i} variant="small">
            {jour(e.le)} · {(c.evenements as Record<string, string>)[e.type] ?? e.type}
          </Txt>
        ))}
      </Card>
      <ActionSheet
        visible={fermer !== null}
        title={fermer === 'autres' ? c.fermerAutresQuestion : c.fermerQuestion}
        onClose={() => setFermer(null)}
        actions={[
          {
            label: fermer === 'autres' ? c.fermerAutres : c.fermer,
            icon: 'log-out',
            tone: 'danger',
            onPress: () =>
              void lancer(async () => {
                if (fermer === 'autres') await compte.fermerAutres();
                else if (fermer) await compte.fermer(fermer);
                await recharger();
              }),
          },
        ]}
      />
    </PageCompte>
  );
}
