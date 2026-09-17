function e(){let e=async(e,i)=>{switch(i){case`txt`:return t(e);case`markdown`:return n(e);case`pdf`:return r(e);default:return t(e)}},t=async e=>{let t=[];t.push(`Conversation: ${e.title}`),t.push(`Date: ${e.createdAt.toLocaleDateString()}`),t.push(`=`.repeat(50)),t.push(``);for(let n of e.messages){let e=n.role===`user`?`You`:`AI`,r=n.timestamp.toLocaleTimeString();t.push(`[${e}] (${r}):`),t.push(n.content),n.citations.length>0&&t.push(`  Sources: ${n.citations.map(e=>`Page ${e.pageNumber}`).join(`, `)}`),t.push(``)}return[{blob:new Blob([t.join(`
`)],{type:`text/plain;charset=utf-8`}),filename:`${e.title.replace(/[^a-z0-9]/gi,`_`)}.txt`}]},n=async e=>{let t=[];t.push(`# ${e.title}`),t.push(``),t.push(`*Date: ${e.createdAt.toLocaleDateString()}*`),t.push(``),t.push(`---`),t.push(``);for(let n of e.messages){if(n.role===`user`?t.push(`## You`):t.push(`## AI Assistant`),t.push(``),t.push(n.content),t.push(``),n.citations.length>0){t.push(`**Sources:**`);for(let e of n.citations)t.push(`- Page ${e.pageNumber}: "${e.textSnippet.substring(0,80)}..."`);t.push(``)}t.push(`---`),t.push(``)}return[{blob:new Blob([t.join(`
`)],{type:`text/markdown;charset=utf-8`}),filename:`${e.title.replace(/[^a-z0-9]/gi,`_`)}.md`}]},r=async e=>{let t=i(e);return[{blob:new Blob([t],{type:`text/html;charset=utf-8`}),filename:`${e.title.replace(/[^a-z0-9]/gi,`_`)}.html`}]},i=e=>{let t=e.messages.map(e=>{let t=e.role===`user`?`You`:`AI`,n=e.role===`user`?`#e3f2fd`:`#f5f5f5`,r=e.citations.length>0?`<div style="margin-top:8px;padding:8px;background:#fff3e0;border-radius:4px;font-size:12px">
                <strong>Sources:</strong> ${e.citations.map(e=>`Page ${e.pageNumber}`).join(`, `)}
              </div>`:``;return`
          <div style="margin:12px 0;padding:12px;background:${n};border-radius:8px">
            <div style="font-weight:bold;margin-bottom:4px">${t}</div>
            <div style="white-space:pre-wrap">${e.content}</div>
            ${r}
          </div>`}).join(``);return`<!DOCTYPE html>
<html><head><title>${e.title}</title>
<style>body{font-family:sans-serif;max-width:800px;margin:0 auto;padding:20px}</style>
</head><body>
<h1>${e.title}</h1>
<p>Date: ${e.createdAt.toLocaleDateString()}</p>
<hr/>
${t}
</body></html>`};return{exportConversation:e}}export{e as createAiChatExportEngine};