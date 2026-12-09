import serverless from 'serverless-http';
import { createApp } from '../../server.ts';

let handlerPromise: Promise<ReturnType<typeof serverless>> | null = null;

export const handler = async (event: any, context: any) => {
  if (!handlerPromise) {
    handlerPromise = createApp().then((app) => serverless(app));
  }
  const h = await handlerPromise;
  return h(event, context);
};
