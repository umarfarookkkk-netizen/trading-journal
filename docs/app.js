'use strict';
const $=q=>document.querySelector(q);
const $$=q=>[...document.querySelectorAll(q)];
const {pnl, summarize, breakdown, cents}=Analytics;
const paths={
  overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  log:'M6 3h13a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z M8 3v18 M12 8h4 M12 12h4',
  insights:'M4 20V10m6 10V4m6 16v-8m5 8H2',
  book:'M4 5h13a3 3 0 0 1 3 3v11H6a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2l11-2v3M15 10h6v5h-6a2.5 2.5 0 0 1 0-5Z',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z M7 3v4m10-4v4M3 10h18',
  filter:'M3 7h4m4 0h10M3 17h9m4 0h5M7 5h4v4H7z M12 15h4v4h-4z',
  plus:'M12 5v14M5 12h14',x:'M6 6l12 12M18 6 6 18',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.83q-1 .5-1 2M12 17h.01',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.2',
  long:'M6 18 18 6M6 6h12v12',short:'M6 6l12 12M6 18h12V6',
  image:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 17l5-5 4 4 4-6 5 6M9.5 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  edit:'M15 5 19 9M4 20l4-1L21 6l-4-4L4 15Z',
  download:'M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5',
};
function icon(key,size=18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}
$$('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon,e.id==='help'?21:18));

const state={key:'sample',period:'',instrument:'',rows:[],mode:'cumulative',query:'',side:'',result:'',strategy:'',page:'overview'};
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const tone=v=>v>0?'positive':v<0?'negative':'';
const currency=()=>state.key==='INR'?'INR':'USD';
const unit=()=>currency()==='INR'?'₹':'$';
const money=(n,positiveSign=false)=>n==null?'—':(n<0?'−':positiveSign&&n>0?'+':'')+unit()+
    (Math.abs(n)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
function shortMoney(n,compact=true) {
  const v=Math.abs(n)/100;
  const number=compact&&v>=1000?Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(v):
    v.toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2});
  return (n<0?'−':'')+unit()+number;
}
const rate=v=>v==null?'—':v.toFixed(1)+'%';
const ratio=v=>v==null?'—':v.toFixed(2);
const rValue=t=>t.risk?ratio(pnl(t)/cents(t.risk))+'R':'—';
const dateLabel=(str,full=false)=>new Date(str.slice(0,10)+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',...(full?{year:'numeric'}:{})});
const monthName=str=>new Date(str+'-01T12:00').toLocaleDateString('en-US',{month:'long',year:'numeric'});
const currentTime=()=>{
  const d=new Date();
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
};
const unique=values=>[...new Set(values)].sort();
const option=(value,text=value)=>`<option value="${esc(value)}">${esc(text)}</option>`;
const isSample=()=>state.key==='sample';
const description=()=>isSample()?'Sample journal · USD':'My journal · '+currency();
const form=$('#tradeForm');
let editing=null, imageData='', timer, observer, loading=0, memoryOnly=false;
const memory={sample:sampleTrades(),INR:[],USD:[]};

function notify(message) {
  clearTimeout(timer);$('#toast').hidden=false;$('#toast').textContent=message;
  timer=setTimeout(()=>$('#toast').hidden=true,3200);
}
function resetFilters(){
  Object.assign(state,{query:'',side:'',result:'',strategy:''});
}
function options() {
  const symbols=unique(state.rows.map(t=>t.symbol));
  const months=unique(state.rows.map(t=>t.closed.slice(0,7))).reverse();
  if(!months.length) months.push(currentTime().slice(0,7));
  if(!symbols.includes(state.instrument)) state.instrument='';
  if(!state.period||(state.period!=='all'&&!months.includes(state.period))) state.period=months[0];
  $('#instrument').innerHTML=option('','All symbols')+symbols.map(s=>option(s)).join('');
  $('#instrument').value=state.instrument;
  $('#period').innerHTML=months.map(m=>option(m,monthName(m))).join('')+option('all','All time');
  $('#period').value=state.period;
  $('#setups').innerHTML=unique(['Breakout','Pullback','Reversal',...state.rows.map(t=>t.strategy)]).map(s=>option(s)).join('');
}
function selected(){
  return state.rows.filter(t=>(state.period==='all'||t.closed.startsWith(state.period))&&(!state.instrument||t.symbol===state.instrument));
}
function logRows(){
  const search=state.query.toLowerCase().trim();
  return selected().filter(t=>(!state.side||t.side===state.side)&&(!state.strategy||t.strategy===state.strategy)
    &&(!state.result||String(Math.sign(pnl(t)))===state.result)
    &&[t.symbol,t.strategy,t.mood,t.plan,t.notes,t.closed].some(s=>s.toLowerCase().includes(search)));
}
function render(){
  if(observer) observer.disconnect();
  options();
  const page=state.page;
  const title={overview:'Performance overview',log:'Trade log',insights:'Insights'}[page];
  const stats=summarize(selected());
  $('#heading').textContent=title;
  document.title='Trade Journal | '+title;
  $$('nav a').forEach(a=>{
    if(a.hash==='#'+page)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  $('#subtitle').textContent=`${stats.count} closed trade${stats.count===1?'':'s'} · ${currency()} · ${isSample()?'Sample data':'My journal'}`;
  $('#restore').hidden=!isSample();
  $('#footnote').textContent=(isSample()?'Sample trades are fictional. ':'')+(memoryOnly?'Temporary session only':JournalStore.label)+'.';
  const root=$('#content');
  if(!stats.count&&page!=='log'){
    root.innerHTML=`<div class="panel empty">${icon('book',34)}<h2>${state.rows.length?'No trades in this selection':'Your journal is ready'}</h2>
      <p>${state.rows.length?'Choose another symbol or month.':'Log a closed trade to see its result after fees and start your performance history.'}</p>
      <button class="primary" id="emptyAction">${state.rows.length?'Clear filters':'Log first trade'}</button></div>`;
    $('#emptyAction').onclick=()=>{
      if(state.rows.length){state.instrument='';state.period='all';render()}else editTrade();
    };
  }else if(page==='overview') overview(root,stats);
  else if(page==='log') tradeLog(root);
  else insights(root,stats);
}
function metric(label,value,note,graphic='',color='',type=''){
  return `<article class="metric panel"><div class="metric-top">${label}<button aria-label="Explain ${label}" data-explain="${label}">${icon('info',15)}</button></div>
    <div class="value ${color}">${value}</div><p class="metric-note">${note}</p>
    <div class="tiny ${type}" aria-hidden="true">${value.length<=10?graphic:''}</div></article>`;
}
function overview(root,s) {
  root.innerHTML=`<div class="metrics">
    ${metric('Net P&L',money(s.net),`After ${money(s.fees)} in fees`,spark(s.curve,s.net<0),tone(s.net))}
    ${metric('Win rate',rate(s.winRate),`${s.wins}W &nbsp; ${s.losses}L &nbsp; ${s.flat} flat`,ring(s),'','donut')}
    ${metric('Profit factor',ratio(s.factor),s.losses?'Wins ÷ losses by value':'No losing trades',outcomeBars(s))}
    ${metric('Max drawdown',money(-s.maxDD),'Peak to trough',spark(s.drawdowns,true),tone(-s.maxDD))}
    </div><div class="visuals">
    <section class="panel chart-panel"><div class="panel-title"><h2>Net P&L</h2>
      <div class="switch"><button data-mode="cumulative">Cumulative</button><button data-mode="daily">Daily</button></div></div>
      <div id="graph"></div></section>
    ${state.period==='all'?monthly(s.rows):calendar(s)}</div>
    <section class="log-panel panel"><div class="panel-title"><h2>Recent trades</h2><button class="text-btn" id="showAll">View trade log</button></div>${tradeTable(s.rows.slice(-5).reverse())}</section>`;
  function refreshGraph(){
    $$('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode)));
    drawGraph($('#graph'),s,state.mode);
  }
  $$('[data-mode]').forEach(b=>b.onclick=()=>{state.mode=b.dataset.mode;refreshGraph()});
  observer=new ResizeObserver(refreshGraph);
  observer.observe($('#graph'));refreshGraph();
  $('#showAll').onclick=()=>{resetFilters();location.hash='log'};
  $$('[data-day]').forEach(b=>b.onclick=()=>{
    const day=b.dataset.day;
    showInfo(dateLabel(day,true)+' · '+money(s.days.get(day)),tradeTable(s.rows.filter(t=>t.closed.startsWith(day)).reverse()));
  });
}
function calendar(s){
  const [year,month]=state.period.split('-').map(Number);
  const first=(new Date(year,month-1,1).getDay()+6)%7;
  const count=new Date(year,month,0).getDate();
  const largest=Math.max(1,...[...s.days.values()].map(Math.abs));
  let cells=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day=>`<div class="weekday">${day}</div>`).join('')+'<div></div>'.repeat(first);
  for(let i=1;i<=count;i++) {
    const day=state.period+'-'+String(i).padStart(2,'0'), value=s.days.get(day);
    const strength=Math.abs(value)/largest>.65?(value>0?'big-win':'big-loss'):'';
    const display=shortMoney(value??0);
    cells+=value==null?`<div class="day">${i}</div>`:
      `<button class="day ${tone(value)} ${strength}" title="${dateLabel(day)} · ${money(value)}" data-day="${day}" aria-label="View trades for ${dateLabel(day)}, ${money(value)}">${i}<strong>${display.length>6?shortMoney(Math.round(value/100)*100):display}</strong></button>`;
  }
  return `<section class="panel calendar"><div class="panel-title"><h2>P&L calendar</h2><span>${s.days.size} trading day${s.days.size===1?'':'s'}</span></div><div class="days">${cells}</div></section>`;
}
function monthly(rows){
  const months=unique(rows.map(t=>t.closed.slice(0,7))).reverse();
  return `<section class="panel group-panel"><div class="panel-title"><h2>Monthly results</h2></div>
    <div class="table-wrap" style="max-height:290px"><table><thead><tr><th>Month</th><th class="num">Trades</th><th class="num">Net P&L</th></tr></thead>
    <tbody>${months.map(m=>{
      const s=summarize(rows.filter(t=>t.closed.startsWith(m)));
      return `<tr><td><button data-month="${m}" class="text-btn">${monthName(m)}</button></td><td class="num">${s.count}</td><td class="num strong ${tone(s.net)}">${money(s.net)}</td></tr>`;
    }).join('')}</tbody></table></div></section>`;
}

function tradeTable(rows) {
  if(!rows.length) return `<div class="empty">${icon('log',30)}<h3>No matching trades</h3><p>Log a trade or change your filters to see results here.</p></div>`;
  return `<div class="table-wrap"><table class="trades">
    <thead><tr><th>Closed</th><th>Symbol</th><th>Side</th><th class="optional">Strategy</th><th class="optional num">Contracts</th>
      <th class="optional num">Entry</th><th class="optional num">Exit</th><th class="optional num">Return</th><th class="num">Net P&L</th><th class="optional"></th></tr></thead>
    <tbody>${rows.map(t=>{
      const n=pnl(t),long=t.side==='Long';
      return `<tr data-edit="${esc(t.id)}"><td>${dateLabel(t.closed,state.period==='all')}<span class="cell-note">${t.closed.slice(11)}</span></td>
        <td><button class="symbol-link" aria-label="Open ${esc(t.symbol)} trade from ${esc(t.closed)}">${esc(t.symbol)}${t.image?icon('image',14):''}</button></td>
        <td><span class="pill ${long?'up':'down'}">${icon(long?'long':'short',14)}${t.side}</span></td>
        <td class="optional">${esc(t.strategy)}</td><td class="optional num">${t.qty}</td><td class="optional num">${t.entry}</td><td class="optional num">${t.exit}</td>
        <td class="optional num">${rValue(t)}</td><td class="num strong ${tone(n)}">${money(n,true)}</td><td class="optional td-edit">${icon('edit',15)}</td></tr>`;
    }).join('')}</tbody></table></div>`;
}
function tradeLog(root) {
  const strategies=unique(selected().map(t=>t.strategy));
  if(!strategies.includes(state.strategy))state.strategy='';
  root.innerHTML=`<section class="panel log-panel"><div class="panel-title"><h2 id="logCount">Trades</h2>
     <button class="text-btn" id="download">${icon('download',16)}Export CSV</button></div>
     <div class="filters"><input type="search" aria-label="Search trades" id="query" placeholder="Search symbol, notes or mindset…">
     <select id="strategy" aria-label="Strategy"><option value="">All strategies</option>${strategies.map(s=>option(s)).join('')}</select>
     <select id="side" aria-label="Direction"><option value="">Both sides</option><option>Long</option><option>Short</option></select>
     <select id="result" aria-label="Outcome"><option value="">All results</option><option value="1">Wins</option><option value="-1">Losses</option><option value="0">Flat</option></select>
     <button class="text-btn" id="clear">Clear filters</button></div><div id="logTable"></div></section>`;
  function update() {
    const stats=summarize(logRows());
    $('#logTable').innerHTML=tradeTable(stats.rows.reverse());
    $('#logCount').textContent=`${stats.count} trade${stats.count===1?'':'s'} · ${money(stats.net,true)}`;
    $('#download').disabled=!stats.count;
  }
  for(const key of ['query','side','result','strategy']) {
    const input=$('#'+key);input.value=state[key];
    input.oninput=()=>{state[key]=input.value;update()};
  }
  $('#clear').onclick=()=>{resetFilters();state.period='all';state.instrument='';render()};
  $('#download').onclick=()=>exportCsv(logRows());update();
}
function exportCsv(rows) {
  const keys=['closed','symbol','side','qty','entry','exit','point','fees','risk','strategy','plan','mood','notes'];
  const data=[['journal','currency',...keys,'net_pnl','r_multiple'],...[...rows].sort(Analytics.byClose).map(t=>[
    isSample()?'Sample':'Personal',currency(),...keys.map(k=>t[k]),pnl(t)/100,t.risk?(pnl(t)/cents(t.risk)).toFixed(4):''
  ])];
  function quote(value){
    let text=String(value??'');
    if(typeof value==='string'&&/^\s*[=+@-]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  }
  const csv=data.map(r=>r.map(quote).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8;'}));
  const a=document.createElement('a');
  a.href=url;a.download=`trades-${state.key}-${state.period}.csv`;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function groupTable(rows,field,title){
  return `<section class="panel group-panel"><div class="panel-title"><h2>${title}</h2></div>
    <div class="table-wrap"><table><thead><tr><th>Group</th><th class="num">Trades</th><th class="num">Win rate</th><th class="num">Avg. P&L</th><th class="num">Net P&L</th></tr></thead>
    <tbody>${breakdown(rows,field).map(g=>`<tr><td class="strong">${esc(g.label)}</td><td class="num">${g.count}</td><td class="num">${rate(g.winRate)}</td>
    <td class="num">${money(g.mean,true)}</td><td class="num strong ${tone(g.net)}">${money(g.net,true)}</td></tr>`).join('')}</tbody>
    </table></div></section>`;
}
function insights(root,s) {
  const rated=s.rows.filter(t=>t.plan!=='Unrated'), followed=rated.filter(t=>t.plan==='Followed').length;
  const best=Math.max(...s.days.values());
  root.innerHTML=`<div class="metrics">
    ${metric('Average P&L',money(s.mean,true),'Per closed trade','',tone(s.mean))}
    ${metric('Plan adherence',rate(rated.length?100*followed/rated.length:null),`${followed} of ${rated.length} rated trades`)}
    ${metric('Average R',s.meanR==null?'—':ratio(s.meanR)+'R',`${s.withRisk} with planned risk`)}
    ${metric('Best day',money(best,true),dateLabel([...s.days].find(d=>d[1]===best)[0],true),'',tone(best))}
  </div>
  <div class="insights">${groupTable(s.rows,'plan','Trading plan')}${groupTable(s.rows,'strategy','Strategy')}
    ${groupTable(s.rows,'mood','Mindset')}${groupTable(s.rows,'side','Direction')}
  </div>
  <p class="muted" style="margin:18px 2px">Compare averages alongside trade counts. Differences in these trades alone cannot establish why a result occurred.</p>`;
}
const explanations={
  'Net P&L':'For a long trade, subtract the entry price from the exit. For a short trade, subtract the exit from the entry. Multiply the difference by contracts and cash value per point, then subtract the total fees once.',
  'Win rate':'Count trades with a positive net result and divide by all closed trades. Flat trades stay in the denominator. W means wins and L means losses.',
  'Profit factor':'Divide the total of winning trades by the absolute total of losing trades, after fees. With no losses the ratio is undefined, so a dash appears.',
  'Max drawdown':'Starting at zero, track cumulative net P&L in closing order. Measure each drop from the highest value reached so far. The dashboard shows the largest drop as a negative amount. It excludes changes while a trade is open.',
  'Average P&L':'Divide total net P&L by the number of closed trades in the selection.',
  'Plan adherence':'Divide the number marked Followed by all trades marked Followed or Broken. Unrated trades are excluded.',
  'Average R':'One R is the initial cash risk you entered. Divide each trade’s net P&L by that risk and average those ratios. Trades without planned risk are excluded.',
  'Best day':'Group trades by their closing date, then compare daily totals after fees. The earliest date wins a tie.'
};
function showInfo(title,body){
  $('#infoTitle').textContent=title;$('#infoBody').innerHTML=body;
  $('#info').showModal();$('#info').scrollTop=0;
}
function help(){
  showInfo('How it works',`<h3>Choose a journal</h3><p>The sample journal contains fictional trades you can edit and reset. Switch to My journal for your entries. USD and INR stay separate. ${esc(JournalStore.label)}. Export the current selection from Trade log to keep a CSV copy. Screenshots stay in the journal.</p>
    <h3>Record a closed position</h3><p>Enter a single entry and exit with the same number of contracts. Use your own local closing time consistently. The journal covers linear futures and has no live market or broker connection.</p>
    <h3>Try a sample calculation</h3><p>A long trade from 100 to 105 with 2 contracts at $10 per point earns $100 before charges. Subtract $4 in total fees to get $96. With $50 planned risk, the result is 1.92R.</p>
    ${Object.entries(explanations).map(([name,note])=>`<h3>${name}</h3><p>${note}</p>`).join('')}
    <h3>Reading the charts</h3><p>Filters recalculate every figure from the selected trades. The cumulative chart spaces trades evenly. The daily chart shows dates with trades. Open a coloured date for details. Choose All time for monthly results.</p>
    <h3>Reference</h3><p><a href="https://www.cmegroup.com/education/courses/introduction-to-futures/calculating-futures-contract-profit-or-loss" target="_blank" rel="noopener noreferrer">CME Group’s futures calculation guide</a></p>`);
}
function ask(title,body,action,fn){
  $('#confirmTitle').textContent=title;$('#confirmText').textContent=body;
  $('#confirmAction').textContent=action;
  $('#confirmAction').onclick=()=>{$('#confirmBox').close();fn()};
  $('#confirmBox').showModal();
}
function setError(text){
  $('#formError').textContent=text;$('#formError').hidden=!text;
  if(text) $('#formError').scrollIntoView({block:'center'});
}
function updateImage(data){
  imageData=data;$('#imagePreview').hidden=!data;
  $('#imageLabel').textContent=data?'Replace screenshot':'Attach chart screenshot';
  const img=$('#imagePreview img');
  if(data) img.src=data;else img.removeAttribute('src');
}
function editTrade(t=null) {
  if($('#info').open)$('#info').close();
  editing=t;
  form.reset();setError('');updateImage(t?.image||'');
  $('#editorTitle').textContent=t?'Edit trade':'Log trade';
  $('#destination').textContent=description()+(isSample()?' · Practice entries':'')+(JournalStore.demo?' · Use fictional data':'');
  $('#deleteTrade').hidden=!t;
  form.elements.closed.value=currentTime();
  if(t) for(const k in t) if(form.elements.namedItem(k)) form.elements.namedItem(k).value=t[k]??'';
  if(!t&&state.instrument) form.elements.symbol.value=state.instrument;
  $('#editor').showModal();$('#editor').scrollTop=0;estimate();
}
function formData(){
  const t=Object.fromEntries(new FormData(form));
  t.symbol=t.symbol.trim().toUpperCase();t.strategy=t.strategy.trim();t.notes=t.notes.trim();
  for(const key of ['qty','entry','exit','fees','point','risk']) t[key]=t[key]===''?null:Number(t[key]);
  return t;
}
function estimate(){
  const t=formData();
  const valid=['entry','exit','qty','fees','point'].every(k=>t[k]!=null&&form.elements[k].validity.valid);
  const n=valid?pnl(t):null;
  const riskValid=t.risk>0&&form.elements.risk.validity.valid;
  $('#estimate').innerHTML=`<div class="stat-line"><span>Net P&L (${currency()})</span><strong class="${tone(n)}">${money(n,true)}${valid&&riskValid?' · '+rValue(t):''}</strong></div>`+
    (valid?`<p class="hint">${Number(((t.exit-t.entry)*(t.side==='Long'?1:-1)).toFixed(6))} pts × ${t.qty} × ${unit()}${t.point} − ${money(cents(t.fees))} fees</p>`:'');
}

async function applyRows(next,message,changed=null){
  if($('#saveTrade').disabled)return;
  $('#saveTrade').disabled=true;$('#account').disabled=true;$('#deleteTrade').disabled=true;
  try{
    if(memoryOnly) memory[state.key]=next;
    else await JournalStore.save(state.key,next);
    state.rows=next;
    if(changed){
      if(state.period!=='all') state.period=changed.closed.slice(0,7);
      if(state.instrument!==changed.symbol)state.instrument='';
    }
    resetFilters();render();
    if($('#editor').open)$('#editor').close();
    notify(message);
  }catch(error){
    const msg='Could not save changes. Check available storage or reload before trying again.';
    if($('#editor').open)setError(msg);else notify(msg);
    console.error(error);
  }finally{
    $('#saveTrade').disabled=false;$('#account').disabled=false;$('#deleteTrade').disabled=false;
  }
}
form.oninput=estimate;
form.onsubmit=e=>{
  e.preventDefault();
  const t=formData();
  if(!/^[A-Z0-9][A-Z0-9._\/\-]{0,19}$/.test(t.symbol))return setError('Enter a symbol starting with a letter or a number.');
  if(!t.strategy)return setError('Please enter a strategy name.');
  if(!Number.isSafeInteger(pnl(t))||Math.abs(pnl(t))>1e12)return setError('This result exceeds the journal limit of 10 billion per trade.');
  t.id=editing?.id||Date.now()+'-'+crypto.randomUUID();
  t.image=imageData;
  const records=editing?state.rows.map(r=>r.id===t.id?t:r):[...state.rows,t];
  applyRows(records,(editing?'Trade updated':'Trade saved')+(isSample()?' in sample journal':''),t);
};
$('#removeImage').onclick=()=>{updateImage('');$('#file').value=''};
$('#file').onchange=async e=>{
  const file=e.target.files[0]; if(!file)return;
  setError('');
  if(file.size>10000000||!['image/jpeg','image/png','image/webp'].includes(file.type))
    return setError('Choose a PNG, JPG or WebP file up to 10 MB.');
  $('#saveTrade').disabled=true;
  try{
    const img=await createImageBitmap(file);
    const scale=Math.min(1,1400/Math.max(img.width,img.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,img.width*scale);canvas.height=Math.max(1,img.height*scale);
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    img.close();updateImage(canvas.toDataURL('image/jpeg',.82));
  }catch{setError('Unable to open this image. Try a different screenshot.')}
  finally{$('#saveTrade').disabled=false}
};
$('#deleteTrade').onclick=()=>ask('Delete this trade?',`This removes the ${editing.symbol} trade and its screenshot from ${description()}.`,'Delete',()=>applyRows(state.rows.filter(t=>t.id!==editing.id),'Trade deleted'));
$('#restore').onclick=()=>ask('Reset sample journal?','This replaces practice entries with the 26 original fictional trades. Your personal journals stay unchanged.','Reset sample',()=>applyRows(sampleTrades(),'Sample restored'));
$('#help').onclick=$('#methods').onclick=help;
$('#add').onclick=()=>editTrade();
$('#instrument').onchange=e=>{state.instrument=e.target.value;resetFilters();render()};
$('#period').onchange=e=>{state.period=e.target.value;resetFilters();render()};
document.addEventListener('click',e=>{
  const close=e.target.closest('[data-close]');if(close)return close.closest('dialog').close();
  const row=e.target.closest('[data-edit]');
  if(row)return editTrade(state.rows.find(t=>t.id===row.dataset.edit));
  const month=e.target.closest('[data-month]');
  if(month){state.period=month.dataset.month;render();return}
  const explain=e.target.closest('[data-explain]');
  if(explain){const label=explain.dataset.explain;showInfo(label,'<p>'+explanations[label]+'</p>')}
});
function pageName(){
  const name=location.hash.slice(1);
  return ['overview','log','insights'].includes(name)?name:'overview';
}
window.onhashchange=()=>{state.page=pageName();render();window.scrollTo(0,0)};
async function loadJournal(key){
  const token=++loading;
  $('#account').disabled=true;$('#add').disabled=true;$('#content').inert=true;$('#restore').disabled=true;
  try{
    const rows=memoryOnly?memory[key]:await JournalStore.load(key);
    if(token!==loading)return;
    Object.assign(state,{key,rows,period:'',instrument:'',page:pageName()});resetFilters();
    $('#account').value=state.key;render();
    try{localStorage.setItem(JournalStore.preferenceKey,key)}catch{}
  }catch(error){
    $('#account').value=state.key;
    $('#warning').hidden=false;$('#warning').textContent='The journal could not be loaded. Reload before making changes.';
    console.error(error);
  }finally{
    $('#account').disabled=false;$('#add').disabled=false;$('#content').inert=false;$('#restore').disabled=false;
  }
}
$('#account').onchange=e=>loadJournal(e.target.value);
async function start(){
  let key='sample';
  try{
    await JournalStore.init();
    try{key=localStorage.getItem(JournalStore.preferenceKey)||key}catch{}
  }catch(error){
    memoryOnly=true;
    $('#warning').hidden=false;$('#warning').textContent='Storage is unavailable. Entries in this session will disappear when you reload. Export the log to keep a copy.';
  }
  await loadJournal(['sample','USD','INR'].includes(key)?key:'sample');
}
start();
