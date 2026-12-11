// Adaptive Motion V3 Phase 7: planned states must present at both export rates, and cost per accepted image must be honest.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {visualStateTimingProblem,creativeExportRates} from '../app/shared/visual-state-timing.ts';
import {estimateGeneration} from '../app/shared/image-generation-v2.ts';
import {acceptedImageCost} from '../app/shared/production-cost.ts';
import {scenarios} from '../benchmarks/visual-quality-v3/scenarios.mjs';

test('every benchmark state sequence presents at both 24 and 30 fps (offline timing check, not a rendered export)',()=>{
  for(const s of scenarios){
    if(s.states.length<2)continue;
    const times=s.states.map(x=>x.at);
    const problem=visualStateTimingProblem(times,0,s.seconds,creativeExportRates);
    assert.equal(problem,null,s.id+': '+problem);
  }
});

test('a state that lands on the same presentation frame as the next one is refused at 24 fps',()=>{
  // 1.001s and 1.002s both fall in the same 24 fps presentation frame, so the first has no screen time of its own.
  const problem=visualStateTimingProblem([0,1.001,1.002],0,3,creativeExportRates);
  assert.match(problem,/Visual state 2 at 1.001s has no presentation frame/);
});

test('cost per accepted image is unknown without measurements, and never invented when nothing is accepted',()=>{
  const fallback=estimateGeneration([],4);
  const none=acceptedImageCost({attempts:3,accepted:0,estimate:fallback});
  assert.equal(none.status,'none-accepted');assert.equal(none.seconds,null);
  const unmeasured=acceptedImageCost({attempts:4,accepted:2,estimate:fallback});
  assert.equal(unmeasured.attemptsPerAccepted,2);assert.equal(unmeasured.seconds,null);
  assert.match(unmeasured.basis,/not a measurement/);
  const measured=acceptedImageCost({attempts:4,accepted:2,estimate:{perImageSeconds:30,measured:true,sampleCount:5}});
  assert.equal(measured.seconds,120);assert.match(measured.basis,/Measured: 5/);
  assert.throws(()=>acceptedImageCost({attempts:1,accepted:2,estimate:fallback}),/not above attempts/);
});
