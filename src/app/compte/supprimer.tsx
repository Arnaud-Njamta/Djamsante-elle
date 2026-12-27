// Supprimer le compte EN LIGNE. Les données du téléphone ne bougent pas (l'inverse de « effacer ce téléphone »).
import { useState } from 'react';
import { ErreurCompte } from '../../community/compteTelephone.ts';
import { compte, useOuverture } from '../../state/compte';
import { useSession } from '../../state/session';
import { Alerte, DemanderCode, Echec, Fait, PageCompte, Pile } from '../../ui/compte';
import { Button, Card, Note, Txt } from '../../ui/components';
import { CheckRow } from '../../ui/kit';

export default function Supprimer() {
  const { t } = useSession();
  const c = t.compte.supprimer;
  const { vue, erreur, recharger } = useOuverture();
  const [compris, setCompris] = useState(false);
  const [etape, setEtape] = useState<'lire' | 'code' | 'fait'>('lire');
  const [message, setMessage] = useState('');

  const supprimer = async () => {
    try {
      await compte.supprimerCompte();
      setEtape('fait');
    } catch (e) {
      // Réponse perdue : le compte est peut-être déjà supprimé. On ne promet ni l'un, ni l'autre.
      if (!(e instanceof ErreurCompte && e.motif === 'hors_ligne')) throw e;
      setMessage(c.incertain);
      setEtape('lire');
    }
  };

  if (etape === 'fait') return <Fait titre={c.fait} texte={c.faitTexte} />;
  if (etape === 'code') return <DemanderCode pourquoi={c.pourquoi} onOk={supprimer} />;
  return (
    <PageCompte titre={c.titre}>
      <Alerte>{message}</Alerte>
      {vue?.etat === 'ouvert' ? (
        <Pile>
          <Note tone="danger" icon="trash-2">
            {c.parti}
          </Note>
          <Note icon="shield">{c.reste}</Note>
          <CheckRow checked={compris} onChange={setCompris} label={c.confirme} />
          <Button label={c.suite} kind="danger" icon="arrow-right" disabled={!compris} onPress={() => setEtape('code')} />
        </Pile>
      ) : vue ? (
        <Card>
          <Txt>{vue.etat === 'ferme' ? t.compte.ferme.titre : c.aucun}</Txt>
        </Card>
      ) : erreur ? (
        <Echec erreur={erreur} recharger={recharger} />
      ) : null}
    </PageCompte>
  );
}
