import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { elapsedSeconds } from './time.ts';
describe('simulation time',()=>{
 for(const [ms,seconds] of [[0,0],[500,0.5],[1000,1],[2500,2.5]]) it('converts '+ms+' milliseconds',()=>assert.equal(elapsedSeconds(ms),seconds));
 for(const ms of [-1,NaN,Infinity,-Infinity]) it('rejects '+ms,()=>assert.throws(()=>elapsedSeconds(ms),RangeError));
});
