// Nouveau téléphone : taper le code court de l'ancien, comparer 6 chiffres, attendre son accord.
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { compte, useAction } from '../../state/compte';
import { useSession } from '../../state/session';
import { Alerte, Champ, Fait, GrandCode, PageCompte, Pile } from '../../ui/compte';
import { Button, Card, Txt } from '../../ui/components';

const DELAI_MS = 10 * 60_000;

export default function Rejoindre() {
  const { t, palette } = useSession();
  const c = t.compte.rejoindre;
  const [saisie, setSaisie] = useState('');
  const [demande, setDemande] = useState<{ chiffres: string; depuis: number } | null>(null);
  const [etat, setEtat] = useState<'attente' | 'expire' | 'fait'>('attente');
  const { occupe, message, lancer } = useAction(t);

  useEffect(() => {
    if (!demande || etat !== 'attente') return;
    let actif = true;
    let minuterie: ReturnType<typeof setTimeout>;
    const demander = async () => {
      // Une coupure n'arrête pas l'attente : on redemande au tour suivant.
      const oui = await compte.ajoutAccepte().catch(() => false);
      if (!actif) return;
      if (oui) return setEtat('fait');
      if (Date.now() - demande.depuis > DELAI_MS) return setEtat('expire');
      minuterie = setTimeout(demander, 2000);
    };
    void demander();
    return () => {
      actif = false;
      clearTimeout(minuterie);
    };
  }, [demande, etat]);

  if (etat === 'fait') return <Fait titre={c.fait} />;
  if (demande)
    return (
      <PageCompte titre={c.comparer}>
        {etat === 'expire' ? (
          <Pile>
            <Alerte>{c.expire}</Alerte>
            <Button
              label={c.recommencer}
              icon="refresh-cw"
              onPress={() => {
                setDemande(null);
                setSaisie('');
                setEtat('attente');
              }}
            />
          </Pile>
        ) : (
          <Pile>
            <Card>
              <GrandCode>{demande.chiffres}</GrandCode>
            </Card>
            <Txt variant="muted">{c.comparerTexte}</Txt>
            <ActivityIndicator color={palette.primary} />
            <Txt center>{c.attente}</Txt>
          </Pile>
        )}
      </PageCompte>
    );
  return (
    <PageCompte titre={c.titre}>
      <Txt variant="muted">{c.texte}</Txt>
      <Champ label={c.champ} value={saisie} onChange={setSaisie} />
      <Alerte>{message}</Alerte>
      <Button label={c.bouton} icon="arrow-right" busy={occupe} disabled={!saisie.trim()} onPress={() => lancer(async () => setDemande({ chiffres: await compte.rejoindre(saisie), depuis: Date.now() }))} />
    </PageCompte>
  );
}
