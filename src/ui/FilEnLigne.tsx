// Le fil : du plus récent au plus ancien. Aucun classement par popularité, aucune suggestion tirée des données de santé.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import type { Categorie } from '../community/compteTelephone.ts';
import type { PublicationEnLigne } from '../community/echanges.ts';
import { compte, echanges } from '../state/compte';
import { useSaved } from '../state/saved';
import { useSession } from '../state/session';
import { Alerte, Echec, Pile } from './compte';
import { Button } from './components';
import { CarteTexte, useMenuTexte } from './echanges';
import { Input } from './Input';
import { Chip, HScroll } from './kit';
import { EmptyState, SkeletonCard } from './states';
import { font, radius } from './theme';

type Vue = { liste: PublicationEnLigne[]; suite: boolean };

export function FilEnLigne({ equipe }: { equipe: boolean }) {
  const { t, lang, palette: p } = useSession();
  const f = t.echanges.fil;
  const [categories, setCategories] = useState<Categorie[]>([]);
  const [choix, setChoix] = useState<string | null>(null); // une catégorie, « favoris » ou tout
  const [mot, setMot] = useState('');
  const [q, setQ] = useState('');
  const [vue, setVue] = useState<Vue | null>(null);
  const [erreur, setErreur] = useState<unknown>(null);
  const gardes = useSaved('publication');
  const demande = useRef(0);

  useEffect(() => {
    const id = setTimeout(() => setQ(mot.trim().length >= 2 ? mot : ''), 400);
    return () => clearTimeout(id);
  }, [mot]);
  const lire = useCallback(
    async (avant?: number) => {
      const n = ++demande.current;
      try {
        const [r, c] = await Promise.all([echanges.fil({ q, avant, ...(choix === 'favoris' ? { favoris: true } : choix ? { categorie: choix } : {}) }), compte.categories()]);
        if (n !== demande.current) return; // une demande plus récente est partie
        setCategories(c);
        setVue((v) => ({ liste: avant && v ? [...v.liste, ...r.publications] : r.publications, suite: r.suite }));
        setErreur(null);
      } catch (e) {
        if (n === demande.current) setErreur(e);
      }
    },
    [q, choix],
  );
  useFocusEffect(
    useCallback(() => {
      void lire();
    }, [lire]),
  );
  const menu = useMenuTexte({ apres: () => void lire(), onModifier: (x) => router.push({ pathname: '/fil/ecrire', params: { id: x.id } }) });
  const choisir = (c: string | null) => {
    setVue(null);
    setChoix(c);
  };

  return (
    <Pile>
      <Button label={f.ecrire} icon="feather" onPress={() => router.push({ pathname: '/fil/ecrire', params: choix && choix !== 'favoris' ? { categorie: choix } : {} })} />
      <Input
        value={mot}
        onChangeText={(v) => setMot(v.slice(0, 60))}
        placeholder={f.chercher}
        placeholderTextColor={p.muted}
        accessibilityLabel={f.chercher}
        style={{ minHeight: 48, borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, paddingHorizontal: 14, fontFamily: font.medium, fontSize: 16, color: p.ink, backgroundColor: p.surface }}
      />
      <HScroll gap={8}>
        <Chip label={f.tout} on={choix === null} onPress={() => choisir(null)} />
        {!equipe ? <Chip label={f.favoris} emoji="💜" on={choix === 'favoris'} onPress={() => choisir('favoris')} /> : null}
        {categories.map((c) => (
          <Chip key={c.id} label={c.titre[lang]} emoji={c.emoji} on={choix === c.id} onPress={() => choisir(c.id)} />
        ))}
      </HScroll>
      <Alerte>{menu.message}</Alerte>
      {erreur ? <Echec erreur={erreur} recharger={() => void lire()} /> : null}
      {!vue ? (
        erreur ? null : (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        )
      ) : vue.liste.length ? (
        vue.liste.map((x) => {
          const c = categories.find((k) => k.id === x.categorie);
          return (
            <CarteTexte
              key={x.id}
              x={x}
              categorie={c ? `${c.emoji} ${c.titre[lang]}` : undefined}
              onOuvrir={() => router.push(`/fil/${x.id}`)}
              onPlus={() => menu.ouvrir(x)}
              onReagir={(r) => void menu.reagir(x, r)}
              garde={gardes.has(x.id)}
              onGarder={gardes.available ? () => void gardes.toggle(x.id) : undefined}
            />
          );
        })
      ) : (
        <EmptyState emoji="🌱" title={q ? f.rien : f.vide} text={q ? undefined : f.videTexte} />
      )}
      {vue?.suite ? (
        <View>
          <Button label={f.plus} kind="secondary" icon="chevron-down" onPress={() => void lire(vue.liste.at(-1)?.ordre)} />
        </View>
      ) : null}
      {menu.menu}
    </Pile>
  );
}
