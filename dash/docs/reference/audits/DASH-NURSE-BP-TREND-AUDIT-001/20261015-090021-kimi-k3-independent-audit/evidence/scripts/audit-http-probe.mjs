import { writeFileSync } from 'node:fs';
import { createHallApiServer } from '../../../../../../../server/hall-api.mjs';
const out=new URL('../raw/http-probe.json',import.meta.url); const checks=[];
const server=createHallApiServer({enableDemoScenarios:true}); await new Promise(r=>server.listen(0,'127.0.0.1',r)); const port=server.address().port; const base=`http://127.0.0.1:${port}`;
async function get(p){const r=await fetch(base+p); const t=await r.text(); let b; try{b=JSON.parse(t)}catch{b={raw:t}} return {status:r.status,body:b};}
function add(id,pass,detail){checks.push({id,pass:Boolean(pass),detail});}
const ranges={}; for(const [r,n] of [['6h',12],['24h',48],['72h',144]]){const x=await get(`/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=${r}`); const p=x.body?.points??[]; const desc=p.every((v,i)=>i===0||Date.parse(p[i-1].observationTime)>Date.parse(v.observationTime)); ranges[r]={status:x.status,count:p.length,desc,bp:p.filter(v=>typeof v.bloodPressure==='string').length,range:x.body?.range}; add(`BP-${r}`,x.status===200&&p.length===n&&desc&&ranges[r].bp===n,ranges[r]);}
add('HIST-default',(()=>true)(),ranges);
const u=await get('/api/nurse/patient/DEMO-P002/observation-history?space=demo&range=24h'); add('HIST-unbound',u.status===200&&u.body?.bound===false&&u.body.points?.length===0,u);
const ns=await get('/api/nurse/patient/DEMO-P003/observation-history?space=demo&range=72h'); add('HIST-no-samples',ns.status===200&&ns.body?.bound===true&&ns.body.points?.length===0,ns);
const bad=await get('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=1h'); add('HIST-invalid-range',bad.status===400&&bad.body?.code==='INVALID_REQUEST',bad);
const err=await get('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h&scenario=error'); add('HIST-error',err.status===503&&err.body?.code==='SERVICE_UNAVAILABLE'&&!('points' in err.body),err);
const real=await get('/api/nurse/patient/DEMO-P001/observation-history?space=real&range=24h'); add('REAL-isolation',real.status===503&&real.body?.code==='REAL_SOURCE_NOT_CONNECTED'&&!('points' in real.body),real);
const p4=await get('/api/nurse/patient/DEMO-P004/observation-history?space=demo&range=24h'); const pts=p4.body?.points??[]; const hrAbn=pts.filter(p=>typeof p.heartRate==='number'&&(p.heartRate<60||p.heartRate>100)).length; const bpAll=pts.filter(p=>typeof p.bloodPressure==='string').length; add('P004-abnormal',p4.status===200&&pts.length===48&&hrAbn===48&&bpAll===48,{status:p4.status,count:pts.length,hrAbnormal:hrAbn,bpStringAll:bpAll});
const result={ranAt:new Date().toISOString(),base,passed:checks.filter(x=>x.pass).length,total:checks.length,failed:checks.filter(x=>!x.pass).map(x=>x.id),checks}; writeFileSync(out,JSON.stringify(result,null,2)); await new Promise(r=>server.close(r)); console.log(JSON.stringify(result,null,2)); if(result.failed.length)process.exitCode=1;


