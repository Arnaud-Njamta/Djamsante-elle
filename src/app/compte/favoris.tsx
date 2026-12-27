// Favoris facultatifs, parmi les catégories que le serveur ouvre à ce compte.
import { useState } from 'react';
import { compte, useAction, useServeur } from '../../state/compte';
import { useSession } from '../../state/session';
import { OptionList } from '../../ui/choices';
import { Alerte, Echec, PageCompte, Pile, versCommunaute } from '../../ui/compte';
import { Button, Note, Txt } from '../../ui/components';

export default function Favoris() {
  const { t, lang } = useSession();
  const c = t.compte.favoris;
  const { vue, erreur, recharger } = useServeur(async () => {
    const [categories, favoris] = await Promise.all([compte.categories(), compte.favoris()]);
    return { categories, favoris };
  });
  const [choix, setChoix] = useState<string[] | null>(null);
  const { occupe, message, lancer } = useAction(t);
  const actuels = choix ?? vue?.favoris ?? [];
  return (
    <PageCompte titre={c.titre}>
      <Txt variant="muted">{c.texte}</Txt>
      <Note tone="warning" icon="eye">
        {c.sensible}
      </Note>
      {vue ? (
        <Pile>
          <OptionList
            multiple
            value={actuels}
            onChange={(v) => setChoix(actuels.includes(v) ? actuels.filter((x) => x !== v) : [...actuels, v])}
            options={vue.categories.map((x) => ({ value: x.id, label: x.titre[lang], hint: x.description[lang], emoji: x.emoji }))}
          />
          <Alerte>{message}</Alerte>
          <Button
            label={c.enregistrer}
            icon="check"
            busy={occupe}
            disabled={!choix}
            onPress={() =>
              lancer(async () => {
                await compte.choisirFavoris(actuels);
                versCommunaute();
              })
            }
          />
        </Pile>
      ) : erreur ? (
        <Echec erreur={erreur} recharger={recharger} />
      ) : null}
    </PageCompte>
  );
}
