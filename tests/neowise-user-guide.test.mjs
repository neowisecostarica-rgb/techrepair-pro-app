import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("ayuda integrada, instrucciones navegables y búsqueda",async()=>{const {guideTopics,searchGuide}=await import("../src/lib/user-guide.js");const t=guideTopics();assert.deepEqual(t.map(x=>x.id),["primeros-pasos","recepcion","taller","cotizacion","entrega"]);assert.ok(t.every(x=>x.steps.length>=2));assert.equal(searchGuide(t,"ZZZZ_NOT_FOUND").length,0);assert.ok(searchGuide(t,t[0].title).some(x=>x.id===t[0].id));const source=readFileSync("src/Layout.jsx","utf8");assert.ok(source.includes("<UserGuideDialog"));});
