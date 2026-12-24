import { createServer } from 'vite';

process.env.VITE_SWIM_VISION = 'true';
process.env.VITE_SWIM_AP1_LAB = 'true';
process.env.VITE_SWIM_AP1_LANE_CHANGE = 'true';

const server = await createServer({ server: { host: '127.0.0.1' } });
await server.listen();
console.log(`SWIM FSD: ${server.resolvedUrls.local[0]}fsd.html`);
