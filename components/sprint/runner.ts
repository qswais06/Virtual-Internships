"use client";
import { TEST_HELPERS } from "@/lib/sprint/content";
import { PRACTICE } from "@/lib/sprint/practice";

// Runs a student's code in a hidden frame with its own empty origin and no network, inside a
// worker that is stopped after a few seconds. It can never touch the page or freeze it.
// Tests may use await. What a test gives back with return comes out as value.
export type Result = { name: string; ok: boolean; error?: string; value?: unknown };
export type Ran = { results: Result[]; error?: string };
type Job = { tests: { name: string; body: string }[] };
export function runTests({ tests }: Job, code: string, { help = "", seconds = 3 }: { help?: string; seconds?: number } = {}): Promise<Ran> {
  // the code alone first, so a typing mistake is reported once and not for every test
  const worker = `var A=Object.getPrototypeOf(async function(){}).constructor;onmessage=async function(e){var d=e.data,out=[];try{new A(d.code)}catch(x){postMessage({error:"The computer cannot read this yet: "+String(x&&x.message||x).slice(0,200)+". Look for a missing bracket, quote or comma."});return}for(var i=0;i<d.tests.length;i++){var t=d.tests[i];try{var v=await new A(d.help+"\\n"+d.code+"\\n;"+t.body)();out.push({name:t.name,ok:true,value:v===undefined?undefined:JSON.parse(JSON.stringify(v))})}catch(x){out.push({name:t.name,ok:false,error:String(x&&x.message||x).slice(0,300)})}}postMessage({results:out})}`;
  const html = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:"><script>onmessage=function(e){if(e.source!==parent)return;var w=new Worker(URL.createObjectURL(new Blob([e.data.worker]))),t=setTimeout(function(){w.terminate();parent.postMessage({lx:e.data.id,error:"Your code ran for more than "+e.data.seconds+" seconds. Is there a loop that never ends, or an await that never gets an answer?"},"*")},e.data.seconds*1000);w.onmessage=function(m){clearTimeout(t);w.terminate();parent.postMessage({lx:e.data.id,results:m.data.results,error:m.data.error},"*")};w.onerror=function(m){m.preventDefault();clearTimeout(t);w.terminate();parent.postMessage({lx:e.data.id,error:String(m.message)},"*")};w.postMessage(e.data.job)}<\/script>`;
  return new Promise(resolve => {
    const id = crypto.randomUUID(), f = document.createElement("iframe");
    f.setAttribute("sandbox", "allow-scripts"); f.style.display = "none"; f.srcdoc = html;
    const end = (r: Ran) => { clearTimeout(late); removeEventListener("message", on); f.remove(); resolve(r); };
    const on = (e: MessageEvent) => {
      if (e.source !== f.contentWindow || e.data?.lx !== id) return;
      const rs = Array.isArray(e.data.results) ? (e.data.results as Result[]) : [];
      end({ results: e.data.error ? [] : tests.map(t => rs.find(r => r.name === t.name) ?? { name: t.name, ok: false }), error: e.data.error });
    };
    const late = setTimeout(() => end({ results: [], error: "The tests did not start. Try again." }), seconds * 1000 + 3000);
    addEventListener("message", on);
    f.onload = () => f.contentWindow!.postMessage({ id, worker, seconds, job: { help: `${TEST_HELPERS}\n${PRACTICE}\n${help}`, code, tests: tests.map(({ name, body }) => ({ name, body })) } }, "*");
    document.body.append(f);
  });
}
