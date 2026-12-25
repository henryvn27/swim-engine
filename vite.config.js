import {defineConfig} from 'vite';
import {approvedPublicBuildAssets} from './scripts/public-build-assets.mjs';
export default defineConfig({assetsInclude:['**/*.glb'],plugins:[approvedPublicBuildAssets()],build:{assetsInlineLimit:0,copyPublicDir:false}});
