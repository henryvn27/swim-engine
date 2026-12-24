// Local artifact only; never copy the external ODbL datasets or optional
// reference layers. Serve from a loopback dev server with the dataset mount.
import {build} from 'vite';
import {resolve} from 'node:path';
import {copyFile} from 'node:fs/promises';
await build({base:'./',publicDir:false,build:{outDir:resolve('dist-atlanta-preview'),emptyOutDir:true,rollupOptions:{input:resolve('atlanta-drive.html')}}});

// The existing shared game icon is small and contains no external map data.
await copyFile(resolve('public/apple-touch-icon.png'),resolve('dist-atlanta-preview/apple-touch-icon.png'));
