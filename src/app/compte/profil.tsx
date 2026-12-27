// Profil en ligne : créer, modifier, retirer. L'ancien profil du téléphone est proposé, jamais envoyé tout seul.
import { useEffect, useState } from 'react';
import type { ProfilCommunaute } from '../../community/api.ts';
import type { ProfilEnLigne } from '../../community/compteTelephone.ts';
import { ancienProfil, compte, useAction, useServeur } from '../../state/compte';
import { useSession } from '../../state/session';
import { CommunityProfileForm } from '../../ui/CommunityProfileForm';
import { Alerte, Echec, PageCompte, versCommunaute } from '../../ui/compte';
import { Button, Card, Note, Txt } from '../../ui/components';
import { fill } from '../../i18n/index.ts';
import { ActionSheet } from '../../ui/kit';

const versFormulaire = (p: ProfilEnLigne, espace: 'adulte' | 'ado'): ProfilCommunaute => ({ espace, public: p.public, pseudo: p.pseudonyme, nomReel: p.nomAffiche, avatar: p.avatar, couleur: p.couleur, bio: p.bio ?? undefined, charte: true });
const versServeur = (p: ProfilCommunaute): ProfilEnLigne => ({ public: p.public, pseudonyme: p.pseudo, nomAffiche: p.nomReel ?? null, avatar: p.avatar, couleur: p.couleur, bio: p.bio ?? null });

export default function ProfilEnLigneEcran() {
  const { t } = useSession();
  const c = t.compte.profil;
  const { vue, erreur, recharger } = useServeur(() => compte.moi());
  const [ancien, setAncien] = useState<ProfilCommunaute | null | undefined>(undefined);
  const [reprise, setReprise] = useState<'demander' | 'oui' | 'non'>('demander');
  const [retirer, setRetirer] = useState(false);
  const { occupe, message, lancer } = useAction(t);
  useEffect(() => {
    void ancienProfil().then(setAncien);
  }, []);

  const contenu = () => {
    if (!vue) return erreur ? <Echec erreur={erreur} recharger={recharger} /> : null;
    if (ancien === undefined) return null;
    if (vue.droits.modifier_profil !== true || !vue.espace) return <Note icon="info">{c.impossible}</Note>;
    if (!vue.profil && ancien && reprise === 'demander')
      return (
        <Card>
          <Txt variant="h2">{c.ancienTitre}</Txt>
          <Txt variant="muted">{fill(c.ancienTexte, { nom: ancien.pseudo })}</Txt>
          <Button label={c.reprendre} icon="user" onPress={() => setReprise('oui')} />
          <Button label={c.zero} kind="secondary" onPress={() => setReprise('non')} />
        </Card>
      );
    const espace = vue.espace;
    const initial = vue.profil ? versFormulaire(vue.profil, espace) : reprise === 'oui' ? ancien : null;
    return (
      <Card>
        <CommunityProfileForm
          espace={espace}
          initial={initial}
          aide={c.aide}
          cta={t.communaute.enregistrer}
          onSave={(p) =>
            lancer(async () => {
              await compte.changerProfil(versServeur(p));
              versCommunaute();
            })
          }
        />
        <Alerte>{message}</Alerte>
      </Card>
    );
  };

  return (
    <PageCompte titre={c.titre}>
      {contenu()}
      {vue?.profil ? <Button label={c.retirer} kind="ghost" icon="user-minus" disabled={occupe} onPress={() => setRetirer(true)} /> : null}
      <ActionSheet
        visible={retirer}
        title={c.retirerTexte}
        onClose={() => setRetirer(false)}
        actions={[
          {
            label: c.retirer,
            icon: 'user-minus',
            tone: 'danger',
            onPress: () =>
              void lancer(async () => {
                await compte.retirerProfil();
                versCommunaute();
              }),
          },
        ]}
      />
    </PageCompte>
  );
}
