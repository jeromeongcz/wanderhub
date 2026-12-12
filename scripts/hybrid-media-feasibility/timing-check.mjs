import {keyframeSeconds} from '../../app/shared/keyframe-time.ts';
import {visualStateFrame} from '../../app/shared/visual-state-timing.ts';
import {actionStateAtFrame} from '../../app/shared/action-playback.ts';
const seq={start:0.1,end:4.1,poses:['a','b','c','d'],fullFrame:true};
for (const fps of [24,30]) {
  const t=keyframeSeconds(seq,4,1,fps,true), raw=keyframeSeconds(seq,4,1,fps,false);
  console.log(JSON.stringify({fps,shownLabel:t,unalignedTime:raw,frameByCeil:visualStateFrame(raw,fps),frameOfShownLabel:visualStateFrame(t,fps),ceilOfRaw:Math.ceil(raw*fps)}));
}
