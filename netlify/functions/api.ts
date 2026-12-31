import serverless from 'serverless-http';
import { createStudioApp } from '../../server/app.ts';

const app = createStudioApp();

export const handler = serverless(app, {
  binary: [
    'image/*',
    'video/*',
    'application/octet-stream',
  ],
});
