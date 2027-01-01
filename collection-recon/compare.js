// Parsing + comparison for: DACC PDF rows (from ppa-parser), DACC CSV export, MPOS invoice spreadsheet.
const r2=n=>Math.round(n*100)/100;
const num=v=>{const n=parseFloat(String(v??'').replace(/[,₱\s]/g,''));return isNaN(n)?0:n};
const normName=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');   // ignore spaces, dots, dashes and other punctuation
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

/* ---------- Manual collection report (TMO workbook: sheets "RDC" and "BREAKDOWN (RDC)") ---------- */
export const COLLECTOR_CODES={yapparconab:'ABY',aballarca:'RCAA',gernermjm:'MJMG'}; // login -> code used in the manual report
const isoFromSerial=n=>new Date(Math.round((n-25569)*86400000)).toISOString().slice(0,10);
const dateCell=v=>typeof v==='number'?isoFromSerial(v):v instanceof Date?v.toISOString().slice(0,10):'';
export function parseManual(sheets){
  const rdc=sheets['RDC'],bd=sheets['BREAKDOWN (RDC)'];
  if(!rdc||!bd)throw new Error('Workbook needs sheets named "RDC" and "BREAKDOWN (RDC)". Is this the TMO collection report?');
  const rows=[],rdcMpos=[];
  rdc.forEach((r,i)=>{
    const series=String(r[1]||''),no=String(r[3]??'').trim();
    if(/^SI-\d{4}$/.test(series)&&num(r[8])>0){const dt=dateCell(r[0]);rdcMpos.push({day:dt?parseInt(dt.slice(8,10),10):0,series,row:i+1,total:r2(num(r[8]))})}
    if(!series.startsWith('SI-TP37')||!/^\d+$/.test(no))return;
    rows.push({si:'SI-TP37-'+no.padStart(12,'0'),date:dateCell(r[0]),payor:String(r[5]||'').trim(),amt:r2(num(r[8])),vat:r2(num(r[9])),coll:String(r[21]||r[23]||'').trim(),row:i+1})});
  const bdReg=[],bdMpos=[];let day=null;
  bd.forEach((r,i)=>{
    if(i<7)return;const row=i+1;
    if(typeof r[1]==='number'&&r[0]&&typeof r[0]==='string')day=r[1];
    const s=String(r[2]||'');if(!day||!s)return;
    if(s==='SI-TP37'){[[6,'RCAA'],[7,'ABY'],[8,'MJMG']].forEach(([c,n])=>bdReg.push({day,coll:n,amt:r2(num(r[c])),row,col:'ABCDEFGHIJ'[c]}))}
    else if(/^SI-\d{4}$/.test(s))bdMpos.push({day,series:s,total:r2(num(r[9])),from:r[3],to:r[5],row})});
  return {rows,bdReg,bdMpos,rdcMpos}}

export function compareManual(man,csv,mposRows){
  const M=new Map(),dupSi=[];
  man.rows.forEach(r=>{if(M.has(r.si))dupSi.push({si:r.si,amt:r.amt,payor:r.payor,rows:[M.get(r.si).row,r.row]});else M.set(r.si,r)});
  const C=new Map(csv.invoices.map(g=>[g.si,g]));
  const missing=csv.invoices.filter(g=>!M.has(g.si)).map(g=>({si:g.si,date:g.date,amt:g.amt,payor:g.name}));
  const extra=[...M.values()].filter(r=>!C.has(r.si));
  const amt=[],vat=[],date=[],coll=[];
  for(const [k,m] of M){const c=C.get(k);if(!c)continue;
    if(Math.abs(m.amt-c.amt)>0.011)amt.push({si:k,manual:m.amt,dacc:c.amt,payor:m.payor,row:m.row});
    if(Math.abs(m.vat-c.vat)>0.011)vat.push({si:k,manual:m.vat,dacc:c.vat,payor:m.payor,row:m.row});
    if(m.date&&c.date&&m.date!==c.date)date.push({si:k,manual:m.date,dacc:c.date,payor:m.payor});
    const want=COLLECTOR_CODES[userKey(c.user)];if(want&&m.coll&&m.coll!==want)coll.push({si:k,manual:m.coll,dacc:want+' ('+c.user+')',want,payor:m.payor,amt:c.amt,row:m.row,date:c.date})}
  // daily breakdown: regular by day x collector vs DACC CSV
  const ym=(csv.invoices[0]||{}).date||'';const dayOf=d=>parseInt(d.slice(8,10),10);
  const reg=new Map();bdKey(reg,man.bdReg,'manual',r=>r.day+'|'+r.coll,r=>r.amt);
  csv.invoices.forEach(g=>{const mm=M.get(g.si)||{};const dt=g.date||mm.date||'';const n=(g.user?COLLECTOR_CODES[userKey(g.user)]||userKey(g.user):mm.coll)||'UNKNOWN';const k=(dt?dayOf(dt):0)+'|'+n;const e=reg.get(k)||reg.set(k,{manual:0,ref:0}).get(k);e.ref+=g.amt});
  const regDiff=[...reg].map(([k,v])=>{const loc=man.bdReg.find(r=>r.day+'|'+r.coll===k)||{};return {day:+k.split('|')[0],coll:k.split('|')[1],manual:r2(v.manual),dacc:r2(v.ref),diff:r2(v.manual-v.ref),row:loc.row,col:loc.col}}).filter(x=>Math.abs(x.diff)>0.011).sort((a,b)=>a.day-b.day);
  // MPOS: manual day x device vs MPOS export
  const mp=new Map();bdKey(mp,man.bdMpos,'manual',r=>r.day+'|'+r.series,r=>r.total);
  mposRows.forEach(r=>{const s=r.inv.slice(0,7),k=parseInt(r.day.slice(8,10),10)+'|'+s;const e=mp.get(k)||mp.set(k,{manual:0,ref:0}).get(k);e.ref+=r.gross});
  const mposDiff=[...mp].map(([k,v])=>{const loc=man.bdMpos.find(r=>r.day+'|'+r.series===k)||{};const rr=(man.rdcMpos||[]).find(z=>z.day===+k.split('|')[0]&&z.series===k.split('|')[1]);return {day:+k.split('|')[0],series:k.split('|')[1],manual:r2(v.manual),mpos:r2(v.ref),diff:r2(v.manual-v.ref),row:loc.row,rdcRow:rr&&rr.row}}).filter(x=>Math.abs(x.diff)>0.011).sort((a,b)=>a.day-b.day);
  const sum=a=>r2(a.reduce((s,x)=>s+x,0));
  return {invoices:M.size,dupSi,missing,extra,amt,vat,date,coll,regDiff,mposDiff,
    manualRegular:sum(man.bdReg.map(x=>x.amt)),manualMpos:sum(man.bdMpos.map(x=>x.total)),
    listedRegular:sum([...M.values()].map(x=>x.amt)),daccRegular:csv.total,noDate:csv.noDate||0,mposTotal:sum(mposRows.map(x=>x.gross)),ym,mposLastDay:mposRows.reduce((m,r)=>r.day>m?r.day:m,'')}}
function bdKey(map,arr,f,key,val){arr.forEach(r=>{const k=key(r),e=map.get(k)||map.set(k,{manual:0,ref:0}).get(k);e[f]+=val(r)})}

/* Level 1 (iPorts DACC PDF) is the reference for what was collected. Level 2 (CSV sent to the PPA server) only
   supplies each invoice's date and cashier, which the PDF does not print. */
export function buildRef(pdfRows,csv){
  if(!pdfRows||!pdfRows.length)return csv?{invoices:csv.invoices,total:csv.total,vat:csv.vat,level:2,noDate:0,missingInCsv:[]}:null;
  const C=new Map((csv?csv.invoices:[]).map(g=>[g.si,g]));
  const invoices=pdfRows.map(r=>{const g=C.get(r.si);return {si:r.si,name:r.payor,amt:r2(r.amount),vat:r2(r.vat),date:g?g.date:'',user:g?g.user:'',inCsv:!!g}});
  return {invoices,total:r2(invoices.reduce((a,x)=>a+x.amt,0)),vat:r2(invoices.reduce((a,x)=>a+x.vat,0)),level:1,
    noDate:invoices.filter(x=>!x.date).length,missingInCsv:invoices.filter(x=>!x.inCsv)}}

/* Every correction needed in the manual workbook. Written for the TMO template: RDC column D (SI no.) and the
   BREAKDOWN (RDC) sheet are formulas, collector is typed in RDC column V, MPOS amounts are typed on the RDC MPOS rows. */
export function buildFixes(c,monthName='Dec'){
  const P=n=>'₱'+n.toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
  const sh=x=>'SI '+x.slice(-5),nm=s=>String(s||'').replace(/\s+/g,'').toUpperCase();
  const F=[],typoRows=new Set(),typoSi=new Set();
  c.amt.forEach(x=>{const m=c.missing.find(y=>Math.abs(y.amt-x.manual)<0.011&&nm(y.payor)===nm(x.payor));
    if(m){typoRows.add(x.row);typoSi.add(x.si);typoSi.add(m.si);F.push({sheet:'RDC',at:'row '+x.row+', column D',order:x.row,text:`The SI number shows ${sh(x.si)} but should be ${sh(m.si)} (${x.payor}, ${P(x.manual)}). Column D is a formula, so do not type over it: copy the formula from D${x.row+1} up into D${x.row}.`})}
    else F.push({sheet:'RDC',at:'row '+x.row,order:x.row,text:`Amount for ${sh(x.si)} (${x.payor}) should be ${P(x.dacc)}, not ${P(x.manual)}.`})});
  c.vat.forEach(x=>{if(!typoRows.has(x.row))F.push({sheet:'RDC',at:'row '+x.row,order:x.row,text:`VAT for ${sh(x.si)} (${x.payor}) should be ${P(x.dacc)}, not ${P(x.manual)}.`})});
  c.date.forEach(x=>F.push({sheet:'RDC',at:sh(x.si),order:0,text:`Date for ${sh(x.si)} (${x.payor}) should be ${x.dacc}, not ${x.manual}.`}));
  c.missing.filter(m=>!typoSi.has(m.si)).forEach(m=>F.push({sheet:'RDC',at:'add row',order:1e9,text:`Invoice ${sh(m.si)} is missing: ${m.payor}, ${P(m.amt)}, dated ${m.date}.`}));
  c.extra.forEach(x=>F.push({sheet:'RDC',at:'row '+x.row,order:x.row,text:`${sh(x.si)} (${x.payor}, ${P(x.amt)}) is not in the DACC. Check the SI number.`}));
  c.dupSi.filter(d=>!typoSi.has(d.si)).forEach(d=>F.push({sheet:'RDC',at:'rows '+d.rows.join(' and '),order:d.rows[0],text:`SI number ${sh(d.si)} is entered twice (${d.payor}). Remove one or correct its number.`}));
  const by={};c.coll.forEach(x=>{const k=x.manual+'>'+x.want+'|'+x.date;(by[k]=by[k]||[]).push(x)});
  Object.values(by).forEach(a=>{const w=a[0];F.push({sheet:'RDC',at:'rows '+a.map(x=>x.row).sort((p,q)=>p-q).join(', ')+', column V',order:a[0].row,text:`Type ${w.want} in the COLLECTOR column (V). It shows ${w.manual} on ${w.date} (${a.map(x=>sh(x.si)).join(', ')}; ${P(a.reduce((t,x)=>t+x.amt,0))}).`})});
  c.mposDiff.forEach(x=>F.push({sheet:'RDC',at:x.rdcRow?`MPOS row ${x.rdcRow}`:`${monthName} ${x.day} ${x.series}`,order:x.rdcRow||5e8,text:`${monthName} ${x.day}, ${x.series}: the amounts typed on this row add up to ${P(x.manual)}, but the MPOS receipts total ${P(x.mpos)} (${P(Math.abs(x.diff))} ${x.diff>0?'too high':'too low'}). Re-check the figures typed in columns J to T.`}));
  const auto=[];
  c.regDiff.forEach(x=>auto.push(`${monthName} ${x.day}, ${x.coll}: should read ${P(x.dacc)} (now ${P(x.manual)})${x.row?` in row ${x.row}, column ${x.col}`:''}.`));
  c.mposDiff.forEach(x=>auto.push(`${monthName} ${x.day}, ${x.series}: should read ${P(x.mpos)} (now ${P(x.manual)})${x.row?` in row ${x.row}, column J`:''}.`));
  const out=F.sort((a,b)=>a.order-b.order);out.auto=auto;return out}
