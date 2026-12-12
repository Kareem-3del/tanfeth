// After a booklet-only fix: put the two fill-check projects back as smart fill left them, then reprint all five.
import fs from "node:fs";
const API="https://demo.tanfeeth.io/api"; const R=process.argv[2];
const CHANGED=["agencyTenderNumber","bookletIssueDate","bookletIssueDateCalendar","bookletIssueDay","participationLetterDate","participationLetterDateCalendar","siteVisitDate","siteVisitDateCalendar","inquiryStartDate","offerDeliveryDate","offerDeliveryDateCalendar","offerDeliveryTime","offerOpeningDate","offerOpeningDateCalendar","offerOpeningTime","expectedAwardDate","expectedAwardDateCalendar","workStartDate","workStartDateCalendar","deliveryAddress","deliveryBuilding","deliveryFloor","agentFax","agentJob","alternativeEmail","documentsCostMethod","saudiExperienceYears"];
const j=await (await fetch(API+"/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"admin@example.com",password:"secret"})})).json();
const h={authorization:"Bearer "+j.tokens.accessToken,"content-type":"application/json"};
for (const ref of fs.readdirSync(R).filter((x)=>/^2611/.test(x))) {
  const dir=`${R}/${ref}`; const id=JSON.parse(fs.readFileSync(dir+"/run.json","utf8")).competitionId;
  const saved=JSON.parse(fs.readFileSync(dir+"/tender-data.json","utf8")).data;
  if (fs.existsSync(dir+"/booklet-filled.docx")) {
    const data=Object.fromEntries(CHANGED.map((k)=>[k, saved[k] ?? ""]));
    const r=await fetch(API+`/competitions/${id}/tender-data`,{method:"PATCH",headers:h,body:JSON.stringify({data})}); console.log(ref,"restored",r.status);
  }
  const now=(await (await fetch(API+`/competitions/${id}/tender-data`,{headers:h})).json()).data;
  const diff=Object.keys(saved).filter((k)=>JSON.stringify(saved[k])!==JSON.stringify(now[k]));
  console.log(ref,"differs from smart-fill snapshot in:",diff);
  for (const fmt of ["docx","pdf"]) {
    if (!fs.existsSync(`${dir}/booklet-v1.${fmt}`)) fs.copyFileSync(`${dir}/booklet.${fmt}`,`${dir}/booklet-v1.${fmt}`);
    const f=await fetch(API+`/competitions/${id}/booklet-document/file?format=${fmt}`,{headers:h});
    if(!f.ok){console.log(ref,fmt,"FAILED",f.status);continue;}
    fs.writeFileSync(`${dir}/booklet.${fmt}`,Buffer.from(await f.arrayBuffer())); console.log(ref,fmt,"ok");
  }
}
