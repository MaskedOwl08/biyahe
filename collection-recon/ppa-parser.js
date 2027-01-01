// Parses a PPA "Daily Abstract of Collection by Cashier" PDF into rows + footer totals.
// `pdfjs` is the pdf.js module; `data` is an ArrayBuffer/Uint8Array.
export const COLS=['amount','wharfage','storage','usage','portDue','dockage','arrastre','stevedorage','vat','ewt','others'];
const NUM=/^-?[\d,]+\.\d{2}\*?$/;
const toNum=s=>parseFloat(s.replace(/[,*]/g,''));

export async function parsePpaPdf(pdfjs,data){
  const doc=await pdfjs.getDocument({data:data instanceof Uint8Array?data:new Uint8Array(data)}).promise;
  const rows=[];let footer=null,meta={},cur=null;
  for(let p=1;p<=doc.numPages;p++){
    const tc=await(await doc.getPage(p)).getTextContent();
    const it=tc.items.filter(i=>i.str.trim()).map(i=>({s:i.str.trim(),x:i.transform[4],y:i.transform[5]}));
    // group into lines by y (top to bottom)
    it.sort((a,b)=>b.y-a.y||a.x-b.x);
    const lines=[];
    for(const i of it){const l=lines[lines.length-1];if(l&&Math.abs(l.y-i.y)<2.5)l.items.push(i);else lines.push({y:i.y,items:[i]})}
    lines.forEach(l=>l.items.sort((a,b)=>a.x-b.x));
    let started=false;
    for(const l of lines){
      const txt=l.items.map(i=>i.s).join(' ');
      if(!meta.cashier){const m=txt.match(/Cashier\s*:\s*(.+)$/);if(m)meta.cashier=m[1].trim()}
      if(!meta.period){const m=txt.match(/Collection by Cashier\s+(\S+)\s+\d\d:\d\d\s+to\s+(\S+)/);if(m)meta.period=[m[1],m[2]]}
      if(!meta.port){const m=txt.match(/^Port\s*:\s*(.+)$/);if(m)meta.port=m[1].trim()}
      if(/^Payor\b/.test(txt)||/^Pre-Printed/.test(txt)||/^PPA SI #/.test(txt)){started=true;continue}
      if(!started)continue;
      const first=l.items[0];
      const nums=l.items.filter(i=>i.x>250&&NUM.test(i.s));
      // row start: text at left margin beginning with a running number, followed by 11 numbers
      if(first.x<20&&/^\d+\s/.test(first.s)&&nums.length>=11){
        const vals=nums.slice(-11);
        cur={n:parseInt(first.s,10),payor:[first.s.replace(/^\d+\s+/,'')],ref:'',vessel:[],si:'',flag:vals[10].s.endsWith('*'),_y:l.y};
        COLS.forEach((c,k)=>cur[c]=toNum(vals[k].s));
        for(const i of l.items){
          if(i===first||nums.includes(i))continue;
          if(i.x>=100&&i.x<190)cur.ref=(cur.ref+' '+i.s).trim();
          else if(i.x>=190&&i.x<250)cur.vessel.push(i.s);
          else if(i.x<100)cur.payor.push(i.s)}
        rows.push(cur);continue}
      // footer totals line: 11 numbers, nothing at left
      if(nums.length>=11&&first.x>200&&!/^\d+\s/.test(first.s)){footer={};const v=nums.slice(-11);COLS.forEach((c,k)=>footer[c]=toNum(v[k].s));cur=null;continue}
      if(!cur)continue;
      for(const i of l.items){
        if(/^SI-[A-Z0-9]+-\d+$/.test(i.s)){cur.si=i.s;continue}
        if(i.x<100&&!/^SI-/.test(i.s))cur.payor.push(i.s);
        else if(i.x>=190&&i.x<250)cur.vessel.push(i.s)}
    }
  }
  const out=rows.map(r=>({n:r.n,payor:r.payor.join(' ').replace(/\s+/g,' ').trim(),ref:r.ref,vessel:r.vessel.join(' ').trim(),si:r.si,flag:r.flag,
    ...Object.fromEntries(COLS.map(c=>[c,r[c]]))}));
  return {rows:out,footer,meta,pages:doc.numPages};
}

const r2=n=>Math.round(n*100)/100;
export function checkAbstract(res){
  const {rows,footer}=res;const issues=[];
  const sum=c=>r2(rows.reduce((a,r)=>a+r[c],0));
  const totals=Object.fromEntries(COLS.map(c=>[c,sum(c)]));
  const footing=footer?COLS.map(c=>({col:c,computed:totals[c],reported:footer[c],diff:r2(totals[c]-footer[c])})):null;
  // row arithmetic: amount = fees + vat + others - ewt, or (VAT already inside Others) fees + others - ewt
  const fees=r=>r.wharfage+r.storage+r.usage+r.portDue+r.dockage+r.arrastre+r.stevedorage;
  const ok=(r,v)=>Math.abs(r2(fees(r)+v-r.ewt)-r.amount)<=0.011;
  const badRows=[],vatInOthers=[];
  rows.forEach(r=>{if(ok(r,r.vat+r.others))return;if(ok(r,r.others))vatInOthers.push(r);else badRows.push(r)});
  // SI sequence
  const sn=rows.map(r=>({r,n:parseInt((r.si.match(/(\d+)$/)||[])[1]||'0',10)})).filter(x=>x.n);
  const seen=new Map(),dupSI=[];sn.forEach(x=>{if(seen.has(x.n))dupSI.push(x.r.si);seen.set(x.n,1)});
  const nums=[...seen.keys()].sort((a,b)=>a-b),gaps=[];
  for(let i=1;i<nums.length;i++)if(nums[i]-nums[i-1]>1)gaps.push([nums[i-1]+1,nums[i]-1]);
  const noSI=rows.filter(r=>!r.si).length;
  // duplicate document refs
  const rc=new Map();rows.forEach(r=>r.ref&&rc.set(r.ref,(rc.get(r.ref)||0)+1));
  const dupRef=[...rc].filter(([,c])=>c>1).map(([k])=>k);
  // running-number continuity
  const seqGaps=[];rows.forEach((r,i)=>{if(r.n!==i+1)seqGaps.push(r.n)});
  return {totals,footing,badRows,vatInOthers,si:{first:nums[0],last:nums[nums.length-1],count:nums.length,gaps,dupSI,noSI},dupRef,seqGaps,flagged:rows.filter(r=>r.flag).length};
}
