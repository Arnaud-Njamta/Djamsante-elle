// Interface minimale de base SQL : expo-sqlite sur le téléphone, better-sqlite3 en test.
export type SqlParam = string | number | null;
export interface SqlDb {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlParam[]): Promise<void>;
  all<T>(sql: string, params?: SqlParam[]): Promise<T[]>;
  transaction(fn: () => Promise<void>): Promise<void>;
}
