import { build } from 'esbuild'

await build({
  entryPoints:['components/DesktopPopup.tsx'], bundle:true, minify:true,
  outfile:'desktop/popup.bundle.js', platform:'browser', jsx:'automatic',
  define:{'process.env.NODE_ENV':'"production"'}
})
