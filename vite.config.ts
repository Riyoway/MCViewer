import { defineConfig,loadEnv } from 'vite';
import { cp,copyFile,readdir,readFile,writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { externalAssetUrl,checkAppOutput,publishedAssetUrl } from './scripts/hosting';

async function shellFiles(directory:string,prefix=''):Promise<string[]>{
  const files:string[]=[];
  for(const entry of await readdir(directory,{withFileTypes:true})){
    const path=prefix+entry.name;
    if(entry.isDirectory())files.push(...await shellFiles(resolve(directory,entry.name),path+'/'));
    else if(entry.isFile()&&path!=='sw.js')files.push(path);
  }
  return files.sort();
}

export default defineConfig(({mode,command})=>{
  const requested=loadEnv(mode,process.cwd(),'VITE_').VITE_ASSET_BASE_URL;
  const external=externalAssetUrl(requested||publishedAssetUrl,true)!;
  return {
    // Never copy ignored, multi-GB asset workspaces into a deployment.
    publicDir:command==='serve'?'public':false,
    define:{'import.meta.env.VITE_ASSET_BASE_URL':JSON.stringify(external)},
    optimizeDeps:{entries:['index.html']},
    server:{watch:{ignored:['**/asset-sources/**','**/.cache/**','**/public/generated/**']}},
    plugins:[{
      name:'viewer-menu-assets',
      async writeBundle(options){
        const output=resolve(options.dir??'dist');
        await cp(resolve('public/menu'),resolve(output,'menu'),{recursive:true});
        await copyFile(resolve('public/favicon.svg'),resolve(output,'favicon.svg'));
        await copyFile(resolve('public/og-image.png'),resolve(output,'og-image.png'));
        await copyFile(resolve('public/manifest.webmanifest'),resolve(output,'manifest.webmanifest'));
        await cp(resolve('public/icons'),resolve(output,'icons'),{recursive:true});
        const files=await shellFiles(output);
        const source=await readFile('public/sw.js','utf8');
        const hash=createHash('sha256').update(source).update(external);
        for(const file of files)hash.update(file).update(await readFile(resolve(output,file)));
        const config={files,assetBase:external+'/',version:hash.digest('hex').slice(0,20)};
        await writeFile(resolve(output,'sw.js'),source.replace('/* offline build */ null',JSON.stringify(config)));
        // Keep /index.html and /menu/credits.html addressable by the offline cache.
        await writeFile(resolve(output,'_redirects'),'/ /index.html 200\n');
        const size=await checkAppOutput(output);
        console.log(`App output: ${(size.bytes/1024**2).toFixed(2)} MiB, ${size.files} files.`);
      },
    }],
  };
});
