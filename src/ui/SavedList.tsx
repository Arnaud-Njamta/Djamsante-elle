// Liste des enregistrements (publications et articles du magazine), lue dans la base chiffrée.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { community, type Publication } from '../community/api.ts';
import type { Espace } from '../community/moderation.ts';
import { magazineById, type MagItem } from '../content/magazine';
import { useSession } from '../state/session';
import { EmptyState, SkeletonCard } from './states';
import { MagCard } from './MagCard';
import { PostCard } from './PostCard';

export function SavedList({ espace }: { espace: Espace | null }) {
  const { repo, t } = useSession();
  const [items, setItems] = useState<({ k: 'p'; p: Publication } | { k: 'm'; m: MagItem })[] | null>(null);
  const load = useCallback(async () => {
    if (!repo) return setItems([]);
    const rows = await repo.listEnregistrements();
    const out: ({ k: 'p'; p: Publication } | { k: 'm'; m: MagItem })[] = [];
    for (const r of rows) {
      if (r.type === 'magazine') {
        const m = magazineById(r.cible);
        if (m) out.push({ k: 'm', m });
      } else if (r.type === 'publication' && espace) {
        // Une publication retirée, masquée ou hors réseau est simplement ignorée.
        const p = await community.get(r.cible, espace).catch(() => null);
        if (p) out.push({ k: 'p', p });
      }
    }
    setItems(out);
  }, [repo, espace]);
  useFocusEffect(
    useCallback(() => {
      load().catch(() => setItems([]));
    }, [load]),
  );
  if (!items) return <SkeletonCard />;
  if (!items.length) return <EmptyState emoji="🔖" title={t.social.profil.videEnregistrees} />;
  return (
    <View style={{ gap: 12 }}>
      {items.map((x) => (x.k === 'm' ? <MagCard key={x.m.id} item={x.m} layout="row" /> : <PostCard key={x.p.id} post={x.p} onOpen={() => router.push(`/publication/${x.p.id}`)} />))}
    </View>
  );
}
