import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { APP_CONFIG } from './config/config.module';
import type { AppConfig } from './config/env';
import type {NestExpressApplication} from '@nestjs/platform-express';
export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useBodyParser('raw',{type:['image/jpeg','image/png','application/pdf'],limit:'10mb'});
  const config = app.get<AppConfig>(APP_CONFIG);
  app.enableCors({origin:config.feOrigins??config.feOrigin,credentials:true});
  app.enableShutdownHooks();
  return {app,config};
}
