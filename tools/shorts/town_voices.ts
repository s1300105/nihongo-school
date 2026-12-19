import { mkdir, writeFile, readFile } from "node:fs/promises";
import { speechUrl, voiceOfCaller } from "../../apps/web/src/lib/speech";

async function main() {
  const dest = process.argv[2];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!dest || !url) throw Error();
  await mkdir(dest, {recursive:true});
  for (const [town,place,start] of [[1,3,0],[2,3,2],[3,3,2],[4,6,0],[5,9,2],[6,9,2],[7,9,2],[8,9,2]]) {
    const file = 'content/syllabus/n5/places/'+town+'-'+place+'.json';
    const lines = JSON.parse(await readFile(file,'utf8')).call.lines;
    for (const i of (town===2?[0,1,2]:[0,1])) {
      const [who,text] = lines[start+i];
      const r = await fetch(speechUrl(url,text,voiceOfCaller(who)));
      if (!r.ok || !r.headers.get('content-type')?.startsWith('audio/')) throw Error();
      await writeFile(dest+'/'+town+'-'+i+'.mp3',Buffer.from(await r.arrayBuffer()));
      console.log(town,i,text);
    }
  }
}
main().catch(()=>{console.error('Check the public recordings and output folder.');process.exitCode=1});
