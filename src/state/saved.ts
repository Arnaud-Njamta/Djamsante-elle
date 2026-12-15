// Enregistrements et masquages : gardés dans la base chiffrée, jamais envoyés (personne ne sait ce que tu gardes).
import { useCallback, useEffect, useState } from 'react';
import type { TypeEnregistrement } from '../data/repository.ts';
import { useSession } from './session';

export function useSaved(type: TypeEnregistrement) {
  const { repo } = useSession();
  const [ids, setIds] = useState<Set<string>>(new Set());
  const load = useCallback(async () => {
    if (!repo) return setIds(new Set());
    setIds(new Set((await repo.listEnregistrements(type)).map((x) => x.cible)));
  }, [repo, type]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture asynchrone de la base chiffrée
    load().catch(() => {});
  }, [load]);
  const toggle = useCallback(
    async (id: string) => {
      if (!repo) return null;
      const on = await repo.toggleEnregistrement(id, type);
      setIds((s) => {
        const n = new Set(s);
        if (on) n.add(id);
        else n.delete(id);
        return n;
      });
      return on;
    },
    [repo, type],
  );
  return { ids, has: (id: string) => ids.has(id), toggle, reload: load, available: !!repo };
}
