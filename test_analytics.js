// Optional JavaScript checks. Run with Node.js 18+ using node --test test_analytics.js.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {pnl, summarize, breakdown} = require('./docs/analytics');
const example = {id:'01',closed:'2026-12-22T09:30',side:'Long',entry:100,exit:105,qty:2,point:10,fees:4,risk:50};
const examples = require('./docs/sample')();
test('Long and short use opposite moves but always subtract fees',()=>{
  assert.equal(pnl(example),9600);
  assert.equal(pnl({...example,side:'Short'}),-10400);
  assert.equal(pnl({...example,side:'Short',exit:95}),9600);
  assert.equal(summarize([example]).meanR,1.92);
});
test('Fractional points and decimal prices',()=>{
  assert.equal(pnl({...example,entry:1.1,exit:1.3,fees:1.01,point:10}),299);
  assert.equal(pnl({...example,entry:1.001,exit:1,qty:1,point:5,fees:0}),-1);
});
test('Flat positions count towards total, and missing risk stays out of average R',()=>{
  const s=summarize([example,{...example,id:'02',exit:100.2,risk:null}]);
  assert.equal(s.flat,1);
  assert.equal(s.winRate,50);
  assert.equal(s.factor,null);
  assert.equal(s.meanR,1.92);
});
test('Empty selection produces no ratios',()=>{
  const s=summarize([]);
  assert.deepEqual([s.net,s.maxDD,s.winRate,s.factor,s.meanR],[0,0,null,null,null]);
});
test('Chronological drawdown starts at zero, regardless of input order',()=>{
  const rows=[-60,100,-20,-60,100].map((n,i)=>({...example,id:String(i),entry:100,exit:100+n,qty:1,point:1,fees:0}));
  const s=summarize(rows.reverse());
  assert.deepEqual(s.curve,[0,-6000,4000,2000,-4000,6000]);
  assert.equal(s.maxDD,8000);
  assert.equal(s.days.get('2026-12-22'),6000);
});
test('The 26 sample records agree with the demo totals',()=>{
  const s=summarize(examples);
  assert.deepEqual([s.count,s.wins,s.losses,s.net,s.fees,s.maxDD],[26,16,10,149400,10400,22000]);
  assert.equal(s.factor.toFixed(2),'2.77');
  assert.equal(s.days.get('2026-12-10'),-22000);
  assert.deepEqual(breakdown(examples,'plan').map(g=>[g.label,g.count,g.net]),
    [['Followed',18,198600],['Broken',8,-49200]]);
});
