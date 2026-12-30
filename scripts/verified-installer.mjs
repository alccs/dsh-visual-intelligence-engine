import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {packageManifest} from './release-assets.mjs';
export const installerSha256=bytes=>createHash('sha256').update(bytes).digest('hex');
export function verifiedInstaller(root,gate,sourceHash,version){
 const pkg=JSON.parse(fs.readFileSync(path.join(root,'package/package.json'),'utf8'));
 if(!gate?.passed||gate.scope!=='local-full'||gate.version!==version||gate.verificationHash!==sourceHash||!gate.installerSha256)throw Error('Matching full verification and installer SHA-256 required; public smoke gates are insufficient');
 const tarball=pkg.name+'-'+version+'.tgz',bytes=fs.readFileSync(path.join(root,'dist',tarball));
 const sha256=installerSha256(bytes);
 if(sha256!==gate.installerSha256)throw Error('Installer differs from fully tested artifact');
 const manifest=packageManifest(bytes);
 if(manifest.version!==version||manifest.name!==pkg.name)throw Error('Installer metadata does not match verified version');
 return {tarball,sha256,bytes};
}
