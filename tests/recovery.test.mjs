import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks={on(){},once(){}};
globalThis.foundry={applications:{api:{ApplicationV2:class{}}}};
const {restoreActor,spendRemainingAPOnCareerSkills}=await import("../scripts/main.js");
test("Wiederherstellung behält Behälter- und Effekt-IDs",async()=>{
  const backup={name:"Test",system:{},items:[{_id:"bag"},{_id:"item",system:{parent_id:"bag"}}],effects:[{_id:"effect"}]};
  const restored=[];
  const actor={items:[],effects:[],update:async()=>{},unsetFlag:async()=>{},
    async createEmbeddedDocuments(kind,docs,options){
      assert.ok(options.keepId && options.keepEmbeddedIds);
      restored.push(...docs);
      return docs.map(d=>({id:d._id}));
    }};
  assert.equal(await restoreActor(actor,backup),true);
  assert.equal(restored[1].system.parent_id,restored[0]._id);
  assert.equal(restored[2]._id,"effect");
});
test("Handel erhält den letzten verfügbaren AP",async()=>{
  globalThis.game={dsa5:{apps:{DSACharacterCalculator:{charCreationData:()=>({}),creationValueLimit:()=>10},DSA5_Utility:{_calculateAdvCost:()=>1}}}};
  let updates;
  const actor={system:{details:{experience:{spent:1099}}},items:["Reiten","Handel"].map(name=>({name,id:name,type:"skill",system:{talentValue:{value:4}}})),
    updateEmbeddedDocuments:async(_,docs)=>{updates=docs},_updateAPs:async()=>{}};
  assert.equal(await spendRemainingAPOnCareerSkills(actor,1100,"mundane",{},true),1);
  assert.equal(updates[0]._id,"Handel");
});
