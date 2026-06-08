import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { correlationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

export const SWAGGER_PATH = 'docs';

export function configureApp(app: INestApplication): void {
  app.use(correlationIdMiddleware);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalInterceptors(new LoggingInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());
}

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Time-Off Ledger API')
    .setDescription(
      'REST API for time-off requests, balance integrity, and HCM synchronization.',
    )
    .setVersion('1.0.0')
    .addTag('Health')
    .addTag('Balances')
    .addTag('Time-Off Requests')
    .addTag('HCM Synchronization')
    .addTag('Mock HCM')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(SWAGGER_PATH, app, document, {
    customSiteTitle: 'Time-Off Ledger API',
    swaggerOptions: { defaultModelsExpandDepth: 2 },
  });
}
