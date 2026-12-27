// Ancien téléphone : montrer un code court, comparer 6 chiffres, puis accepter ou refuser.
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { ErreurCompte, type VueAjout } from '../../community/compteTelephone.ts';
import { compte, texteErreur, useAction } from '../../state/compte';
import { useSession } from '../../state/session';
import { Alerte, DemanderCode, Fait, GrandCode, PageCompte } from '../../ui/compte';
import { Button, Card, Note, Txt } from '../../ui/components';

export default function Ajouter() {
  const { t, palette } = useSession();
  const c = t.compte.ajouter;
  const [offre, setOffre] = useState<{ id: string; code: string } | null>(null);
  const [vue, setVue] = useState<VueAjout>({ etat: 'attente' });
  const [fin, setFin] = useState<'' | 'fait' | 'refuse'>('');
  const [perdu, setPerdu] = useState('');
  const { occupe, message, lancer } = useAction(t);

  useEffect(() => {
    if (!offre || fin || perdu || vue.etat === 'demande') return;
    let actif = true;
    let minuterie: ReturnType<typeof setTimeout>;
    const regarder = async () => {
      try {
        const v = await compte.voirAjout(offre.id);
        if (!actif) return;
        if (v.etat === 'demande') return setVue(v);
      } catch (e) {
        if (!actif) return;
        if (!(e instanceof ErreurCompte && e.motif === 'hors_ligne')) return setPerdu(texteErreur(t, e));
      }
      minuterie = setTimeout(regarder, 2000);
    };
    void regarder();
    return () => {
      actif = false;
      clearTimeout(minuterie);
    };
  }, [offre, fin, perdu, vue.etat, t]);

  // En quittant l'écran, le code court ne sert plus à rien. Sans réseau, il expire seul au bout de 10 minutes.
  const id = fin ? null : offre?.id;
  useEffect(() => () => void (id && compte.annulerAjout(id).catch(() => {})), [id]);

  if (!offre) return <DemanderCode pourquoi={c.pourquoi} onOk={async () => setOffre(await compte.proposerTelephone())} />;
  if (fin === 'fait') return <Fait titre={c.fait} />;
  if (fin === 'refuse') return <Fait titre={c.titre} texte={c.refuse} />;
  if (perdu)
    return (
      <PageCompte titre={c.titre}>
        <Alerte>{perdu}</Alerte>
      </PageCompte>
    );
  if (vue.etat === 'demande')
    return (
      <PageCompte titre={c.demande}>
        <Txt>{c.comparer}</Txt>
        <Card>
          <Txt variant="muted" center>
            {t.compte.gestion.appareils[vue.appareil === 'tablette' ? 'tablette' : 'telephone']}
          </Txt>
          <GrandCode>{vue.controle}</GrandCode>
        </Card>
        <Note tone="warning" icon="alert-triangle">
          {c.danger}
        </Note>
        <Alerte>{message}</Alerte>
        <Button
          label={c.oui}
          icon="check"
          busy={occupe}
          onPress={() =>
            lancer(async () => {
              await compte.accepterAjout(offre.id, vue.controle);
              setFin('fait');
            })
          }
        />
        <Button
          label={c.non}
          kind="danger"
          icon="x"
          disabled={occupe}
          onPress={() =>
            lancer(async () => {
              await compte.annulerAjout(offre.id);
              setFin('refuse');
            })
          }
        />
      </PageCompte>
    );
  return (
    <PageCompte titre={c.titre}>
      <Txt variant="muted">{c.texte}</Txt>
      <Card>
        <GrandCode>{offre.code}</GrandCode>
      </Card>
      <ActivityIndicator color={palette.primary} />
      <Txt center>{c.attente}</Txt>
    </PageCompte>
  );
}
