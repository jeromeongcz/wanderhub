// Stores a draft the way the AI generation path does: internally, without the user's save check. Tests that need a script whose
// speech is longer than its scenes use this, because a user's own Save Draft is refused for such a script.
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';

export function seedDraft(f,projectId,draft){
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  try{
    db.prepare('UPDATE creative_plans SET draft=?,version=version+1 WHERE project_id=?').run(JSON.stringify(draft),projectId);
  }finally{db.close();}
}
