// Téléphone perdu : le code de récupération rouvre le compte, ferme les autres téléphones et impose un nouveau code.
import { useState } from 'react';
import type { CodeAPresenter } from '../../community/compteTelephone.ts';
import { compte, useAction } from '../../state/compte';
import { useSession } from '../../state/session';
import { Alerte, Champ, PageCompte, PresenterCode } from '../../ui/compte';
import { Button, Note, Txt } from '../../ui/components';

export default function Recuperer() {
  const { t } = useSession();
  const c = t.compte.recuperer;
  const [saisie, setSaisie] = useState('');
  const [code, setCode] = useState<CodeAPresenter | null>(null);
  const { occupe, message, lancer } = useAction(t);
  if (code) return <PresenterCode presente={code} remplace />;
  return (
    <PageCompte titre={c.titre}>
      <Txt variant="muted">{c.texte}</Txt>
      <Note tone="warning" icon="alert-triangle">
        {c.attention}
      </Note>
      <Champ label={c.champ} value={saisie} onChange={setSaisie} />
      <Alerte>{message}</Alerte>
      <Button
        label={c.bouton}
        icon="key"
        busy={occupe}
        disabled={!saisie.trim()}
        onPress={() =>
          lancer(async () => {
            const nouveau = await compte.recuperer(saisie);
            setSaisie('');
            setCode(nouveau);
          })
        }
      />
    </PageCompte>
  );
}
