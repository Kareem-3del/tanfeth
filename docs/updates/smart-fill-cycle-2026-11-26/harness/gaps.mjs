import fs from "node:fs";
const API="https://demo.tanfeeth.io/api"; const R=process.argv[2];
const j=await (await fetch(API+"/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"admin@example.com",password:"secret"})})).json();
const h={authorization:"Bearer "+j.tokens.accessToken};
for (const ref of fs.readdirSync(R).filter((x)=>/^2611/.test(x))) {
  if (!fs.existsSync(`${R}/${ref}/run.json`)) continue;
  const id=JSON.parse(fs.readFileSync(`${R}/${ref}/run.json`,"utf8")).competitionId;
  const r=await fetch(API+`/competitions/${id}/booklet-document`,{headers:h}); const d=await r.json();
  fs.writeFileSync(`${R}/${ref}/booklet-state.json`,JSON.stringify(d,null,1));
  console.log(ref,r.status,"gaps",(d.gaps??[]).length,"choices",(d.choices??[]).length,"unanswered",(d.choices??[]).filter((c)=>!(c.key in (d.slots??{}))).length,"assumed",(d.assumed??[]).length);
}
