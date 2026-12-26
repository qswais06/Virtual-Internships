"use client";
import { TEST_HELPERS, type Task } from "@/lib/sprint/content";

// Runs a student's code in a hidden frame with its own empty origin and no network, inside a
// worker that is stopped after three seconds. It can never touch the page or freeze it.
export type Result = { name: string; ok: boolean; error?: string };
export function runTests(task: Task, code: string): Promise<{ results: Result[]; error?: string }> {
  const worker = `onmessage=function(e){var d=e.data,out=[];for(var i=0;i<d.tests.length;i++){var t=d.tests[i];try{new Function(d.help+"\\n"+d.code+"\\n;"+t.body)();out.push({name:t.name,ok:true})}catch(x){out.push({name:t.name,ok:false,error:String(x&&x.message||x).slice(0,300)})}}postMessage(out)}`;
  const html = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:"><script>onmessage=function(e){if(e.source!==parent)return;var w=new Worker(URL.createObjectURL(new Blob([e.data.worker]))),t=setTimeout(function(){w.terminate();parent.postMessage({lx:e.data.id,error:"Your code ran for more than three seconds. Is there a loop that never ends?"},"*")},3000);w.onmessage=function(m){clearTimeout(t);w.terminate();parent.postMessage({lx:e.data.id,results:m.data},"*")};w.onerror=function(m){m.preventDefault();clearTimeout(t);w.terminate();parent.postMessage({lx:e.data.id,error:String(m.message)},"*")};w.postMessage(e.data.job)}<\/script>`;
  return new Promise(resolve => {
    const id = crypto.randomUUID(), f = document.createElement("iframe");
    f.setAttribute("sandbox", "allow-scripts"); f.style.display = "none"; f.srcdoc = html;
    const end = (r: { results: Result[]; error?: string }) => { clearTimeout(late); removeEventListener("message", on); f.remove(); resolve(r); };
    const on = (e: MessageEvent) => {
      if (e.source !== f.contentWindow || e.data?.lx !== id) return;
      const rs = Array.isArray(e.data.results) ? (e.data.results as Result[]) : [];
      end({ results: task.tests.map(t => rs.find(r => r.name === t.name) ?? { name: t.name, ok: false }), error: e.data.error });
    };
    const late = setTimeout(() => end({ results: [], error: "The tests did not start. Try again." }), 6000);
    addEventListener("message", on);
    f.onload = () => f.contentWindow!.postMessage({ id, worker, job: { help: TEST_HELPERS, code, tests: task.tests.map(({ name, body }) => ({ name, body })) } }, "*");
    document.body.append(f);
  });
}
