import 'reflect-metadata';

import { PGlite } from '@electric-sql/pglite';
import type { NestApplication } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { CamelCasePlugin, Kysely, PGliteDialect } from 'kysely';

import { DATABASE_CONNECTION, type Database } from '@meal-today/database';

import { configureApp } from '../../configure-app.js';
import { AppModule } from '../app.module.js';

export const BACKEND_URL = 'http://localhost:3000';

/** The whole API, on a random port, with an in-memory database. */
export async function startTestApp({
  configure = configureApp,
}: {
  configure?: (app: NestApplication) => void;
} = {}) {
  const db = new Kysely<Database>({
    dialect: new PGliteDialect({ pglite: await PGlite.create() }),
    plugins: [new CamelCasePlugin()],
  });
  const module = await Test.createTestingModule({
    imports: [
      AppModule.forRoot({
        environment: 'prod',
        version: 'test',
        backendUrl: BACKEND_URL,
        secret: '8f1c0e5b7a9d4c62b3e8f7a1d5c09e24',
        databaseUrl: 'postgres://unused',
        isOnVercel: false,
      }),
    ],
  })
    .overrideProvider(DATABASE_CONNECTION)
    .useValue(db)
    .compile();

  const app = module.createNestApplication<NestApplication>({ bodyParser: false, logger: false });
  configure(app);
  await app.listen(0);

  return {
    app,
    db,
    url: `http://localhost:${app.getHttpServer().address().port}`,
  };
}

export async function signUp(url: string, username: string): Promise<string> {
  const response = await callAuth(url, 'sign-up/email', {
    username,
    name: username,
    password: 'Password1234!',
  });

  return readCookie(response);
}

export async function readCookie(response: Response): Promise<string> {
  if (!response.ok) {
    throw new Error(await response.text());
  }

  return response.headers
    .getSetCookie()
    .map(value => value.split(';')[0])
    .join('; ');
}

/** Calls an endpoint of Better Auth, as the web does. */
export function callAuth(
  url: string,
  path: string,
  body: object,
  headers: Record<string, string> = {},
) {
  return fetch(`${url}/api/auth/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BACKEND_URL, ...headers },
    body: JSON.stringify(body),
  });
}
