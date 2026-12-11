// Synthetic planning data only; no generated images or provider responses.
import {newSequence} from '../../app/shared/sequences.ts';
export function walkingFixture({poses=['0s - Mateo prepares to walk','5s - Mateo arrives at elevator'],visible=true}={}){
 const sequence={...newSequence(6),id:'walk-composition',kind:'background',fullFrame:true,method:'frames',poses,
  visualStateIds:poses.map((_,i)=>'walk-state-'+i),stateDirections:poses.map((_,i)=>({stateId:'walk-state-'+i,visibleSubjectIds:visible?['mateo','tower']:['tower']}))};
 const intent={id:'walk',subjectId:'mateo',type:'locomotion',visible:'Mateo walks continuously toward the elevator',start:0,end:6,importance:'required',actionIds:[],sequenceIds:[sequence.id]};
 return {sequence,intent};
}
export function planningFixture(){
 const project={title:'Synthetic motion audit',kind:'Original short story',format:'16:9',premise:'A worker leaves the office'};
 const scene={title:'After work',seconds:6,beat:'The worker approaches the elevator',narration:'',dialogue:[],characters:['Mateo'],environment:'Tower',sourceIds:[]};
 const draft={title:project.title,storyArc:scene.beat,characters:[{name:'Mateo',description:'An office worker',identity:{id:'mateo',fields:{}}}],environments:[{name:'Tower',description:'An office building',identity:{id:'tower',fields:{}}}],props:[],artDirection:{fields:{}},scenes:[scene]};
 return {project,scene,draft};
}
