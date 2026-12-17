import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';

test('the same avatar indices load from local files, packed production assets and pre-decoded HTTP',async()=>{
 const source='assets/routes/bund-lujiazui/people/lod-indices.bin';
 const bytes=readFileSync(new URL('../dist/'+source,import.meta.url));
 const document=globalThis.document,fetch=globalThis.fetch,decoder=globalThis.DecompressionStream;
 try{
  globalThis.document={getElementById:id=>id==='packed-road-surveys'?{textContent:JSON.stringify([source])}:null};
  const {fetchSurveyBuffer}=await import('../src/map-tile-json.js?test-indices');
  for(const [path,expected,data]of [['local.bin','local.bin',bytes],[source,source+'.gz',bytes],
   [source+'?v=2',source+'.gz?v=2',gzipSync(bytes)],[source,source+'.gz',gzipSync(bytes)]]){
   globalThis.fetch=async(url,options)=>{
    assert.equal(url,expected);assert.equal(options.cache,'no-cache');
    return new Response(data);
   };
   const result=await fetchSurveyBuffer(path,{cache:'no-cache'});
   assert.ok(bytes.equals(Buffer.from(result)));
   if(path.includes('?'))globalThis.DecompressionStream=undefined;
  }
  globalThis.fetch=async()=>new Response(null,{status:404});
  await assert.rejects(fetchSurveyBuffer(source),/读取失败/);
 }finally{
  globalThis.fetch=fetch;globalThis.DecompressionStream=decoder;
  if(document===undefined)delete globalThis.document;else globalThis.document=document;
 }
});
