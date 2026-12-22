import test from "node:test";
import assert from "node:assert/strict";
import { openMerchantSetup } from "../scripts/merchant.js";

test("Händler ergänzt Waren und setzt DSA5-Modus ohne bestehende Items zu löschen", async () => {
  const replies = ["provisions", {rows:[{uuid:"Item.test",quantity:6}, {uuid:"",quantity:4}]}];
  const created = [];
  let changes;
  const actor = {
    type:"character", uuid:"Actor.test", name:"Test", isOwner:true,
    system:{merchant:{merchantType:"none"}},
    items:[{getFlag:()=>undefined}], getFlag:()=>undefined,
    createEmbeddedDocuments:async(type,items)=>{assert.equal(type,"Item");created.push(...items);return items;},
    update:async c=>{changes=c;return actor;}, sheet:{render:()=>{}}
  };
  globalThis.game = {user:{isGM:true},items:{contents:[{
    name:"Proviantpaket",type:"equipment",uuid:"Item.test"
  }]},packs:[]};
  globalThis.foundry = {applications:{api:{DialogV2:{wait:async()=>replies.shift()}}}};
  globalThis.fromUuid = async uuid => ({name:"Proviantpaket",documentName:"Item",type:"equipment",
    toObject:()=>({_id:"test",name:"Proviantpaket",type:"equipment",system:{quantity:{value:1}}})});
  globalThis.ui = {notifications:{info:()=>{}}};
  await openMerchantSetup({actor});
  assert.equal(changes["flags.core.sheetClass"],"dsa5.CharacterMerchantSheetDSA5");
  assert.equal(changes["system.merchant.merchantType"],"merchant");
  assert.equal(created.length,1);
  assert.equal(created[0].system.quantity.value,6);
  assert.equal(created[0]._id,undefined);
  assert.equal(actor.items.length,1);
});

test("Spieler können keinen Händler einrichten", async () => {
  globalThis.game = {user:{isGM:false}};
  await assert.rejects(openMerchantSetup({actor:{type:"character"}}));
});

