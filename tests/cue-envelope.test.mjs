import assert from 'node:assert/strict';
import test from 'node:test';
import {cueEnvelopeGain,cueFadeFilters} from '../app/shared/cue-envelope.ts';

test('source-clock cue envelope remains stable through clip offsets and trim',()=>{
  const fade={start:.25,end:1.25,fadeIn:.2,fadeOut:.3};
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
  near(cueEnvelopeGain(undefined,.5),1);
  near(cueEnvelopeGain(fade,.25),0);
  near(cueEnvelopeGain(fade,.35),.5);
  near(cueEnvelopeGain(fade,.7),1);
  near(cueEnvelopeGain(fade,1.1),.5);
  near(cueEnvelopeGain(fade,1.25),0);
  assert.deepEqual(cueFadeFilters(fade),['afade=t=in:st=0.250000:d=0.200000:curve=tri','afade=t=out:st=0.950000:d=0.300000:curve=tri']);
  assert.throws(()=>cueFadeFilters({...fade,fadeIn:1}),/Invalid/);
});
