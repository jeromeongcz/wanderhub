/** Cost per accepted image (Adaptive Motion V3 Phase 7). Built on the existing generation estimate: a planning fallback is
 * never presented as a measurement, and no accepted image is invented when none has been accepted. */
import type {estimateGeneration} from './image-generation-v2.ts';

type Estimate=ReturnType<typeof estimateGeneration>;
export type AcceptedImageCost=
  |{status:'none-accepted';attemptsPerAccepted:null;seconds:null;basis:string}
  |{status:'known';attemptsPerAccepted:number;seconds:number|null;basis:string};

export function acceptedImageCost({attempts,accepted,estimate}:{attempts:number;accepted:number;estimate:Pick<Estimate,'perImageSeconds'|'measured'|'sampleCount'>}):AcceptedImageCost{
  if(!Number.isInteger(attempts)||!Number.isInteger(accepted)||attempts<0||accepted<0||accepted>attempts)throw new Error('Attempts and accepted images must be whole numbers with accepted not above attempts.');
  if(accepted===0)return {status:'none-accepted',attemptsPerAccepted:null,seconds:null,basis:'No image has been accepted yet, so no cost per accepted image exists.'};
  const perAccepted=attempts/accepted;
  if(!estimate.measured)return {status:'known',attemptsPerAccepted:perAccepted,seconds:null,
    basis:'Time unknown: no measured generation samples. A planning fallback is not a measurement.'};
  return {status:'known',attemptsPerAccepted:perAccepted,seconds:Math.round(attempts*estimate.perImageSeconds),
    basis:'Measured: '+estimate.sampleCount+' recorded images.'};
}
