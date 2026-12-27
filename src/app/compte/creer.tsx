// Créer un compte fictif avec une invitation d'essai, puis noter son code de récupération.
import { useState } from 'react';
import type { CodeAPresenter } from '../../community/compteTelephone.ts';
import { compte, useAction } from '../../state/compte';
import { useSession } from '../../state/session';
import { Alerte, Champ, PageCompte, PresenterCode } from '../../ui/compte';
import { Button, Txt } from '../../ui/components';

export default function Creer() {
  const { t } = useSession();
  const c = t.compte.creer;
  const [saisie, setSaisie] = useState('');
  const [code, setCode] = useState<CodeAPresenter | null>(null);
  const { occupe, message, lancer } = useAction(t);
  if (code) return <PresenterCode presente={code} />;
  return (
    <PageCompte titre={c.titre}>
      <Txt variant="muted">{c.texte}</Txt>
      <Champ label={c.champ} value={saisie} onChange={setSaisie} />
      <Alerte>{message}</Alerte>
      <Button label={c.bouton} icon="user-plus" busy={occupe} disabled={!saisie.trim()} onPress={() => lancer(async () => setCode(await compte.creer(saisie)))} />
    </PageCompte>
  );
}
