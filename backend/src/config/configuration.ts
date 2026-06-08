import { join } from 'node:path';

export interface IAppConfig {
  nodeEnv: string;
  port: number;
  swaggerEnabled: boolean;
}

export interface IDatabaseConfig {
  path: string;
  synchronize: boolean;
  logging: boolean;
}

export interface IConfiguration {
  app: IAppConfig;
  database: IDatabaseConfig;
}

const DEFAULT_PORT = 3000;
const DEFAULT_DATABASE_FILE = join(
  process.cwd(),
  'data',
  'time-off-ledger.sqlite',
);

function toBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) {
    return fallback;
  }
  return value.toLowerCase() === 'true';
}

export default function configuration(): IConfiguration {
  return {
    app: {
      nodeEnv: process.env.NODE_ENV ?? 'development',
      port: Number(process.env.PORT ?? DEFAULT_PORT),
      swaggerEnabled: toBoolean(process.env.SWAGGER_ENABLED, true),
    },
    database: {
      path: process.env.DATABASE_PATH ?? DEFAULT_DATABASE_FILE,
      synchronize: toBoolean(process.env.DATABASE_SYNCHRONIZE, true),
      logging: toBoolean(process.env.DATABASE_LOGGING, false),
    },
  };
}
