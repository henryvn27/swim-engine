// Test-only shared loopback fixture; never built into client or public site.
import {LeaderboardService} from './service.mjs';
import {createRankedHandler} from './api.mjs';
export {LeaderboardService as LeaderBoard};
export const route=service=>createRankedHandler({service,origin:'https://ranked.local.test',allowWrites:true,registrationCode:'local-test-only-2026'});
