// Local artifact only; never copy the external ODbL datasets or optional
// reference layers. Serve from a loopback dev server with the dataset mount.
import {build} from 'vite';
import {resolve} from 'node:path';
await build({base:'./',publicDir:false,build:{outDir:resolve('dist-atlanta-preview'),emptyOutDir:true,rollupOptions:{input:resolve('atlanta-drive.html')}}});
