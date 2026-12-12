import { TypeOrmModuleOptions } from '@nestjs/typeorm';

// Konfiguracja bazy pochodzi wyłącznie z pliku .env, a nie z kodu.
// Bez DB_TYPE=postgres aplikacja działa domyślnie na pliku SQLite.
export function databaseConfig(): TypeOrmModuleOptions {
  if (process.env.DB_TYPE === 'postgres') {
    return {
      type: 'postgres',
      url: process.env.DATABASE_URL,
      autoLoadEntities: true,
      synchronize: true,
      logging: ['query'],
    };
  }

  return {
    type: 'better-sqlite3',
    database: process.env.SQLITE_DATABASE || 'uws.sqlite',
    autoLoadEntities: true,
    synchronize: true,
    logging: ['query'],
  };
}
