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

test("Geführter Ablauf verwendet gewählte DSA5-Daten zur Charaktererstellung", async () => {
  const replies = [
    {name:"Alrik",region:"Mittelreich",type:"provisions",goods:"auto",ap:1100},
    {species:"Item.human",culture:"Item.culture",career:"Item.career"},
    null
  ];
  const actor = {name:"Alrik",type:"character",uuid:"Actor.new",isOwner:true,
    getFlag:()=>undefined,sheet:{render:()=>{}}};
  globalThis.game = {user:{isGM:true},system:{id:"dsa5"},items:{contents:[]},packs:[]};
  globalThis.ui = {notifications:{warn:()=>{}}};
  globalThis.foundry = {applications:{api:{DialogV2:{wait:async()=>replies.shift()}}}};
  globalThis.Actor = {create:async data=>{assert.equal(data.type,"character");return actor;}};
  let generated;
  const lists = {
    species:[{uuid:"Item.human",name:"Mensch"}],
    culture:[{uuid:"Item.culture",name:"Mittelreich"}],
    career:[{uuid:"Item.career",name:"Händler",role:"mundane"}]
  };
  await openMerchantGenerator({
    loadItems:async type=>lists[type],roleOf:c=>c.role,sourceLabel:()=> "Welt",
    generateCharacter:async (builder,options)=>{generated={builder,options};return true;}
  });
  assert.equal(generated.builder.actor,actor);
  assert.equal(generated.options.careerUuid,"Item.career");
  assert.equal(generated.options.cultureUuid,"Item.culture");
  assert.equal(generated.options.targetAP,1100);
});
