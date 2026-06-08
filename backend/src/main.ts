import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp, setupSwagger, SWAGGER_PATH } from './app.setup';
import { IAppConfig } from './config/configuration';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const configService = app.get(ConfigService);
  const appConfig = configService.getOrThrow<IAppConfig>('app');

  app.enableCors({ origin: true, credentials: true });

  if (appConfig.swaggerEnabled) {
    setupSwagger(app);
  }

  await app.listen(appConfig.port);

  const logger = new Logger('Bootstrap');
  logger.log(
    `Time-Off Ledger API listening on http://localhost:${appConfig.port}`,
  );
  if (appConfig.swaggerEnabled) {
    logger.log(
      `Swagger UI available at http://localhost:${appConfig.port}/${SWAGGER_PATH}`,
    );
  }
}

void bootstrap();
