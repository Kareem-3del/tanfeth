// Give an existing test project the ledger the new wizard would have written, to look at the panel.
import fs from "node:fs";
const API="https://demo.tanfeeth.io/api"; const dir=process.argv[2];
const id=JSON.parse(fs.readFileSync(dir+"/run.json","utf8")).competitionId;
const fill=JSON.parse(fs.readFileSync(dir+"/smartfill.json","utf8"));
const j=await (await fetch(API+"/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"admin@example.com",password:"secret"})})).json();
const h={authorization:"Bearer "+j.tokens.accessToken,"content-type":"application/json"};
const grounded=new Set(fill.groundedKeys??[]); const template=new Set(fill.templateKeys??[]);
const valueSources=Object.fromEntries(Object.keys(fill.payload).map((k)=>[k, grounded.has(k)?"brief":template.has(k)?"template":"draft"]));
const r=await fetch(API+`/competitions/${id}/tender-data`,{method:"PATCH",headers:h,body:JSON.stringify({data:{valueSources}})});
console.log(id, r.status);
