import {test,expect} from '@playwright/test';

const SEARCH='/Research-/v3/search/';
const pagefind='**/pagefind/pagefind.js';
const originalIndex='**/original-search-index.json';
const feedback=page=>page.locator('#search-feedback');
const links=page=>page.locator('#search-results a');
const fallback=page=>page.locator('#search-fallback');
const scope=(page,value)=>page.locator('input[name="search-scope"][value="'+value+'"]');
const submit=async(page,keyword)=>{
  await page.locator('#search-term').fill(keyword);
  await page.getByRole('button',{name:'搜尋',exact:true}).click();
};
const servePagefind=(page,body)=>page.route(pagefind,route=>route.fulfill({
  status:200,contentType:'text/javascript',body
}));

test('historical search loads independently and can recover from an index fetch failure',async({page})=>{
  let publicRequests=0,originalRequests=0;
  await page.route(pagefind,route=>{publicRequests++;return route.abort()});
  await page.route(originalIndex,route=>{
    originalRequests++;
    if(originalRequests===1)return route.fulfill({status:503,body:'temporarily unavailable'});
    return route.fulfill({json:{scope:'archived-original-markdown',documents:[{
      title:'歷史研究',publicTitle:'歷史研究',text:'研究內容與證據',group:'test',topic:'test',tags:[],
      href:'/Research-/v3/research/mock/',file:'research/mock.md',date:'2026-11-29'
    }]}});
  });
  await page.goto(SEARCH);
  await expect(feedback(page)).toContainText('輸入關鍵字');
  expect(publicRequests).toBe(0);
  expect(originalRequests).toBe(0);
  await scope(page,'original').check();
  await submit(page,'證據');
  await expect(feedback(page)).toContainText('搜尋發生錯誤');
  await expect(fallback(page)).toBeVisible();
  await submit(page,'證據');
  await expect(links(page)).toHaveCount(1);
  await expect(links(page).first()).toContainText('歷史原始研究｜未重新查證');
  await expect(fallback(page)).toBeHidden();
  expect(publicRequests).toBe(0);
  expect(originalRequests).toBe(2);
});

test('public index initialisation can be retried after options failure',async({page})=>{
  await servePagefind(page,`
    let attempts=0;
    export async function options(){if(++attempts===1)throw new Error('transient init error')}
    export async function search(){
      return {results:[{data:async()=>({url:'/Research-/v3/research/mock/',meta:{title:'公開研究'}})}]};
    }
  `);
  await page.goto(SEARCH);
  await submit(page,'研究');
  await expect(feedback(page)).toContainText('搜尋發生錯誤');
  await expect(fallback(page)).toBeVisible();
  await submit(page,'研究');
  await expect(links(page)).toHaveCount(1);
  await expect(feedback(page)).toContainText('找到 1 項結果');
  await expect(fallback(page)).toBeHidden();
});

test('first result page failure exposes retry and preserves unique pagination after recovery',async({page})=>{
  await servePagefind(page,`
    let first=true;
    export async function options(){}
    export async function search(){
      return {results:Array.from({length:27},(_,i)=>({
        data:async()=>{
          if(i===9&&first){first=false;throw new Error('transient result failure')}
          return {url:'/Research-/v3/research/mock-'+i+'/',meta:{title:'研究 '+i}};
        }
      }))};
    }
  `);
  await page.goto(SEARCH);
  await submit(page,'研究');
  await expect(feedback(page)).toContainText('載入這批研究失敗');
  await expect(links(page)).toHaveCount(0);
  await expect(fallback(page)).toBeVisible();
  await page.getByRole('button',{name:'重試載入研究'}).click();
  await expect(links(page)).toHaveCount(25);
  await expect(fallback(page)).toBeHidden();
  await page.getByRole('button',{name:'載入更多研究'}).click();
  await expect(links(page)).toHaveCount(27);
  await expect(feedback(page)).toContainText('已顯示 27 項');
  const urls=await links(page).evaluateAll(nodes=>nodes.map(node=>node.href));
  expect(new Set(urls).size).toBe(27);
});

test('switching scope with no keyword clears displayed results and discards pending result pages',async({page})=>{
  // A controlled deferred detail response permits deterministic out-of-order completion.
  await servePagefind(page,`
    export async function options(){}
    export async function search(query){
      return {results:[{data:async()=>{
        if(query==='等待'){
          await new Promise(resolve=>window.releaseSearchDetail=resolve);
          window.searchDetailReleased=true;
        }
        return {url:'/Research-/v3/research/mock/',meta:{title:'先前公開研究'}};
      }}]};
    }
  `);
  await page.goto(SEARCH);
  await submit(page,'研究');
  await expect(links(page)).toHaveCount(1);
  await page.locator('#search-term').clear();
  await scope(page,'original').check();
  await expect(links(page)).toHaveCount(0);
  await expect(feedback(page)).toContainText('歷史原文可能含過期資訊');
  await scope(page,'public').check();
  await submit(page,'等待');
  await expect.poll(()=>page.evaluate(()=>typeof window.releaseSearchDetail)).toBe('function');
  await page.locator('#search-term').clear();
  await scope(page,'original').check();
  await page.evaluate(()=>window.releaseSearchDetail());
  await expect.poll(()=>page.evaluate(()=>window.searchDetailReleased)).toBe(true);
  await expect(links(page)).toHaveCount(0);
  await expect(feedback(page)).toContainText('歷史原文可能含過期資訊');
  await expect(page.locator('#search-load-more')).toBeHidden();
});
