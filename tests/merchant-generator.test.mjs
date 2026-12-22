import test from "node:test";
import assert from "node:assert/strict";
import { openMerchantGenerator, rankMerchantCareers } from "../scripts/merchant-generator.js";

test("Händlerprofessionen werden gefiltert und nach Händlerart priorisiert", () => {
  const careers = [{name:"Krämer",role:"mundane"},{name:"Handelsreisender",role:"mundane"},
    {name:"Geweihter",role:"clerical"},{name:"Händler",role:"magical"}];
  const ranked = rankMerchantCareers(careers,"travel",c=>c.role);
  assert.deepEqual(ranked.map(c=>c.name),["Handelsreisender","Krämer"]);
});

test("Abbruch erzeugt keinen Actor", async () => {
  globalThis.game = {user:{isGM:true},system:{id:"dsa5"},items:{contents:[]},packs:[]};
  globalThis.ui = {notifications:{warn:()=>{}}};
  globalThis.foundry = {applications:{api:{DialogV2:{wait:async()=>null}}}};
  globalThis.Actor = {create:()=>{throw new Error("Darf nicht aufgerufen werden");}};
  await openMerchantGenerator({});
});

import {openMerchantSetup,applyStock,prepareStock} from "../scripts/merchant.js";
const ID="dsa5-auto-character-generator";
const form={name:"Alrik",region:"Mittelreich",ap:1100,type:"weapons",goods:"auto",kind:"npc"};
const choice={species:"species",culture:"culture",career:"career"};
const stock={rows:[{uuid:"Item.a",quantity:2}],limited:true};
function mock(replies){
  const docs=[];
  const item={uuid:"Item.a",name:"Dolch",documentName:"Item",type:"meleeweapon",
    toObject(){return {name:this.name,type:this.type,system:{quantity:{value:1}}}}};
  globalThis.game={system:{id:"dsa5"},user:{isGM:true},items:{contents:[item]},packs:[]};
  globalThis.ui={notifications:{warn:assert.fail,info:()=>{}}};
  globalThis.foundry={applications:{api:{DialogV2:{wait:async()=>replies.shift()}}}};
  globalThis.fromUuid=async()=>item;
  globalThis.Actor={create:async data=>{
    const actor={...data,id:String(docs.length),items:[],isOwner:true,system:{},getFlag:()=>undefined,
      setFlag:async()=>{},toObject:()=>({items:[],effects:[],system:{}}),
      async delete(){this.removed=true;},
      async createEmbeddedDocuments(_,rows){
        const created=rows.map(d=>({...d,id:"new",getFlag:(ns,k)=>d.flags[ns][k]}));
        this.items.push(...created);return created;
      },
      async deleteEmbeddedDocuments(_,ids){this.items=this.items.filter(i=>!ids.includes(i.id));},
      async update(changes){this.changes=changes;return this;}
    };
    docs.push(actor);return actor;
  }};
  const options={roleOf:()=>"mundane",sourceLabel:()=>"Welt",loadItems:async t=>[{name:"Händler",uuid:t}],
    generateCharacter:async (_,o)=>{assert.equal(o.careerUuid,"career");assert.equal(o.targetAP,1100);assert.ok(o.freshMerchant);return true;}};
  return {docs,options,item};
}
for(const replies of [["cancel"],[form,"cancel"],[form,choice,"cancel"]]){
  test("Abbrechen in Schritt "+replies.length,async()=>{
    const {docs,options}=mock(replies);
    await openMerchantGenerator(options);assert.equal(docs.length,0);
  });
}
for(const kind of ["npc","character"])test("Vollständiger Ablauf "+kind,async()=>{
  const {docs,options}=mock([{...form,kind},choice,stock]);
  await openMerchantGenerator(options);
  const remaining=docs.filter(d=>!d.removed);
  assert.equal(remaining.length,1);
  const [a]=remaining;
  assert.equal(a.type,kind);
  assert.equal(a.changes["flags.core.sheetClass"],kind==="npc"?"dsa5.MerchantSheetDSA5":"dsa5.CharacterMerchantSheetDSA5");
  assert.equal(a.changes["ownership.default"],1);
  assert.equal(a.items[0].system.quantity.value,2);
});
test("Keine Waren erzeugen keinen Entwurf",async()=>{
  const {docs,options}=mock([form,choice,{rows:[{uuid:"",quantity:1}]}]);
  await assert.rejects(openMerchantGenerator(options),/Keine Waren/);
  assert.equal(docs.length,0);
});
test("Wizard-Fehler entfernt Entwurf",async()=>{
  const {docs,options}=mock([form,choice,stock]);
  options.generateCharacter=async()=>false;
  await assert.rejects(openMerchantGenerator(options));assert.equal(docs[0].removed,true);
});
test("Blattfehler entfernt nur die gerade angelegten Waren",async()=>{
  mock(["weapons",stock]);const a=await Actor.create({type:"npc"});
  a.items.push({id:"old",getFlag:()=>undefined});
  a.update=async()=>{throw Error("Fehler")};
  await assert.rejects(openMerchantSetup({actor:a}),/Fehler/);
  assert.deepEqual(a.items.map(i=>i.id),["old"]);
});
test("Rüstung und Mehrfachaufruf ohne Rechteänderung",async()=>{
  const {item}=mock([{...stock,limited:false}]);item.name="Gambeson";item.type="armor";
  const a=await Actor.create({type:"npc"});
  const plan=await prepareStock("armor");
  await applyStock(a,plan);await applyStock(a,plan);
  assert.equal(a.items.length,1);assert.ok(!("ownership.default" in a.changes));
});
test("Handel im Talentfeld reicht als Hinweis",()=>{
  assert.equal(rankMerchantCareers([{name:"Karawanenführer",system:{skills:{value:"Handel 6"}}}],"travel",()=>"mundane").length,1);
});
test("Regionale Vorschläge und echte Dialog-Callbacks mit Kompendium",async()=>{
  const {item}=mock([]);
  game.items.contents=[];
  item.name="Rapier";
  item.uuid="Compendium.example.goods.Item.a";
  game.packs=[{documentName:"Item",visible:true,collection:"example.goods",title:"Beispiel",getIndex:async()=>[{name:item.name,type:item.type,_id:"a"}]}];
  foundry.applications.api.DialogV2.wait=async cfg=>{
    assert.match(cfg.content,/Rapier/);
    const namedItem=n=>({value:n==="source-5"?item.uuid:n.startsWith("quantity")?"2":"",checked:false});
    return cfg.buttons[0].callback(null,{form:{elements:{namedItem}}});
  };
  const plan=await prepareStock("weapons","Horasreich",true);
  assert.equal(plan.items[0].name,"Rapier");
});
