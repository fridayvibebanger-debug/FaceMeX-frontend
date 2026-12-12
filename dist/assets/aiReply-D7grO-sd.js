import{e as l}from"./index-Dp6h6UhQ.js";async function p(r){const{context:o,userMessage:a,tone:i="casual",maxLength:s=150}=r,c=`You are an AI assistant helping to draft a reply in a messaging conversation. 

Recent conversation:
${o.slice(-3).map(e=>`${e.sender}: ${e.content}`).join(`
`)}

The last message you received was: "${a}"

${{professional:"Write in a professional, polite tone suitable for business communication.",casual:"Write in a casual, friendly tone.",friendly:"Write in a warm, friendly tone."}[i]}

Draft a brief, natural reply (max ${s} characters). Be helpful but not overly formal. Don't ask questions unless it makes sense. Don't mention you're an AI.`;try{const e=await l.postViaSameOriginProxy("/api/ai/reply",{messages:[{role:"user",content:c}],task:"general_chat"}),n=((e==null?void 0:e.response)||(e==null?void 0:e.content)||(e==null?void 0:e.text)||"").toString().trim();if(!n)throw new Error("No reply generated");return n.length>s?n.substring(0,s-3)+"...":n}catch(e){console.error("AI reply generation failed:",e);let n="Please try again.";if(e instanceof Error&&e.message)try{const t=JSON.parse(e.message);n=(t==null?void 0:t.error)||(t==null?void 0:t.message)||e.message}catch{n=e.message}throw new Error(`Failed to generate AI reply. ${n}`)}}export{p as g};
