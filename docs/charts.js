/* Small, dependency-free SVG charts. The plotted data always come from analytics.js. */
function spark(values,negative=false) {
  if (values.length<2) return '';
  const color=negative?'#dc6373':'#0a9d80', id=negative?'fall':'rise';
  const max=Math.max(...values), min=Math.min(...values);
  const path=values.map((v,i)=>`${i?'L':'M'}${i*94/(values.length-1)},${36-32*(v-min)/(max-min||1)}`).join(' ');
  return `<svg viewBox="-2 0 98 46" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
    <stop stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    <path d="${path}V45H0Z" fill="url(#${id})"/><path d="${path}" stroke="${color}" fill="none" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
function ring(stats) {
  const part=(n,c,offset)=>`<circle cx="30" cy="30" r="24" pathLength="100" fill="none" stroke="${c}" stroke-width="7"
      stroke-dasharray="${100*n/stats.count} 100" stroke-dashoffset="${-100*offset/stats.count}"/>`;
  return `<svg viewBox="0 0 60 60" aria-hidden="true"><g transform="rotate(-90 30 30)">
    ${part(stats.count,'#dfe7ec',0)}${part(stats.wins,'#10a284',0)}${part(stats.losses,'#f1838b',stats.wins)}</g></svg>`;
}
function outcomeBars(stats) {
  const max=Math.max(1,stats.grossWin,stats.grossLoss);
  return `<svg viewBox="0 0 100 44" aria-hidden="true">
    <rect y="7" width="100" height="10" rx="4" fill="#eff3f5"/><rect y="26" width="100" height="10" rx="4" fill="#eff3f5"/>
    <rect y="7" width="${100*stats.grossWin/max}" height="10" rx="4" fill="#15a388"/>
    <rect y="26" width="${100*stats.grossLoss/max}" height="10" rx="4" fill="#ef8390"/></svg>`;
}
function drawGraph(container, stats, mode) {
  if (!container || !stats.count) return;
  const width=container.clientWidth, height=container.clientHeight;
  if (!width || !height) return;
  const daily = mode==='daily';
  const values=daily?[...stats.days.values()]:stats.curve;
  const labels=daily?[...stats.days.keys()]:['Start',...stats.rows.map(t=>t.closed)];
  const top=14, bottom=height-33, right=width-16;
  // Round grid intervals to readable multiples, always including the zero baseline.
  const max=Math.max(0,...values), min=Math.min(0,...values);
  const raw=(max-min||100)/4, power=10**Math.floor(Math.log10(raw));
  const interval=Math.max(1,[1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*power>=raw)*power);
  const ceiling=Math.ceil(max/interval)*interval || (min===0?interval:0);
  const floor=Math.floor(min/interval)*interval;
  const tickCount=Math.round((ceiling-floor)/interval);
  const levels=Array.from({length:tickCount+1},(_,i)=>floor+i*interval);
  const left=Math.max(...levels.map(v=>shortMoney(v,false).length))*7.8+15;
  const span=right-left, n=values.length;
  const x=i=>left+span*(daily?(i+.5)/n:i/(n-1));
  const y=v=>bottom-(bottom-top)*(v-floor)/(ceiling-floor);
  const color=stats.net>=0?'#079779':'#d65162';
  const labelCount=Math.min(n,width<480?4:6);
  const ticks=Array.from({length:labelCount},(_,i)=>labelCount===1?0:Math.round((n-1)*i/(labelCount-1)));
  const path=values.map((v,i)=>`${i?'L':'M'}${x(i)} ${y(v)}`).join(' ');
  const stroke=daily?values.map((v,i)=>{
    const w=Math.max(1,Math.min(34,span/n*.66));
    return `<rect x="${x(i)-w/2}" y="${Math.min(y(v),y(0))}" width="${w}" height="${Math.max(1,Math.abs(y(v)-y(0)))}" rx="3" fill="${v>=0?'#20aa8a':'#e47682'}"/>`;
  }).join(''):`<path d="${path}V${bottom}H${left}Z" fill="url(#fill)"/>
    <path d="${path}" fill="none" stroke="${color}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${x(n-1)}" cy="${y(values[n-1])}" r="8" fill="${color}" opacity=".16"/>
    <circle cx="${x(n-1)}" cy="${y(values[n-1])}" r="4.5" fill="${color}" stroke="white" stroke-width="1.4"/>`;
  container.innerHTML=`<svg role="img" aria-label="${daily?'Daily':'Cumulative'} net profit and loss. Total ${money(stats.net)}. Use the arrow keys to inspect values." tabindex="0" viewBox="0 0 ${width} ${height}">
    <defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".19"/><stop offset="1" stop-color="${color}" stop-opacity=".012"/></linearGradient></defs>
    ${levels.map(v=>`<line x1="${left}" x2="${right}" y1="${y(v)}" y2="${y(v)}" stroke="${v===0?'#cdd8df':'#dce4e8'}" stroke-dasharray="${v===0?'0':'4 4'}"/>
    <text x="${left-12}" y="${y(v)+4}" text-anchor="end">${shortMoney(v,false)}</text>`).join('')}
    ${ticks.map((i,k)=>`<text x="${x(i)}" y="${height-5}" text-anchor="${k===labelCount-1&&labelCount>1?'end':k===0&&!daily?'start':'middle'}">${labels[i]==='Start'?'Start':dateLabel(labels[i])}</text>`).join('')}
    ${stroke}<g id="cursor" opacity="0"><line y1="${top}" y2="${bottom}" stroke="#82a99e" stroke-dasharray="3 3"/><circle r="5" fill="${color}" stroke="white" stroke-width="2"/></g>
    </svg><div class="tip" hidden role="status"></div>`;
  const svg=container.querySelector('svg'),cursor=container.querySelector('#cursor'),tip=container.querySelector('.tip');
  let index=n-1;
  function show(i) {
    index=Math.max(0,Math.min(n-1,i));
    cursor.setAttribute('opacity',1);
    cursor.setAttribute('transform',`translate(${x(index)},0)`);
    cursor.querySelector('circle').setAttribute('cy',y(values[index]));
    const label=labels[index];
    tip.hidden=false;
    tip.innerHTML=`<span>${label==='Start'?'Start':dateLabel(label)+(daily?'':' · '+label.slice(11))}</span><strong>${money(values[index])}</strong>${daily?'Daily net P&L':index?'Trade '+index+' of '+(n-1):'Opening P&L'}`;
    tip.style.left=Math.max(0,Math.min(width-tip.offsetWidth,x(index)+(x(index)>width*.55?-tip.offsetWidth-12:12)))+'px';
    tip.style.top=Math.max(0,Math.min(height-tip.offsetHeight-6,y(values[index])-50))+'px';
  }
  function hide(){cursor.setAttribute('opacity',0); tip.hidden=true}
  svg.onpointermove=svg.onpointerdown=e=>{
    const fraction=(e.clientX-svg.getBoundingClientRect().left-left)/span;
    show(daily?Math.floor(fraction*n):Math.round(fraction*(n-1)));
  };
  svg.onpointerleave=svg.onblur=hide;
  svg.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight') {
      e.preventDefault();show(index+(e.key==='ArrowLeft'?-1:1));
    } else if(e.key==='Escape') hide();
  };
}
