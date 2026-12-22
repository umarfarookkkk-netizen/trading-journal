/* In the local edition the browser sends only changed rows to Python.
   A version number prevents an old tab from replacing newer edits. */
const JournalStore=(()=>{
  const label='Saved in the local SQLite database';
  const cache = new Map();
  async function init(){
    if(!['http:','https:'].includes(location.protocol))throw Error('Run server.py first.');
  }
  async function load(key){
    const response=await fetch('/api/journals/'+key,{cache:'no-store'});
    if(!response.ok)throw Error('Could not read journal');
    const data=await response.json();
    cache.set(key,data);
    if(key==='sample' && data.revision===0) await save(key,sampleTrades());
    return cache.get(key).rows;
  }
  async function save(key,rows) {
    const old=cache.get(key);
    const original=new Map(old.rows.map(t=>[t.id,t]));
    const ids=new Set(rows.map(t=>t.id));
    const changes={
      revision:old.revision,
      writes:rows.filter(t=>t!==original.get(t.id)),
      deletes:old.rows.filter(t=>!ids.has(t.id)).map(t=>t.id)
    };
    const response=await fetch('/api/journals/'+key,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(changes)
    });
    if(!response.ok) throw Error('Database rejected the change. Reload before trying again.');
    const result=await response.json();
    cache.set(key,{rows,revision:result.revision});
  }
  return {label,init,load,save,demo:false,preferenceKey:'tradejournal-last'};
})();
