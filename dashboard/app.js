'use strict';
const data = window.RADAR;
const $ = id => document.getElementById(id);
const esc = v => String(v ?? 'Unreported').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = v => '$'+Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(v);
const exact = v => '$'+v.toLocaleString('en-US');
const pct = v => v == null ? '—' : (v>0?'+':'')+v.toFixed(2)+'%';
const watches = new Set(data.watchlist);
const category = p => p.category ?? 'Unclassified';
const columns = [['rank','Rank'],['name','Protocol'],['category','Category'],['chains','Chains'],['tvl_usd','TVL'],['change_7d','7d Δ'],['implied_value_usd','Implied value'],['age_days','Age']];
let sort = 'rank', direction = 1;
function options(id,items) {
  $(id).innerHTML='<option value="">'+(id==='category'?'All categories':'All chains')+'</option>'+[...new Set(items)].sort().map(v=>'<option>'+esc(v)+'</option>').join('');
}
options('category',data.rows.map(category));
options('chain',data.rows.flatMap(p=>p.chains));
$('stamp').textContent=data.as_of+' UTC  /  '+data.version;
$('intro').textContent=data.rows.length+' protocols with no recorded token, ranked by implied launch value.';
$('coverage').textContent=data.rows.filter(p=>watches.has(p.slug)).length+' / '+watches.size;
$('floor').textContent=money(data.floor)+' TVL floor';
$('earlyCount').textContent=data.rows.length-watches.size;

function drawBoard() {
  const q=$('search').value.trim().toLowerCase();
  const rows=data.rows.filter(p=>(p.name+' '+p.slug).toLowerCase().includes(q)
    && (!$('category').value || category(p)===$('category').value)
    && (!$('chain').value || p.chains.includes($('chain').value))
    && (!$('watch').checked || watches.has(p.slug)) && (!$('early').checked || !watches.has(p.slug)));
  $('tableTitle').textContent=$('category').value || 'Ranked protocols';
  $('count').textContent=rows.length+' / '+data.rows.length+' protocols';
  const sample=rows.filter((p,i)=>i%Math.ceil(rows.length/64)===0);
  $('bars').innerHTML=sample.map(p=>'<i title="'+esc(p.name+' · '+money(p.implied_value_usd))+'" style="height:'+100*p.implied_value_usd/rows[0].implied_value_usd+'%"></i>').join('');
  $('range').textContent=rows.length?'High '+money(rows[0].implied_value_usd)+'  /  Low '+money(rows.at(-1).implied_value_usd):'No matches';
  const val=p=>Array.isArray(p[sort])?p[sort].join(', '):p[sort];
  rows.sort((a,b)=>{const x=val(a),y=val(b);if(x==null || y==null)return Number(x==null)-Number(y==null);return direction*(typeof x==='number'?x-y:x.localeCompare(y)) || a.rank-b.rank});
  $('head').innerHTML='<tr>'+columns.map(([key,label],i)=>'<th class="'+(i>=4?'number':'')+'" aria-sort="'+(key===sort?(direction===1?'ascending':'descending'):'none')+'"><button data-sort="'+key+'">'+label+(sort===key?(direction===1?' ↑':' ↓'):'')+'</button></th>').join('')+'</tr>';
  $('rows').innerHTML=rows.map(p=>'<tr data-slug="'+esc(p.slug)+'"><td class="dim">'+p.rank+'</td><td><button class="name">'+esc(p.name)+'</button></td><td>'+esc(category(p))+'</td><td title="'+esc(p.chains.join(', '))+'">'+esc(p.chains[0] ?? '—')+(p.chains.length>1?' +'+(p.chains.length-1):'')+'</td><td class="number">'+money(p.tvl_usd)+'</td><td class="number '+(p.change_7d<0?'down':'up')+'">'+pct(p.change_7d)+'</td><td class="number value">'+money(p.implied_value_usd)+'</td><td class="number">'+p.age_days+'d</td></tr>').join('') || '<tr><td colspan="8">No matching protocols. Adjust the search or filters.</td></tr>';
}
function facts(entries) {
  return '<dl>'+entries.map(([a,b])=>'<dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd>').join('')+'</dl>';
}
function drawDetail(p) {
  const m=p.model;
  const factors=[m.growth_multiplier,m.maturity_multiplier,m.chain_multiplier].map(x=>x.toFixed(5));
  $('detail').innerHTML='<button class="back" data-page="board">← Ranked protocols</button><p class="kicker">PROTOCOL RECORD / RANK '+p.rank+' OF '+data.rows.length+'</p><h1>'+esc(p.name)+'</h1><p>'+esc(category(p))+' · '+(watches.has(p.slug)?'Watchlist':'Early protocol')+' · No token recorded</p><div class="grid"><div><div class="box"><label>IMPLIED LAUNCH VALUE</label><strong class="value">'+exact(p.implied_value_usd)+'</strong>'+facts([['Base · 30% of TVL',exact(p.tvl_usd*.3)],['Growth · '+m.growth_pct+'%',factors[0]+'×'],['Maturity · '+p.age_days+'d',factors[1]+'×'],['Distribution · '+p.chains.length+' chains',factors[2]+'×']])+'<p class="math">Round(base × '+factors.join(' × ')+')<br>Multipliers displayed to 5 decimals.</p></div><div class="box"><h2>Snapshot record</h2>'+facts([['Slug',p.slug],['TVL',exact(p.tvl_usd)],['7d TVL change',p.change_7d==null?'Unreported':p.change_7d+'%'],['Tracked since',p.listed_at],['Chains',p.chains.join(', ')],['Market cap',p.mcap_usd],['CoinGecko ID',p.gecko_id],['Symbol',p.symbol]])+'</div></div><div class="box"><h2>Farm plan</h2>'+p.farm_steps.map((s,i)=>{const [action,rest]=s.split(' Cost: ');return '<div class="step"><b>0'+(i+1)+'</b><div><p>'+esc(action)+'</p><small>Cost: '+esc(rest)+'</small></div></div>'}).join('')+'</div></div>';
}
$('live').innerHTML='<p class="kicker">MARKET REFERENCE</p><h1>Live tokens<span>.</span></h1><p>Top '+data.live.length+' recorded token market caps in the snapshot.</p><table class="reading"><thead><tr><th>Protocol</th><th>Symbol</th><th class="number">Market cap · USD</th></tr></thead><tbody>'+data.live.map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+esc(p.symbol)+'</td><td class="number">'+exact(p.mcap_usd)+'</td></tr>').join('')+'</tbody></table>';
$('model').innerHTML='<p class="kicker">METHODOLOGY / RADAR-2</p><h1>Model notes<span>.</span></h1><div class="box reading"><h2>From deposits to implied value</h2><p class="math">max(1, round(TVL × 0.30 × growth × maturity × chains))</p><p>Growth = 1 + clamp(7d TVL change, −50, 100) / 100 × 0.6. Missing change contributes zero percent.</p><p>Maturity = 0.65 + 0.35 × min(age, 1095) / 1095. Age counts whole days tracked through the snapshot date. Missing dates use 365 days.</p><p>Chains = 1 + 0.05 × min(chain count, 4). Each additional recorded network contributes up to a combined 20% premium.</p><p>The board includes every watchlist slug and the 160 largest eligible sub-floor protocols by TVL. Eligibility requires blank token fields and excludes CEX and version-suffixed names. Equal implied values sort by slug.</p><p>Implied value is a model estimate from snapshot figures, not a price prediction. A farm plan assumes the relevant action is available and rewards depend on the protocol’s published terms.</p></div>';
function route() {
  const params=new URLSearchParams(location.search);
  const [hash,arg]=location.hash.slice(1).split('/');
  let page=hash || params.get('view') || 'board';
  if(page==='filtered'){
    $('category').value=arg?decodeURIComponent(arg):params.get('category') || '';
    page='board';
  }
  if(page==='detail'){
    const p=data.rows.find(p=>p.slug===(arg?decodeURIComponent(arg):params.get('slug')));
    if(p)drawDetail(p);else page='board';
  }
  if(!['board','detail','live','model'].includes(page))page='board';
  for(const id of ['board','detail','live','model'])$(id).hidden=id!==page;
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===(page==='detail'?'board':page)));
  drawBoard();window.scrollTo(0,0);
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-page],[data-sort],[data-slug]');
  if(!el)return;
  if(el.dataset.page)location.hash=el.dataset.page;
  if(el.dataset.slug)location.hash='detail/'+encodeURIComponent(el.dataset.slug);
  if(el.dataset.sort){const key=el.dataset.sort;direction=sort===key?-direction:(['tvl_usd','change_7d','implied_value_usd','age_days'].includes(key)?-1:1);sort=key;drawBoard()}
});
document.querySelector('.tools').addEventListener('input',e=>{
  if(e.target.id==='watch' && e.target.checked)$('early').checked=false;
  if(e.target.id==='early' && e.target.checked)$('watch').checked=false;
  drawBoard();
});
window.addEventListener('hashchange',route);
route();
