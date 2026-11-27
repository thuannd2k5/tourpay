import { createApp } from './app';
async function bootstrap() {
  const {app,config} = await createApp();
  await app.listen(config.port,config.host);
}
void bootstrap().catch(() => { console.error('TourPay API failed to start. Check configuration and database availability.'); process.exitCode=1; });
