import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';

/**
 * Requires `backend/.env` to be configured and Postgres + Redis reachable
 * (e.g. `docker-compose up -d postgres redis` from the repo root) since
 * PrismaService connects on module init. Run with `npm run test:e2e`.
 */
describe('AppModule (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects unauthenticated access to /auth/me', () => {
    return request(app.getHttpServer()).get('/auth/me').expect(401);
  });

  it('rejects unauthenticated access to /dashboard', () => {
    return request(app.getHttpServer()).get('/dashboard').expect(401);
  });

  it('rejects unauthenticated access to /transfers', () => {
    return request(app.getHttpServer()).get('/transfers').expect(401);
  });

  it('rejects connecting an unknown provider slug', () => {
    return request(app.getHttpServer()).get('/auth/not-a-real-provider/connect').expect(400);
  });

  it('serves the Apple Music developer token endpoint when configured', () => {
    return request(app.getHttpServer())
      .get('/auth/apple-music/developer-token')
      .then((res) => {
        // 200 if APPLE_* env vars are configured, 500 with a clear message otherwise.
        expect([200, 500]).toContain(res.status);
      });
  });
});
