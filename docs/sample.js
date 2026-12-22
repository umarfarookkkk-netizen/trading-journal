// Entirely fictional. These are examples of closed positions, not historical quotes.
// Each line contains day, hour, symbol, side, entry, exit, size, setup, plan and mood.
function sampleTrades() {
  const records = [
    [1,10,'MNQ','Long',22110,22156,2,'Pullback','Followed','Calm'],
    [1,14,'MES','Short',5892,5898,2,'Reversal','Broken','Rushed'],
    [2,11,'MNQ','Long',22020,22062,2,'Breakout','Followed','Focused'],
    [3,10,'MES','Short',5937,5945,2,'Pullback','Followed','Calm'],
    [3,15,'MNQ','Long',22356,22345,2,'Reversal','Broken','Frustrated'],
    [4,10,'MES','Long',5924,5941,2,'Breakout','Followed','Focused'],
    [4,14,'MNQ','Short',22435,22400,2,'Pullback','Followed','Calm'],
    [7,10,'MNQ','Short',22330,22354,2,'Breakout','Broken','Rushed'],
    [7,13,'MES','Long',5960,5966,2,'Reversal','Followed','Calm'],
    [8,10,'MNQ','Long',22515,22568,2,'Pullback','Followed','Focused'],
    [9,11,'MES','Long',5967,5962,2,'Breakout','Followed','Calm'],
    [9,14,'MNQ','Long',22578,22604,2,'Reversal','Broken','Rushed'],
    [10,10,'MNQ','Short',22450,22488,2,'Reversal','Broken','Rushed'],
    [10,14,'MES','Long',5940,5934,2,'Breakout','Broken','Frustrated'],
    [11,11,'MES','Long',5925,5944,2,'Pullback','Followed','Calm'],
    [11,14,'MNQ','Short',22267,22236,2,'Breakout','Followed','Focused'],
    [14,10,'MES','Long',5970,5983,2,'Reversal','Followed','Calm'],
    [14,13,'MNQ','Short',22310,22322,2,'Reversal','Broken','Rushed'],
    [15,11,'MNQ','Long',22451,22498,2,'Breakout','Followed','Calm'],
    [16,10,'MES','Short',5968,5979,2,'Pullback','Followed','Focused'],
    [16,15,'MNQ','Short',22416,22402,2,'Reversal','Followed','Calm'],
    [17,10,'MNQ','Short',22549,22486,2,'Pullback','Followed','Focused'],
    [18,11,'MES','Long',5986,5999,2,'Breakout','Followed','Calm'],
    [18,15,'MNQ','Short',22450,22476,2,'Reversal','Broken','Frustrated'],
    [21,10,'MNQ','Long',22414,22445,2,'Pullback','Followed','Focused'],
    [21,14,'MES','Short',5990,5973,2,'Breakout','Followed','Calm'],
  ];
  const pad=n=>String(n).padStart(2,'0');
  return records.map(([d,h,symbol,side,entry,exit,qty,strategy,plan,mood],i)=>({
    id:'demo-'+pad(i+1),closed:'2026-12-'+pad(d)+'T'+pad(h)+':'+pad((i*7+6)%60),
    symbol,side,qty,entry,exit,fees:4,point:symbol==='MES'?5:2,risk:100,
    strategy,plan,mood,notes:plan==='Broken' ? 'Entered before my planned confirmation.' :
      (i%2?'Waited for confirmation and recorded the exit.':'Kept the size and exit rules in my plan.'),image:''
  }));
}
if (typeof module !== 'undefined') module.exports = sampleTrades;
