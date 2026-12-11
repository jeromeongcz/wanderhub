// The eleven V3 benchmark scenarios. Deterministic descriptions only: no model has rendered any of them.
const c=(id,name,fields)=>({id,name,fields});
export const cast={
  mateo:c('mateo','Mateo',{Age:'early 30s','Facial characteristics':'square jaw, deep-set brown eyes, straight thick eyebrows, short stubble',Hair:'short black hair, side part',Clothing:'faded blue work shirt, brown trousers'}),
  mara:c('mara','Mara',{Age:'late 20s','Facial characteristics':'round face, wide hazel eyes, thin arched eyebrows, small nose',Hair:'long auburn braid',Clothing:'mustard cardigan, grey skirt'}),
  daniel:c('daniel','Daniel',{Age:'late 50s','Facial characteristics':'long face, hooded grey eyes, bushy white eyebrows, white beard',Hair:'thinning white hair',Clothing:'olive raincoat, flat cap'}),
};
const s=(at,state,change='unknown',more={})=>({at,state,change,...more});
const one=['mateo'],three=['mateo','mara','daniel'];
export const scenarios=[
  {id:'portrait',name:'Character portrait',evaluate:'Facial clarity and identity',characters:one,framing:'Close-up portrait',seconds:3,
    states:[s(0,'Mateo faces the camera, calm, eyes open, mouth closed')]},
  {id:'full-body',name:'Full-body character',evaluate:'Appearance and anatomy',characters:one,framing:'Full-body shot',seconds:3,
    states:[s(0,'Mateo stands facing the camera with both arms at his sides, head to boots in frame')]},
  {id:'expression',name:'Character expression change',evaluate:'Facial identity preservation',characters:one,framing:'Medium close-up',seconds:4,
    states:[s(0,'Mateo looks ahead with a neutral face'),s(2,'Mateo looks ahead smiling, cheeks raised, teeth showing','subtle')]},
  {id:'two-talking',name:'Two characters talking',evaluate:'Distinct identities',characters:['mateo','mara'],framing:'Medium two-shot',seconds:4,
    states:[s(0,'Mateo on the left speaks with one hand raised, Mara on the right listens')]},
  {id:'three-interacting',name:'Three characters interacting',evaluate:'Placement and action assignment',characters:three,framing:'Medium wide shot',seconds:4,
    states:[s(0,'Mateo left foreground faces the closed door, Mara sits at the centre, Daniel stands right background holding a flashlight'),
      s(2,'Mateo left foreground grips the door handle, Mara sits at the centre, Daniel stands right background holding a flashlight','structural')]},
  {id:'protagonist-extras',name:'Protagonist among extras',evaluate:'Primary character consistency',characters:one,framing:'Medium wide shot',seconds:3,
    states:[s(0,'Mateo walks through a market among five unnamed shoppers')]},
  {id:'crowd',name:'Large crowd',evaluate:'Composition and group continuity',characters:[],framing:'Wide establishing shot',seconds:4,
    states:[s(0,'A crowd of about forty people fills the square, facing the town hall'),s(2,'The same crowd raises lanterns above their heads','structural')]},
  {id:'walking',name:'Character walking',evaluate:'Visible body progression',characters:one,framing:'Full-body side view',seconds:6,
    states:[s(0,'Mateo at the left edge, left foot forward, right foot behind'),s(2,'Mateo at the centre, feet passing, weight on the right foot','structural'),s(4,'Mateo at the right edge, right foot forward','structural')]},
  {id:'sitting',name:'Character sitting down',evaluate:'Distinct physical states',characters:one,framing:'Full-body shot',seconds:6,
    states:[s(0,'Mateo stands in front of a chair'),s(2,'Mateo halfway down, knees bent, one hand on the armrest','structural'),s(4,'Mateo sits upright in the chair, hands on knees','structural')]},
  {id:'door',name:'Character opening a door',evaluate:'Body and object interaction',characters:one,framing:'Medium wide shot',seconds:6,
    states:[s(0,'Mateo beside a closed door, right hand reaching toward the handle'),s(2,'Mateo grips the handle, right elbow bent, weight back, door partly open','structural'),s(4,'Door fully open, Mateo steps through the doorway','structural')]},
  {id:'perspective',name:'Camera perspective change',evaluate:'Composition independence',characters:one,framing:'Full-body side view',seconds:4,
    states:[s(0,'Mateo stands on the road, seen from the side'),s(2,'Mateo stands on the road, seen from high above','new-composition',{framing:'High overhead view'})]},
];
