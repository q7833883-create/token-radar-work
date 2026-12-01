const versioned = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const preToken = p => [p.mcap_usd,p.gecko_id,p.symbol].every(x => x === null);
const bySlug = (a,b) => a.slug < b.slug ? -1 : Number(a.slug > b.slug);

function openingAction(category) {
  const actions = [
    [/lending/i, 'Supply USDC to a lending market'],
    [/vault|curator/i, 'Deposit into a managed vault'],
    [/dex|yield|liquidity/i, 'Provide liquidity to a supported pool'],
    [/bridge/i, 'Bridge USDC along a supported route'],
    [/stak/i, 'Stake the supported asset'],
    [/derivative|perp|options/i, 'Deposit margin and place one small hedge'],
    [/prediction/i, 'Fund the account and open one small position'],
    [/stable|cdp/i, 'Mint or deposit the supported stable asset'],
    [/rwa/i, 'Mint the yield asset after checking eligibility'],
    [/insurance/i, 'Buy cover after reviewing its exclusions']
  ];
  return actions.find(([pattern]) => pattern.test(category ?? ''))?.[1] ?? 'Deposit USDC after confirming the asset is supported';
}

function farmPlan(p, age) {
  const capital = p.tvl_usd >= 5e9 ? 250 : p.tvl_usd >= 1e9 ? 150 : p.tvl_usd >= 1e8 ? 100 : 50;
  const days = age < 180 ? 60 : age < 365 ? 45 : 30;
  const chain = p.chains[0] ?? 'a network confirmed by the protocol';
  return [
    'Create a fresh wallet for this position and write its recovery seed offline. Cost: $0. Time: 10 minutes.',
    openingAction(p.category) + ' on ' + chain + '. Confirm minimums and the fee quote before signing. Cost: $' + capital + ' capital plus quoted fees. Time: 15 minutes.',
    'Check the published activity rules and complete one qualifying action each week while the position is open. Cost: quoted transaction fees. Time: 10 minutes weekly.',
    'Keep the position open for at least ' + days + ' days and review exposure each week. Cost: capital stays exposed. Time: ' + days + ' days minimum.',
    'If rewards open, claim through the protocol’s own points or rewards page. Never pay to claim. Cost: $0 claim payment. Time: 5 minutes to verify.',
    'Record the wallet address, dates and transaction hashes in a farm log so each action can be reconciled. Cost: $0. Time: 2 minutes per action.'
  ];
}

function score(p, date) {
  const age = p.listed_at === null ? 365 : Math.floor((Date.parse(date)-Date.parse(p.listed_at))/86400000);
  const pct = Math.min(100,Math.max(-50,p.change_7d ?? 0));
  const growth = 1 + pct / 100 * 0.6;
  const maturity = 0.65 + 0.35 * Math.min(age,1095) / 1095;
  const distribution = 1 + 0.05 * Math.min(p.chains.length,4);
  return {...p, token_status:'pre-token', age_days:age,
    model:{base_multiple:0.30,growth_pct:pct,growth_multiplier:growth,maturity_multiplier:maturity,chain_multiplier:distribution,age_days:age},
    implied_value_usd:Math.max(1,Math.round(p.tvl_usd * 0.30 * growth * maturity * distribution)),
    farm_steps:farmPlan(p,age)};
}

export function build(snapshot) {
  const watch = new Set(snapshot.watchlist);
  const early = snapshot.protocols.filter(p => !watch.has(p.slug) && preToken(p) && p.category !== 'CEX' && !versioned.test(p.name) && p.tvl_usd < snapshot.floor_usd)
    .sort((a,b)=>b.tvl_usd-a.tvl_usd || bySlug(a,b)).slice(0,160);
  const rows = snapshot.protocols.filter(p=>watch.has(p.slug)).concat(early).map(p=>score(p,snapshot.as_of))
    .sort((a,b)=>b.implied_value_usd-a.implied_value_usd || bySlug(a,b)).map((p,i)=>({...p,rank:i+1}));
  const live = snapshot.protocols.filter(p=>!preToken(p) && p.mcap_usd !== null)
    .sort((a,b)=>b.mcap_usd-a.mcap_usd || bySlug(a,b)).slice(0,24);
  return {rows,live,watchlist:snapshot.watchlist,as_of:snapshot.as_of,floor:snapshot.floor_usd,version:'radar-2'};
}

export function validate(rows,snapshot) {
  const known = new Set(snapshot.protocols.map(p=>p.slug));
  const seen = new Set();
  if (rows.length !== snapshot.watchlist.length + 160 || rows.length < 100 || rows.length > 4000) throw Error('Invalid board size');
  for (const [i,p] of rows.entries()) {
    if (!known.has(p.slug) || seen.has(p.slug) || !/^\S{1,128}$/.test(p.slug) || !p.name?.trim() || !preToken(p)
      || p.rank !== i+1 || !Number.isSafeInteger(p.implied_value_usd) || p.implied_value_usd < 1 || p.implied_value_usd > 1e14
      || (i && p.implied_value_usd > rows[i-1].implied_value_usd) || p.farm_steps.length !== 6
      || p.farm_steps.some(s=>typeof s !== 'string' || s.trim().length < 20 || s.trim().length > 600)) throw Error('Invalid board row: '+p.slug);
    seen.add(p.slug);
  }
  if (rows[0].implied_value_usd === rows.at(-1).implied_value_usd || snapshot.watchlist.some(s=>!seen.has(s))) throw Error('Invalid ranking or incomplete watchlist');
}
