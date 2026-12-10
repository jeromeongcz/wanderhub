// One lifecycle for the client's asynchronous actions (Phase 4, CR-SP-006). Creative Studio and Scene Production both use it:
// begin (show the busy state and clear old messages), run the request, record a failure, and always end (clear the busy state and
// refresh). Each studio supplies its own state setters, so the messages stay where that studio shows them.
export type Lifecycle={begin:()=>void;fail:(message:string)=>void;end:()=>void};

export async function runLifecycle(lifecycle:Lifecycle,work:()=>Promise<void>,fallback:string){
  lifecycle.begin();
  try{await work();}
  catch(error){lifecycle.fail(error instanceof Error?error.message:fallback);}
  finally{lifecycle.end();}
}
