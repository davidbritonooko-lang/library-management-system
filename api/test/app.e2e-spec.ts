import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { Role } from '../src/generated/prisma/client.js';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/prisma/prisma.service.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App> | undefined;
  let jwtService: JwtService;

  beforeEach(async () => {
    process.env.JWT_SECRET ??= 'test-only-secret-with-at-least-32-random-bytes';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        $connect: async () => undefined,
        $disconnect: async () => undefined,
        $queryRawUnsafe: async () => [{ '?column?': 1 }],
      })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    jwtService = app.get(JwtService);
  });

  it('/ (GET) returns API information', () => {
    return request(app!.getHttpServer())
      .get('/')
      .expect(200)
      .expect({
        name: 'Library Management System API',
        status: 'running',
        health: '/health',
      });
  });

  it('/health (GET) confirms database connectivity', () => {
    return request(app!.getHttpServer())
      .get('/health')
      .expect(200)
      .expect((response) => {
        expect(response.body).toMatchObject({
          status: 'ok',
          database: 'connected',
        });
        expect(response.body.timestamp).toEqual(expect.any(String));
      });
  });

  describe('genre administration', () => {
    it('rejects unauthenticated genre mutations', async () => {
      await request(app!.getHttpServer())
        .post('/genres')
        .send({ name: 'Mystery', slug: 'mystery' })
        .expect(401);

      await request(app!.getHttpServer())
        .patch('/genres/00000000-0000-4000-8000-000000000001')
        .send({ name: 'Mystery' })
        .expect(401);

      await request(app!.getHttpServer())
        .delete('/genres/00000000-0000-4000-8000-000000000001')
        .expect(401);
    });

    it('rejects patron tokens from genre mutations', async () => {
      const token = await jwtService.signAsync({
        sub: '00000000-0000-4000-8000-000000000002',
        role: Role.PATRON,
      });

      await request(app!.getHttpServer())
        .post('/genres')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Mystery', slug: 'mystery' })
        .expect(403);

      await request(app!.getHttpServer())
        .patch('/genres/00000000-0000-4000-8000-000000000001')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Mystery' })
        .expect(403);

      await request(app!.getHttpServer())
        .delete('/genres/00000000-0000-4000-8000-000000000001')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });
  });

  describe('waitlist authorization', () => {
    it('rejects unauthenticated waitlist access', async () => {
      await request(app!.getHttpServer())
        .post('/waitlist')
        .send({ bookId: '00000000-0000-4000-8000-000000000001' })
        .expect(401);

      await request(app!.getHttpServer())
        .get('/admin/waitlist')
        .expect(401);
    });

    it('rejects patron access to the librarian waitlist queue', async () => {
      const token = await jwtService.signAsync({
        sub: '00000000-0000-4000-8000-000000000002',
        role: Role.PATRON,
      });

      await request(app!.getHttpServer())
        .get('/admin/waitlist')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
});
