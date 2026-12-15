import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  console.log('1: starting');
  const app = await NestFactory.create(AppModule);
  console.log('2: app created');
  app.enableCors({ origin: 'http://localhost:5173', credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(process.env.PORT ?? 3001);
  console.log('3: listening');
}
bootstrap().catch((error) => {
  console.error('Startup failed:', error);
  process.exit(1);
});
