// État de session : préférences publiques, code, déverrouillage et accès à la base chiffrée.
// La base n'est ouverte qu'après le code ; elle est refermée à chaque verrouillage.
import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { Repository, type Profil } from '../data/repository.ts';
import { migrate } from '../data/schema.ts';
import { localToday } from '../domain/dates.ts';
import { DICTS, type Dict, type Lang } from '../i18n/index.ts';
import { deviceClock } from '../platform/clock.ts';
import { effacerDocuments } from '../platform/documents.ts';
import { toutAnnuler } from '../platform/notifications.ts';
import { recoveryFiles } from '../platform/recoveryFiles.ts';
import { checkDatabaseKey, cipherVersion, deleteDatabase, openEncryptedDatabase } from '../platform/database.ts';
import { mustEncrypt } from '../platform/runtime.ts';
import { deviceRandom } from '../platform/random.ts';
import { deviceSecretStore } from '../platform/secureStore.ts';
import { expoSqlDb } from '../platform/sqlDb.ts';
import { AutoLock } from '../security/autoLock.ts';
import { getOrCreateDataKey } from '../security/keyManager.ts';
import { pinProblem } from '../security/pin.ts';
import { PinGuard, type UnlockResult } from '../security/pinGuard.ts';
import type { WrappedKey } from '../security/recovery.ts';
import { RecoveryVault, type RecoverResult } from '../security/recoveryVault.ts';
import { SECRET_KEYS } from '../security/secretStore.ts';
import { wipeEverything } from '../security/wipe.ts';
import { finishDrafts, type DraftSaver } from './draftSaver.ts';
import { usePalette, type Palette, type ThemePref } from '../ui/theme';

export const DB_NAME = 'djamsante.db';
/** Délai laissé aux dernières écritures avant la fermeture ; l'écran privé, lui, disparaît tout de suite. */
const DELAI_SAISIE_MS = 500;
type Saver = Pick<DraftSaver<unknown>, 'flush'>;
export type Accueil = 'aucun' | 'decouverte' | 'fait';

type Session = {
  ready: boolean;
  lang: Lang;
  t: Dict;
  themePref: ThemePref;
  palette: Palette;
  discret: boolean;
  accueil: Accueil;
  hasPin: boolean;
  unlocked: boolean;
  repo: Repository | null;
  profil: Profil | null;
  encrypted: boolean | null;
  dataVersion: number;
  setLang(l: Lang): Promise<void>;
  setThemePref(t: ThemePref): Promise<void>;
  setDiscret(d: boolean): Promise<void>;
  setAccueil(a: Accueil): Promise<void>;
  createPin(pin: string): Promise<Repository>;
  unlock(pin: string): Promise<UnlockResult>;
  /** Redemande le code avant une action sensible, sans rien ouvrir. Les erreurs comptent comme au déverrouillage. */
  verifierCode(pin: string): Promise<UnlockResult>;
  changePin(actuel: string, nouveau: string): Promise<UnlockResult>;
  /** Le code saisi à l'ouverture est facile à deviner. Gardé en mémoire seulement, jamais enregistré. */
  codeFaible: boolean;
  /** Phrase de secours (C3). La phrase elle-même n'est jamais gardée par la session. */
  phraseActive: boolean;
  preparerPhrase(pin: string): Promise<{ acces: UnlockResult; phrase?: { mnemonic: string; wrapped: WrappedKey } }>;
  activerPhrase(w: WrappedKey): Promise<void>;
  supprimerPhrase(): Promise<void>;
  recuperer(phrase: string): Promise<RecoverResult>;
  /** Termine une récupération réussie depuis moins de 5 minutes ; faux si elle a expiré. */
  terminerRecuperation(pin: string): Promise<boolean>;
  ignorerCodeFaible(): void;
  lock(): Promise<void>;
  quickExit(): Promise<void>;
  touched(): void;
  /** Déclare une saisie en cours à écrire avant tout verrouillage ; renvoie la fonction de retrait. */
  registerDraft(s: Saver): () => void;
  saveProfil(p: Omit<Profil, 'id'>): Promise<void>;
  bump(): void;
  wipe(): Promise<boolean>;
};

const Ctx = createContext<Session | null>(null);
export const pinGuard = new PinGuard(deviceSecretStore, deviceRandom, { clock: deviceClock });
const vault = new RecoveryVault({ store: deviceSecretStore, files: recoveryFiles, random: deviceRandom, checkKey: (key) => checkDatabaseKey(DB_NAME, key) });
const RECUPERATION_MS = 5 * 60_000;

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession hors de SessionProvider');
  return s;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [lang, setLangState] = useState<Lang>('fr');
  const [themePref, setThemeState] = useState<ThemePref>('systeme');
  const [discret, setDiscretState] = useState(false);
  const [accueil, setAccueilState] = useState<Accueil>('aucun');
  const [hasPin, setHasPin] = useState(false);
  const [repo, setRepo] = useState<Repository | null>(null);
  const [profil, setProfil] = useState<Profil | null>(null);
  const [encrypted, setEncrypted] = useState<boolean | null>(null);
  const [dataVersion, setDataVersion] = useState(0);
  const [codeFaible, setCodeFaible] = useState(false);
  const [phraseActive, setPhraseActive] = useState(false);
  /** Heure de la dernière récupération réussie, tant que le nouveau code n'est pas choisi. */
  const recupereLe = useRef(0);
  const dbRef = useRef<SQLiteDatabase | null>(null);
  // Référence à jour pour les actions appelées juste après l'ouverture (l'état React arrive au rendu suivant).
  const repoRef = useRef<Repository | null>(null);
  const savers = useRef(new Set<Saver>());
  const palette = usePalette(themePref);

  useEffect(() => {
    (async () => {
      const [l, th, d, a] = await Promise.all([
        deviceSecretStore.get(SECRET_KEYS.langue),
        deviceSecretStore.get(SECRET_KEYS.theme),
        deviceSecretStore.get(SECRET_KEYS.discret),
        deviceSecretStore.get(SECRET_KEYS.accueil),
      ]);
      if (l === 'fr' || l === 'en') setLangState(l);
      if (th === 'clair' || th === 'sombre' || th === 'systeme') setThemeState(th);
      setDiscretState(d === '1');
      if (a === 'decouverte' || a === 'fait') setAccueilState(a);
      setHasPin(await pinGuard.hasPin());
      setPhraseActive(await vault.exists());
      setReady(true);
    })();
  }, []);

  const closeDb = useCallback(async () => {
    const db = dbRef.current;
    dbRef.current = null;
    repoRef.current = null;
    const ecrites = finishDrafts(savers.current, DELAI_SAISIE_MS);
    setRepo(null);
    setProfil(null);
    await ecrites;
    if (db) await db.closeAsync().catch(() => {});
  }, []);

  const registerDraft = useCallback((s: Saver) => {
    const set = savers.current;
    set.add(s);
    // En quittant l'écran : dernière écriture, puis retrait.
    return () => void s.flush().then(() => set.delete(s));
  }, []);

  const openDb = useCallback(async () => {
    const { key } = await getOrCreateDataKey(deviceSecretStore, deviceRandom);
    const db = await openEncryptedDatabase(DB_NAME, key);
    key.fill(0);
    const isEncrypted = !!(await cipherVersion(db));
    if (!isEncrypted && mustEncrypt) {
      // Une version compilée sans SQLCipher écrirait la santé en clair : on refuse.
      await db.closeAsync().catch(() => {});
      throw new Error('Chiffrement indisponible : ouverture de la base refusée.');
    }
    const sql = expoSqlDb(db);
    await migrate(sql);
    dbRef.current = db;
    const r = new Repository({ db: sql, uuid: randomUUID, today: () => localToday() });
    setEncrypted(isEncrypted);
    await r.purgeSaisies().catch(() => {});
    const p = await r.getProfil();
    repoRef.current = r;
    setProfil(p);
    setRepo(r);
    if (p && (p.langue === 'fr' || p.langue === 'en')) setLangState(p.langue);
    return r;
  }, []);

  const lock = useCallback(async () => {
    if (!dbRef.current) return;
    await closeDb();
    router.replace('/apprendre');
  }, [closeDb]);

  // Verrouillage automatique : arrière-plan et 2 minutes d'inactivité.
  // eslint-disable-next-line react-hooks/refs -- refs lues seulement dans les callbacks (gestes/événements), jamais au rendu
  const autoLock = useMemo(() => new AutoLock(() => void lock()), [lock]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'background') return;
      recupereLe.current = 0;
      autoLock.appStateChanged(s);
    });
    const timer = setInterval(() => autoLock.tick(), 5_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [autoLock]);

  const value: Session = {
    ready,
    lang,
    t: DICTS[lang],
    themePref,
    palette,
    discret,
    accueil,
    hasPin,
    unlocked: repo !== null,
    repo,
    profil,
    encrypted,
    dataVersion,
    async setLang(l) {
      setLangState(l);
      await deviceSecretStore.set(SECRET_KEYS.langue, l);
      const r = repoRef.current;
      if (r) {
        const current = await r.getProfil();
        if (current) setProfil(await r.saveProfil({ ...current, langue: l }));
      }
    },
    async setThemePref(th) {
      setThemeState(th);
      await deviceSecretStore.set(SECRET_KEYS.theme, th);
    },
    async setDiscret(d) {
      setDiscretState(d);
      await deviceSecretStore.set(SECRET_KEYS.discret, d ? '1' : '0');
    },
    async setAccueil(a) {
      setAccueilState(a);
      await deviceSecretStore.set(SECRET_KEYS.accueil, a);
    },
    async createPin(pin) {
      await pinGuard.setPin(pin);
      setHasPin(true);
      const r = await openDb();
      autoLock.unlock();
      return r;
    },
    async unlock(pin) {
      const r = await pinGuard.unlock(pin);
      if (r.status === 'ok') {
        const p = await (await openDb()).getProfil();
        setCodeFaible(pinProblem(pin, p?.annee_naissance ?? null) !== null);
        autoLock.unlock();
      }
      return r;
    },
    verifierCode: (pin) => pinGuard.unlock(pin),
    async changePin(actuel, nouveau) {
      const r = await pinGuard.changePin(actuel, nouveau);
      if (r.status === 'ok') setCodeFaible(false);
      return r;
    },
    codeFaible,
    phraseActive,
    async preparerPhrase(pin) {
      const acces = await pinGuard.unlock(pin);
      return acces.status === 'ok' ? { acces, phrase: await vault.prepare() } : { acces };
    },
    async activerPhrase(w) {
      await vault.activate(w);
      setPhraseActive(true);
    },
    async supprimerPhrase() {
      await vault.revoke();
      setPhraseActive(false);
    },
    async recuperer(phrase) {
      const r = await vault.recover(phrase);
      recupereLe.current = r.status === 'ok' ? Date.now() : 0;
      return r;
    },
    async terminerRecuperation(pin) {
      const depuis = Date.now() - recupereLe.current;
      if (depuis < 0 || depuis > RECUPERATION_MS) return false;
      await pinGuard.setPin(pin);
      recupereLe.current = 0;
      setHasPin(true);
      const p = await (await openDb()).getProfil();
      setCodeFaible(pinProblem(pin, p?.annee_naissance ?? null) !== null);
      autoLock.unlock();
      setAccueilState('fait');
      await deviceSecretStore.set(SECRET_KEYS.accueil, 'fait');
      return true;
    },
    ignorerCodeFaible: () => setCodeFaible(false),
    lock,
    async quickExit() {
      await closeDb();
      router.replace('/apprendre');
    },
    touched: () => autoLock.activity(),
    registerDraft,
    async saveProfil(p) {
      const r = repoRef.current;
      if (!r) throw new Error('verrouille');
      const saved = await r.saveProfil(p);
      setProfil(saved);
      setDataVersion((v) => v + 1);
    },
    bump: () => setDataVersion((v) => v + 1),
    async wipe() {
      const db = dbRef.current;
      dbRef.current = null;
      repoRef.current = null;
      setRepo(null);
      setProfil(null);
      const result = await wipeEverything({
        store: deviceSecretStore,
        closeDatabase: async () => {
          if (db) await db.closeAsync();
        },
        deleteDatabase: async () => {
          try {
            await deleteDatabase(DB_NAME);
          } catch (e) {
            // Base jamais créée : rien à supprimer.
            if (!String(e).includes('not found') && !String(e).includes('NotFound')) throw e;
          }
        },
        // Un rappel qui sonnerait après l'effacement trahirait l'usage de l'application.
        deleteAppFiles: async () => {
          const faits = await Promise.allSettled([toutAnnuler(), effacerDocuments(), vault.revoke()]);
          for (const f of faits) if (f.status === 'rejected') throw f.reason;
        },
      });
      setHasPin(false);
      setPhraseActive(await vault.exists());
      setAccueilState('aucun');
      setDiscretState(false);
      setThemeState('systeme');
      setEncrypted(null);
      setCodeFaible(false);
      return result.complete;
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
