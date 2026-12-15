const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {test} = require('node:test');
const source = readFileSync(join(__dirname, '..', 'revision-iphone.user.js'), 'utf8');
const layoutCode = source.slice(source.indexOf('  function displayLayout('), source.indexOf('  function queueResize('));
const layout = new Function('logicalWidth','logicalHeight',layoutCode+'\nreturn displayLayout;')(320,240);
test('ratio et position dans les limites visibles',()=>{
 for(const [w,h] of [[390,844],[375,220],[844,390],[320,180],[80,60]])
 for(const [offsetX,offsetY] of [[0,0],[-1200,0],[1200,1200]]) {
  const r=layout({width:408,offsetX,offsetY},w,h);
  assert.ok(Math.abs(r.width/r.height-4/3)<1e-10);
  assert.ok(r.left>=0 && r.top>=0 && r.left+r.width<=w+1e-9 && r.top+r.height<=h+1e-9);
 }
});
test('migration unique et préservation de l’historique',()=>{
 const code=source.slice(source.indexOf('  function loadPreferences()'),source.indexOf('  const settings ='));
 const read=saved=>new Function('localStorage','storageKey','within','defaults','target','logicalWidth','logicalHeight','mathDemoChapters',code+'\nreturn loadPreferences();')(
 {getItem:()=>JSON.stringify(saved)},'test',(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b,
 {width:408,height:306,targetWidth:68,offsetX:0,offsetY:0,displaySizing:2,unit:'RAD',history:[],mathDemoChapter:'logarithmes'},
 {width:68,height:51},320,240,new Map([['logarithmes',{}]]));
 const a=read({width:342,height:258,unit:'DEG',history:[{expression:'2+2',value:4}],mathDemoOptedOut:true});
 assert.equal(a.width,408);assert.equal(a.height,306);assert.equal(a.unit,'DEG');assert.equal(a.history[0].value,4);assert.equal(a.mathDemoEnabled,false);
 const b=read({...a,mathDemoOptedOut:!a.mathDemoEnabled});assert.deepEqual(a,b);
 assert.equal(read(null).width,408);assert.equal(read({width:'bad'}).width,408);
});