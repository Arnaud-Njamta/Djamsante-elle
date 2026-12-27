// Coffre de secrets : SecureStore (Android Keystore / iOS Keychain) sur le téléphone,
// une Map en mémoire pendant les tests.
export interface SecretStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

export class MemorySecretStore implements SecretStore {
  readonly data = new Map<string, string>();
  async get(key: string) {
    return this.data.get(key) ?? null;
  }
  async set(key: string, value: string) {
    this.data.set(key, value);
  }
  async delete(key: string) {
    this.data.delete(key);
  }
}

/** Toutes les clés que l'application écrit dans le coffre. L'effacement les supprime toutes. */
export const SECRET_KEYS = {
  dataKey: 'dsf.dataKey.v1',
  pin: 'dsf.pin.v1',
  lockout: 'dsf.lockout.v1',
  recovery: 'dsf.recovery.v1',
  // Préférences lisibles avant le déverrouillage (aucune donnée de santé) ; effacées aussi.
  langue: 'dsf.pref.langue',
  theme: 'dsf.pref.theme',
  discret: 'dsf.pref.discret',
  accueil: 'dsf.pref.accueil',
  communaute: 'dsf.pref.communaute',
  // Compte communautaire en ligne : sans lien avec les clés de santé.
  compteActif: 'dsf.communaute.session.v1',
  compteAttente: 'dsf.communaute.attente.v1',
} as const;

export const ALL_SECRET_KEYS: readonly string[] = Object.values(SECRET_KEYS);

/** Coffre isolé par préfixe : la preuve d'effacement ne touche pas aux vraies clés. */
export class PrefixedSecretStore implements SecretStore {
  private readonly inner: SecretStore;
  private readonly prefix: string;
  constructor(inner: SecretStore, prefix: string) {
    this.inner = inner;
    this.prefix = prefix;
  }
  get(key: string) {
    return this.inner.get(this.prefix + key);
  }
  set(key: string, value: string) {
    return this.inner.set(this.prefix + key, value);
  }
  delete(key: string) {
    return this.inner.delete(this.prefix + key);
  }
}
