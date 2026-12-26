import { rmSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
rmSync('dist',{recursive:true,force:true});
execFileSync('tsc',[],{stdio:'inherit',shell:process.platform==='win32'});
copyFileSync('index.html','dist/index.html');
copyFileSync('src/style.css','dist/style.css');
