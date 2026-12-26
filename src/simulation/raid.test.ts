import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { initial, tick, assign, rates, totalIdle, totalDeployed, availableIdle, launchRaid, canLaunchRaid, raidEstimate, decode, hackCorpse, manufacture, type State } from './game.ts';
import { sites } from './region.ts';

function army(humans=1,horses=0):State {
  const s=initial();
  s.blueprints[0].count=humans;
  s.blueprints[1].count=horses;
  return s;
}

describe('regional raids',()=>{
  it('offers increasing defenses, rewards and trip lengths along valid routes',()=>{
    assert.equal(new Set(sites.map(s=>s.id)).size,sites.length);
    for(let i=0;i<sites.length;i++){
      const s=sites[i];
      assert.deepEqual(s.route.at(-1),[s.x,s.y]);
      assert.ok(s.route.length>1);
      if(i) {
        assert.ok(s.defense>sites[i-1].defense);
        assert.ok(s.corpses>sites[i-1].corpses);
        assert.ok(s.seconds>sites[i-1].seconds);
      }
    }
  });
  it('requires idle undead and enough power; rejects invalid parties',()=>{
    const s=army(2);
    assert.equal(canLaunchRaid(s,'mournfield',[1]),true);
    assert.equal(canLaunchRaid(s,'ashfen',[2]),false);
    assert.equal(launchRaid(s,'mournfield',[3]),s);
    assert.equal(launchRaid(s,'mournfield',[-1]),s);
    assert.equal(launchRaid(s,'mournfield',[.5]),s);
    assert.equal(launchRaid(s,'mournfield',[1,0,0]),s);
    assert.equal(launchRaid(assign(s,0,'excavate',2),'mournfield',[1]).expedition,null);
  });
  it('reserves expedition members without interfering with existing workers',()=>{
    const s=assign(army(3),0,'excavate',1);
    const r=launchRaid(s,'mournfield',[2,0]);
    assert.equal(totalIdle(r),0);
    assert.equal(totalDeployed(r),2);
    assert.equal(availableIdle(r,0),0);
    assert.deepEqual(rates(r),rates(s));
    assert.equal(assign(r,0,'process',1),r);
    assert.equal(launchRaid(r,'mournfield',[1]),r);
    assert.equal(r.blueprints,s.blueprints);
  });
  it('anatomy affects power and fast skeletons reduce round-trip duration',()=>{
    const s=army(2,2);
    const normal=raidEstimate(s,'mournfield',[1,0])!;
    const fast=raidEstimate(s,'mournfield',[0,1])!;
    assert.equal(normal.power,1);
    assert.ok(fast.power>normal.power);
    assert.ok(fast.duration<normal.duration);
    assert.equal(raidEstimate(s,'mournfield',[0,0])!.sufficient,false);
  });
  it('returns the party and deposits corpses exactly once at the arrival boundary',()=>{
    const r=launchRaid(army(),'mournfield',[1]);
    const halfway=tick(r,9);
    assert.equal(halfway.expedition!.remaining,9);
    assert.equal(halfway.corpses,0);
    const returned=tick(halfway,9);
    assert.equal(returned.expedition,null);
    assert.equal(returned.lastRaid,'mournfield');
    assert.equal(totalIdle(returned),1);
    assert.equal(returned.corpses,4);
    assert.equal(tick(returned,100).corpses,4);
  });
  it('keeps overflowing cargo until room is available, without loss or duplication',()=>{
    const s={...army(),corpses:9};
    const finished=tick(launchRaid(s,'mournfield',[1]),18);
    assert.equal(finished.corpses,10);
    assert.equal(finished.raidLoot,3);
    assert.equal(totalIdle(finished),1);
    assert.equal(launchRaid(finished,'mournfield',[1]),finished);
    let next=finished;
    for(let i=0;i<3;i++) next=tick(hackCorpse(next),.25);
    assert.equal(next.corpses,10);
    assert.equal(next.raidLoot,0);
    assert.equal(next.bones,3);
    assert.equal(canLaunchRaid(next,'mournfield',[1]),true);
  });
  it('allows production after arrival within a large elapsed time step',()=>{
    const s=assign(army(2),0,'process',1);
    const r=launchRaid(s,'mournfield',[1]);
    assert.deepEqual(tick(r,20),tick(tick(r,18),2));
    assert.ok(tick(r,20).bones>0);
  });
  it('persists active expeditions and pending cargo, and migrates v4 without changing resources or town',()=>{
    const s={...army(2),bones:9,corpses:9,town:[{x:1,y:1,kind:'graveyard' as const,level:2}]};
    const {expedition,raidLoot,lastRaid,...old}=s;
    const migrated=decode(JSON.stringify({...old,version:4}));
    assert.deepEqual(migrated,s);
    const r=tick(launchRaid(s,'mournfield',[1]),5);
    assert.deepEqual(decode(JSON.stringify(r)),r);
    const finished=tick(r,13);
    assert.deepEqual(decode(JSON.stringify(finished)),finished);
    assert.equal(finished.raidLoot,3);
  });
  it('rejects malformed save expeditions which double-assign workers or fabricate loot',()=>{
    const r=launchRaid(army(),'mournfield',[1]);
    assert.deepEqual(decode(JSON.stringify({...r,expedition:{...r.expedition,party:[2]}})),initial());
    assert.deepEqual(decode(JSON.stringify({...r,raidLoot:10})),initial());
    assert.deepEqual(decode(JSON.stringify({...r,expedition:{...r.expedition,remaining:1000}})),initial());
  });
});
