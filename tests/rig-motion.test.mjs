import assert from 'node:assert/strict';
import test from 'node:test';
import {BTN, DOOR_OPENING, GROUND, doorsState, drop, pressState, rigLayers, walkState} from '../app/server/rig/motion.mjs';
import {rasterize, renderRigFrames} from '../app/server/rig/raster.mjs';

// CR-007: procedural rig motion for production shots. These checks read the motion states and the rasterized layers.
// Structural validity (a planted foot, a contact, an opening) is checked here; visual quality is checked by viewing frames.
const fps = 30;
const samples = (seconds, step = 1 / fps) => Array.from({length: Math.round(seconds / step) + 1}, (_, i) => i * step);

test('walking keeps one foot on the ground in every frame, with alternating legs',()=>{
  for(const t of samples(4)){
    const s=walkState(t);
    const lowest=Math.max(s.y+drop(s.hipF,s.kfF),s.y+drop(s.hipN,s.kfN));
    assert.ok(Math.abs(lowest-GROUND)<1e-9,`at ${t.toFixed(3)}s the lowest foot is ${lowest.toFixed(3)}, not on the ground`);
    assert.ok(Math.abs(s.hipF+s.hipN)<1e-12,'the legs swing in opposite directions');
  }
});

test('walking changes from one frame to the next, so no frame is a hold',()=>{
  let previous=walkState(0);
  for(const t of samples(4).slice(1)){
    const s=walkState(t);
    assert.notEqual(s.hipF,previous.hipF,`the front hip is still at ${t.toFixed(3)}s`);
    previous=s;
  }
});

test('the press arm reaches the button, the button goes down, and the lamp lights after contact',()=>{
  const at=pressState(1);
  const reach=Math.hypot(at.hand[0]-BTN[0],at.hand[1]-BTN[1]);
  assert.ok(reach<=14,`the hand is ${reach.toFixed(1)} from the button at 1.0s`);
  assert.ok(at.press>.4,'the button is pressed down at 1.0s');
  assert.ok(pressState(1.3).lit>.99,'the lamp is lit after contact');
  assert.ok(pressState(0.2).lit===0,'the lamp is off before the press');
});

test('the press has visible finger movement before contact',()=>{
  const before=pressState(.2).hand,during=pressState(.8).hand;
  assert.ok(Math.hypot(during[0]-before[0],during[1]-before[1])>20,'the hand moves more than 20 units between 0.2 and 0.8 s');
});

test('the doors open monotonically and the doorway is clear at the end',()=>{
  assert.equal(doorsState(0).open,0);
  assert.equal(doorsState(3).open,1);
  let previous=-1;
  for(const t of samples(3)){
    const {open}=doorsState(t);
    assert.ok(open>=previous,`the doors close again at ${t.toFixed(3)}s`);
    previous=open;
  }
  // Only the panels, not the light, decide whether the middle of the opening is covered.
  const layer=rigLayers('doors',3);
  const panels=rasterize(layer.props.filter(p=>p.hgrad),{width:960,height:540});
  const centre=(290*960+480)*4+3;
  assert.equal(panels.rgba[centre],0,'the middle of the opening is clear at 3 s');
  assert.ok(DOOR_OPENING.w>0);
});

test('the rasterizer covers the shape, leaves the outside transparent, and keeps colours straight',()=>{
  const layer=rasterize([{kind:'capsule',a:[10,10],b:[50,10],w:8,color:'#000000'}],{width:960,height:540});
  const at=(x,y)=>layer.rgba[(y*960+x)*4+3];
  assert.equal(at(30,10),255,'the centre of the capsule is opaque');
  assert.equal(at(30,30),0,'a point well outside is transparent');
  const disc=rasterize([{kind:'disc',c:[100,100],r:20,color:'#ff0000'}],{width:960,height:540});
  const i=(100*960+100)*4;
  assert.deepEqual([...disc.rgba.subarray(i,i+4)],[255,0,0,255],'an opaque disc keeps its exact colour');
});

test('the same primitives always rasterize to the same bytes',()=>{
  const prims=[...rigLayers('press',1.1).props,...rigLayers('press',1.1).subject];
  const a=rasterize(prims,{width:480,height:270}),b=rasterize(prims,{width:480,height:270});
  assert.ok(Buffer.from(a.rgba).equals(Buffer.from(b.rgba)));
});

test('a walk clip renders one transparent PNG per frame, and consecutive frames differ',()=>{
  const frames=renderRigFrames('walk',{seconds:1,fps,width:320,height:180});
  assert.equal(frames.length,fps);
  for(const frame of frames)assert.deepEqual([...frame.subarray(0,4)],[0x89,0x50,0x4e,0x47],'each frame is a PNG');
  for(let i=1;i<frames.length;i++)assert.ok(!frames[i].equals(frames[i-1]),`frame ${i} is identical to frame ${i-1}`);
});
