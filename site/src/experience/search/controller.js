// Search scopes are independent. This module owns async query isolation,
// lazy index loading, retryable pagination and the DOM state transitions.
export function bootSearch({document,queryString,base,importPublicApi,fetchOriginalIndex}){
  const form=document.getElementById('search-form');
  const input=document.getElementById('search-term');
  const scopes=[...document.querySelectorAll('input[name="search-scope"]')];
  const selectedScope=()=>scopes.find(r=>r.checked)?.value||'public';
  const domain=document.getElementById('domain-filter');
  const topic=document.getElementById('topic-filter');
  const tag=document.getElementById('tag-filter');
  const feedback=document.getElementById('search-feedback');
  const list=document.getElementById('search-results');
  const loadMore=document.getElementById('search-load-more');
  const PAGE_SIZE=25;
  const fallback=document.getElementById('search-fallback');
  let matches=[],shown=0,serial=0,loading=false;
  let publicIndexPromise,originalIndexPromise;
  const norm=value=>String(value||'').normalize('NFKC').toLocaleLowerCase('zh-TW');
  // Each index is loaded only when its scope is queried. Cache the pending
  // work too: overlapping searches must not initialise/download it twice.
  function loadPublicIndex(){
    if(!publicIndexPromise){
      const attempt=(async()=>{
        const api=await importPublicApi();
        await api.options({baseUrl:base});
        return api;
      })();
      publicIndexPromise=attempt;
      attempt.catch(()=>{if(publicIndexPromise===attempt)publicIndexPromise=undefined;});
    }
    return publicIndexPromise;
  }
  function loadOriginalDocs(){
    if(!originalIndexPromise){
      const attempt=(async()=>{
        const response=await fetchOriginalIndex();
        if(!response.ok)throw new Error('原文索引無法載入');
        const index=await response.json();
        if(index.scope!=='archived-original-markdown'||!Array.isArray(index.documents))throw new Error('原文索引格式錯誤');
        return index.documents;
      })();
      originalIndexPromise=attempt;
      attempt.catch(()=>{if(originalIndexPromise===attempt)originalIndexPromise=undefined;});
    }
    return originalIndexPromise;
  }
  function snippet(doc,terms){
    const text=String(doc.displayText||doc.text||'').replace(/[\r\n\t]+/g,' ').replace(/[#*`>\[\]]/g,' ').replace(/\s+/g,' ').trim();
    const at=terms.length?norm(text).indexOf(terms[0]):-1;
    const start=Math.max(0,at<0?0:at-45);
    return (start?'…':'')+text.slice(start,start+160)+(text.length>start+160?'…':'');
  }
  const params=new URLSearchParams(queryString);
  if(params.get('q'))input.value=params.get('q');
  if(params.get('scope')==='original')scopes.find(r=>r.value==='original').checked=true;
  for(const [field,key] of [[domain,'domain'],[topic,'topic'],[tag,'tag']]){
    if(params.has(key)&&[...field.options].some(option=>option.value===params.get(key)))field.value=params.get(key);
  }
  async function appendNextPage(){
    if(loading||shown>=matches.length)return;
    loading=true;loadMore.disabled=true;
    const current=serial,chunk=matches.slice(shown,shown+PAGE_SIZE);
    try{
      // Pagefind provides all result refs, but loads details only for this page.
      const results=await Promise.all(chunk.map(result=>result.data()));
      if(current!==serial)return;
      const fragment=document.createDocumentFragment();
      for(const r of results){
        const li=document.createElement('li');
        const a=document.createElement('a');
        a.href=r.url;
        const copy=document.createElement('span');
        copy.className='doc-row-copy';
        const title=document.createElement('strong');
        title.textContent=r.meta?.title||r.url;
        const summary=document.createElement('span');
        summary.textContent=(r.plain_excerpt||r.excerpt||'').replace(/<[^>]*>/g,'').slice(0,175);
        const detail=document.createElement('small');
        detail.textContent=r.originalFile?'歷史原始研究｜未重新查證｜'+r.originalFile+'｜'+(r.originalDate||'日期未知'):'查看研究原文與來源 ↗';
        copy.append(title,summary,detail);
        a.append(copy);li.append(a);fragment.append(li);
      }
      list.append(fragment);
      shown+=results.length;
      loadMore.textContent='載入更多研究';
      loadMore.hidden=shown>=matches.length;
      fallback.hidden=true;
      feedback.textContent='找到 '+matches.length+' 項結果（已顯示 '+shown+' 項）。';
    }catch{
      if(current!==serial)return;
      // Keep the same offset so retrying neither drops nor duplicates rows.
      loadMore.textContent='重試載入研究';
      loadMore.hidden=false;
      if(shown===0)fallback.hidden=false;
      feedback.textContent='載入這批研究失敗，請再試一次；若仍失敗可重新整理頁面。已顯示 '+shown+' 項。';
    }finally{
      if(current===serial){loading=false;loadMore.disabled=false;}
    }
  }
  async function search(event){
    if(event)event.preventDefault();
    const current=++serial;
    matches=[];shown=0;loading=false;
    loadMore.hidden=true;loadMore.disabled=false;
    loadMore.textContent='載入更多研究';
    const query=input.value.trim(),scope=selectedScope(),filters={};
    if(domain.value)filters.domain=domain.value;
    if(topic.value)filters.topic=topic.value;
    if(tag.value)filters.tag=tag.value;
    list.replaceChildren();
    if(!query&&!Object.keys(filters).length){
      feedback.textContent=scope==='original'?'歷史原文可能含過期資訊；請輸入關鍵字或選擇分類。':'輸入關鍵字或選擇分類，搜尋公開閱讀頁面。';
      return;
    }
    feedback.textContent='搜尋中……';
    try{
      if(scope==='original'){
        const docs=await loadOriginalDocs();
        if(current!==serial)return;
        const terms=norm(query).split(/\s+/).filter(Boolean);
        const found=docs.filter(doc=>{
          if(filters.domain&&doc.group!==filters.domain)return false;
          if(filters.topic&&doc.topic!==filters.topic)return false;
          if(filters.tag&&!doc.tags.includes(filters.tag))return false;
          const text=norm(doc.title+' '+doc.publicTitle+' '+doc.text+' '+(doc.displayText||''));
          return terms.every(term=>text.includes(term));
        });
        matches=found.map(doc=>({data:async()=>({
          url:doc.href,meta:{title:doc.displayPublicTitle||doc.publicTitle},
          plain_excerpt:snippet(doc,terms),originalFile:doc.file,originalDate:doc.date
        })}));
      }else{
        const searchApi=await loadPublicIndex();
        if(current!==serial)return;
        const response=await searchApi.search(query||null,{filters});
        if(current!==serial)return;
        matches=response.results;
      }
      if(!matches.length){
        fallback.hidden=true;
        feedback.textContent='找到 0 項結果。可修改關鍵字或移除篩選條件。';
        return;
      }
      await appendNextPage();
    }catch{
      if(current!==serial)return;
      feedback.textContent='搜尋發生錯誤，請再試一次；若仍失敗，請重新整理頁面或使用完整研究目錄。';
      fallback.hidden=false;
    }
  }
  loadMore.addEventListener('click',appendNextPage);
  form.addEventListener('submit',search);
  // Register handlers before any asynchronous index requests. Switching
  // scopes always invalidates pending results, even with an empty query.
  scopes.forEach(r=>r.addEventListener('change',search));
  fallback.hidden=true;
  const ready=search();
  return {ready,search,appendNextPage};
}
