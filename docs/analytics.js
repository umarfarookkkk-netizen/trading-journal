/* The same functions feed the form preview, charts, log and CSV.
   Money is added in whole cents (or paise). Price inputs support 6 decimals. */
const Analytics = (() => {
  const cents = n => Math.round(Number(n) * 100);

  // Convert the input to millionths first to avoid floating point subtraction.
  function pnl(t) {
    const millionths = n => BigInt(Math.round(Number(n) * 1000000));
    const move = millionths(t.exit) - millionths(t.entry);
    const sign = t.side === 'Long' ? 1n : -1n;
    const scaled = move * millionths(t.point) * BigInt(t.qty) * sign;
    // Scale 10^12 to cents, rounding half away from zero.
    const abs = scaled < 0n ? -scaled : scaled;
    const gross = Number((abs + 5000000000n) / 10000000000n);
    return (scaled < 0n ? -gross : gross) - cents(t.fees);
  }

  function byClose(a,b) {
    return a.closed.localeCompare(b.closed) || a.id.localeCompare(b.id);
  }

  function summarize(trades) {
    const rows = [...trades].sort(byClose);
    let net=0, high=0, maxDD=0, wins=0, losses=0, grossWin=0, grossLoss=0, fees=0;
    let sumR=0, withRisk=0;
    const curve=[0], drawdowns=[0], days=new Map();
    for (const t of rows) {
      const n = pnl(t);
      net += n;
      fees += cents(t.fees);
      if (n>0) { wins++; grossWin+=n; }
      if (n<0) { losses++; grossLoss-=n; }
      if (t.risk>0) { sumR += n/cents(t.risk); withRisk++; }
      high = Math.max(high,net);
      maxDD = Math.max(maxDD,high-net);
      curve.push(net);
      drawdowns.push(net-high);
      const date=t.closed.slice(0,10);
      days.set(date,(days.get(date) || 0)+n);
    }
    const count = rows.length;
    return {rows,count,net,fees,wins,losses,flat:count-wins-losses,grossWin,grossLoss,
      winRate: count ? 100*wins/count : null, factor:grossLoss ? grossWin/grossLoss : null,
      mean: count ? net/count : null, meanR: withRisk ? sumR/withRisk : null,withRisk,
      curve,drawdowns,maxDD,days};
  }

  function breakdown(rows,field) {
    const groups = new Map();
    for (const t of rows) {
      const key = t[field] || 'Unspecified';
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(t);
    }
    return [...groups].map(([label,items]) => ({label,...summarize(items)}))
      .sort((a,b) => b.net-a.net);
  }
  return {cents,pnl,byClose,summarize,breakdown};
})();
if (typeof module !== 'undefined') module.exports = Analytics;
