import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from './prisma/prisma.service.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;
  const prisma = { $queryRawUnsafe: vi.fn() };

  beforeEach(async () => {
    prisma.$queryRawUnsafe.mockReset();
    prisma.$queryRawUnsafe.mockResolvedValue([{ '?column?': 1 }]);

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('returns API identity and the health endpoint', () => {
      expect(appController.getInfo()).toEqual({
        name: 'Library Management System API',
        status: 'running',
        health: '/health',
      });
    });
  });

  describe('health', () => {
    it('confirms database connectivity', async () => {
      await expect(appController.getHealth()).resolves.toMatchObject({
        status: 'ok',
        database: 'connected',
      });
      expect(prisma.$queryRawUnsafe).toHaveBeenCalledOnce();
    });

    it('returns service unavailable when the database cannot be reached', async () => {
      prisma.$queryRawUnsafe.mockRejectedValueOnce(new Error('connection refused'));

      await expect(appController.getHealth()).rejects.toMatchObject({
        status: 503,
        response: {
          status: 'error',
          database: 'unavailable',
        },
      });
    });
  });
});
