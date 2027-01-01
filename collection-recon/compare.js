// Parsing + comparison for: DACC PDF rows (from ppa-parser), DACC CSV export, MPOS invoice spreadsheet.
const r2=n=>Math.round(n*100)/100;
const num=v=>{const n=parseFloat(String(v??'').replace(/[,₱\s]/g,''));return isNaN(n)?0:n};
const normName=s=>String(s||'').toUpperCase().replace(/\s+/g,'');
export const userKey=u=>String(u||'').toLowerCase().replace(/\d+$/,'');

export function parseCsvText(t){const out=[];let r=[],c='',q=false;
  for(let i=0;i<t.length;i++){const ch=t[i];
    if(q){if(ch=='"'){if(t[i+1]=='"'){c+='"';i++}else q=false}else c+=ch}
    else if(ch=='"')q=true;else if(ch==','){r.push(c);c=''}
    else if(ch=='\n'||ch=='\r'){if(ch=='\r'&&t[i+1]=='\n')i++;r.push(c);c='';if(r.some(x=>x!==''))out.push(r);r=[]}
    else c+=ch}
  r.push(c);if(r.some(x=>x!==''))out.push(r);return out}

const isoFromUS=s=>{const m=String(s).match(/^(\d\d)\/(\d\d)\/(\d{4})/);return m?`${m[3]}-${m[1]}-${m[2]}`:''};

// DACC CSV: header/trailer line "EOF,total,lines,file", column header row, detail lines (one per tariff line), trailer totals.
export function parseDaccCsv(text){
  const rows=parseCsvText(text.replace(/^\uFEFF/,''));
  let trailer=null,hi=rows.findIndex(r=>r.includes('Receipt Number'));
  if(hi<0)throw new Error('This does not look like a DACC CSV export (no "Receipt Number" column).');
  if(rows[0][0]==='EOF')trailer={total:num(rows[0][1]),lines:parseInt(rows[0][2],10)||0};
  const H=rows[hi],ix=n=>H.indexOf(n);
  const I={si:ix('Receipt Number'),date:ix('Date'),user:ix('UserID'),name:ix('Debtor Name'),hdr:ix('Total Receipt Amount (VAT Inclusive)'),vat:ix('VAT Amount'),line:ix('Line Total')};
  const inv={};let lines=0;
  for(const r of rows.slice(hi+1)){
    if(!r[I.si])continue;lines++;
    const g=inv[r[I.si]]=inv[r[I.si]]||{si:r[I.si],date:isoFromUS(r[I.date]),user:r[I.user],name:r[I.name],amt:0,vat:0,hdr:0,lines:0};
    g.amt+=num(r[I.line]);g.vat+=num(r[I.vat]);g.lines++;if(r[I.hdr])g.hdr=num(r[I.hdr])}
  const list=Object.values(inv).map(g=>({...g,amt:r2(g.amt),vat:r2(g.vat)}));
  return {invoices:list,lines,trailer,total:r2(list.reduce((a,g)=>a+g.amt,0)),vat:r2(list.reduce((a,g)=>a+g.vat,0)),
    hdrMismatch:list.filter(g=>g.hdr&&Math.abs(g.hdr-g.amt)>0.011).map(g=>g.si)}}

// MPOS sheet: array of row arrays, first row = headers.
const serialToIso=n=>{const d=new Date(Math.round((n-25569)*86400000));return d.toISOString().replace('T',' ').slice(0,19)};
export function parseMpos(aoa){
  const H=aoa[0].map(h=>String(h||'').trim()),ix=n=>H.indexOf(n);
  for(const n of ['Invoice No','Date','Username','Primary Amount','VAT Amount'])if(ix(n)<0)throw new Error('Spreadsheet is missing column "'+n+'". Is this the MPOS invoice export?');
  const rows=[];
  for(const r of aoa.slice(1)){
    if(!r[ix('Invoice No')])continue;
    let d=r[ix('Date')];d=typeof d==='number'?serialToIso(d):d instanceof Date?d.toISOString().replace('T',' ').slice(0,19):String(d);
    const p=num(r[ix('Primary Amount')]),v=num(r[ix('VAT Amount')]);
    rows.push({inv:String(r[ix('Invoice No')]),dt:d,day:d.slice(0,10),user:String(r[ix('Username')]||''),
      gross:r2(p+v),primary:p,vat:v,code:String(r[ix('Service Code')]||''),rate:num(r[ix('Rate')]),qty:num(r[ix('Qty')])||1,status:String(r[ix('Status')]||'')})}
  return rows}

export function checkMpos(rows){
  const series={};
  rows.forEach(r=>{const m=r.inv.match(/^(.*)-(\d+)$/);if(!m)return;(series[m[1]]=series[m[1]]||[]).push(parseInt(m[2],10))});
  const sres=Object.entries(series).map(([k,a])=>{a.sort((x,y)=>x-y);let gaps=0,dups=0;for(let i=1;i<a.length;i++){if(a[i]===a[i-1])dups++;else gaps+=a[i]-a[i-1]-1}
    return {series:k,count:a.length,first:a[0],last:a[a.length-1],gaps,dups}});
  const vatBad=rows.filter(r=>Math.abs(r2(r.primary*0.12)-r.vat)>0.011);
  const rateBad=rows.filter(r=>r.rate&&Math.abs(r.gross-r.rate*r.qty)>0.011);
  const statuses={};rows.forEach(r=>statuses[r.status]=(statuses[r.status]||0)+1);
  return {series:sres,vatBad,rateBad,statuses,total:r2(rows.reduce((a,r)=>a+r.gross,0)),vat:r2(rows.reduce((a,r)=>a+r.vat,0))}}

// PDF rows (ppa-parser) vs CSV invoices, by SI number.
export function comparePdfCsv(pdfRows,csv){
  const P=new Map(pdfRows.map(r=>[r.si,r])),C=new Map(csv.invoices.map(g=>[g.si,g]));
  const onlyPdf=[...P.keys()].filter(k=>!C.has(k)),onlyCsv=[...C.keys()].filter(k=>!P.has(k));
  const amt=[],vat=[],name=[],nameSpacing=[];let matched=0;
  for(const [k,p] of P){const c=C.get(k);if(!c)continue;matched++;
    if(Math.abs(p.amount-c.amt)>0.011)amt.push({si:k,pdf:p.amount,csv:c.amt,payor:p.payor});
    if(Math.abs(p.vat-c.vat)>0.011)vat.push({si:k,pdf:p.vat,csv:c.vat,payor:p.payor});
    const a=p.payor.toUpperCase().replace(/\s+/g,' ').trim(),b=c.name.toUpperCase().replace(/\s+/g,' ').trim();
    if(a!==b){(normName(a)===normName(b)?nameSpacing:name).push({si:k,pdf:p.payor,csv:c.name})}}
  return {matched,onlyPdf,onlyCsv,amt,vat,name,nameSpacing,
    pdfTotal:r2(pdfRows.reduce((a,r)=>a+r.amount,0)),csvTotal:csv.total}}

// Day x cashier grid: DACC (from CSV dates) vs MPOS.
export function byDayUser(csv,mpos){
  const m=new Map(),get=(d,u)=>{const k=d+'|'+u;if(!m.has(k))m.set(k,{day:d,user:u,dacc:0,daccN:0,mpos:0,mposN:0});return m.get(k)};
  csv.invoices.forEach(g=>{const e=get(g.date,userKey(g.user));e.dacc+=g.amt;e.daccN++});
  mpos.forEach(r=>{const e=get(r.day,userKey(r.user));e.mpos+=r.gross;e.mposN++});
  return [...m.values()].map(e=>({...e,dacc:r2(e.dacc),mpos:r2(e.mpos),total:r2(e.dacc+e.mpos)})).sort((a,b)=>a.day.localeCompare(b.day)||a.user.localeCompare(b.user))}
