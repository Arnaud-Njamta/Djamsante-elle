// Branche un formulaire privé sur la saisie en cours chiffrée (C2) : retrouvée à l'ouverture, écrite pendant la frappe.
import { useEffect, useMemo, useState } from 'react';
import { DraftSaver } from './draftSaver.ts';
import { useSession } from './session';

/**
 * `vide` : rien à garder (formulaire vide ou identique à ce qui est déjà enregistré).
 * `pret` : le formulaire a fini de charger ses propres données ; la saisie retrouvée passe après.
 */
export function useDraft<T>(cle: string, value: T, vide: boolean, restore: (v: T) => void, pret = true) {
  const { repo, registerDraft } = useSession();
  const [charge, setCharge] = useState<string | null>(null);
  const [retrouve, setRetrouve] = useState(false);
  const saver = useMemo(() => new DraftSaver<{ value: T; vide: boolean }>(async (x) => (x.vide ? repo?.deleteSaisie(cle) : repo?.setSaisie(cle, x.value))), [repo, cle]);

  useEffect(() => registerDraft(saver), [registerDraft, saver]);

  useEffect(() => {
    if (!repo || !pret) return;
    let actif = true;
    repo
      .getSaisie<T>(cle)
      .catch(() => null)
      .then((s) => {
        if (!actif) return;
        if (s) {
          restore(s.contenu);
          setRetrouve(true);
        }
        setCharge(cle);
      });
    return () => {
      actif = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule lecture par formulaire ouvert
  }, [repo, cle, pret]);

  const loaded = charge === cle;
  const json = JSON.stringify(value);
  useEffect(() => {
    if (loaded) saver.change({ value: JSON.parse(json) as T, vide });
  }, [saver, loaded, json, vide]);

  return {
    /** Faux tant que la saisie n'est pas relue : le champ attend, pour ne rien écraser. */
    loaded,
    retrouve,
    /** À appeler avant l'enregistrement définitif : la saisie écrite est la dernière. */
    flush: () => saver.flush(),
    async discard() {
      await saver.stop();
      await repo?.deleteSaisie(cle);
      setRetrouve(false);
    },
    oublier: () => setRetrouve(false),
  };
}
