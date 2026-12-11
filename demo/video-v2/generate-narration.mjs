// Run with OPENAI_API_KEY set. This only sends this video's public script for TTS.
import {readFile,mkdir,writeFile,access} from 'node:fs/promises';
const base=new URL('./',import.meta.url),story=JSON.parse(await readFile(new URL('storyboard.json',base),'utf8'));
const key=process.env.OPENAI_API_KEY??process.env.openai_key;
if(!key)throw new Error('Set OPENAI_API_KEY');
await mkdir(new URL('audio/',base),{recursive:true});
const instructions='You are narrating a thoughtful software product demo. Use a warm, natural, confident conversational voice. Clear neutral English. About 145 words per minute, unhurried, with short pauses at sentence boundaries. Explain the story to one interested developer. Avoid an announcer or sales pitch voice. Say TraceMind as Trace Mind, Codex as Code-ex, and Relate as ree-late. Keep the same voice, pacing and volume throughout. Do not add any words that are not in the script.';
for(const [index,scene] of story.entries()){
 const path=new URL(`audio/${String(index).padStart(2,'0')}-${scene.id}.wav`,base);
 try{await access(path);console.log(`${scene.id}: existing audio retained`);continue;}catch{}
 const response=await fetch('https://api.openai.com/v1/audio/speech',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-4o-mini-tts',voice:'cedar',input:scene.narration,instructions,response_format:'wav'}),signal:AbortSignal.timeout(90000)});
 if(!response.ok){let error={};try{error=await response.json();}catch{}throw new Error(`Speech request failed (${response.status}): ${error.error?.message??'Unavailable'}`);}
 const audio=Buffer.from(await response.arrayBuffer());
 // The streaming speech response uses unknown RIFF/data sizes. Finalize them.
 if(audio.toString('ascii',0,4)==='RIFF'){
  audio.writeUInt32LE(audio.length-8,4);
  for(let at=12;at+8<=audio.length;){const size=audio.readUInt32LE(at+4);if(audio.toString('ascii',at,at+4)==='data'){audio.writeUInt32LE(audio.length-at-8,at+4);break;}at+=8+size+(size%2);}
 }
 await writeFile(path,audio);console.log(`${scene.id}: ${audio.length} bytes`);
}
