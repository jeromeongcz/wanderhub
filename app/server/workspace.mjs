import {resolve} from 'node:path';

/**
 * The data directory for this checkout. WanderHub uses its own `workspace` folder inside the repository.
 * Another workspace is used only when WANDERER_DATA_DIR names it explicitly. Nothing is discovered automatically,
 * so starting this app can never open or migrate another app's database.
 */
export function resolveWorkspace(root,value){
  if(value===undefined||value===null||String(value).trim()==='')return resolve(root,'workspace');
  return resolve(root,String(value).trim());
}
