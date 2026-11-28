import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { APP_CONFIG } from './config/config.module';
import type { AppConfig } from './config/env';
export async function createApp() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<AppConfig>(APP_CONFIG);
  app.enableCors({origin:config.feOrigins??config.feOrigin,credentials:true});
  app.enableShutdownHooks();
  return {app,config};
}
