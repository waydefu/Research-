import {test,expect} from '@playwright/test';
const ROOT='/Research-/',V3=ROOT+'v3/';
const RESEARCH=V3+'research/';

test('one canonical Astro homepage offers real research discovery',async({page})=>{
  await page.goto(ROOT);
  await expect(page.locator('html')).toHaveAttribute('lang','zh-Hant-TW');
  await expect(page.locator('main#main[data-site-home]')).toBeVisible();
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('#home h1')).toBeVisible();
  for(const section of ['explore','featured','method']){
    await expect(page.locator('#'+section)).toBeVisible();
    expect((await page.locator('#'+section).innerText()).trim().length).toBeGreaterThan(20);
  }
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://waydefu.github.io/Research-/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content','index,follow');
  await expect(page.locator('meta[http-equiv="refresh"]')).toHaveCount(0);
  await expect(page.locator('#explore a[href="'+V3+'library/"]')).not.toHaveCount(0);
  await expect(page.locator('a[href="'+V3+'search/"]')).not.toHaveCount(0);
  await expect(page.locator('#featured a[href^="'+RESEARCH+'"]')).not.toHaveCount(0);
  const generatedAssets=await page.locator('link[rel="stylesheet"][href*="/v3/_astro/"]').count();
  expect(generatedAssets,'canonical root must use the Astro-generated asset pipeline').toBeGreaterThan(0);
});

test('secondary V3 entry stays noindex and redirects to canonical root',async({page,request})=>{
  const response=await request.get(V3);
  expect(response.ok()).toBe(true);
  const redirect=await response.text();
  expect(redirect).toContain('name="robots" content="noindex,follow"');
  expect(redirect).toContain('url=/Research-/');
  expect(redirect).toContain('href="https://waydefu.github.io/Research-/"');
  await page.goto(V3);
  await expect(page).toHaveURL(/\/Research-\/$/);
  await expect(page.locator('main#main[data-site-home]')).toBeVisible();
});

test('retired V2 entry forwards to the single research archive without its own site',async({page})=>{
  await page.goto(V3+'library/');
  await expect(page.locator('#library-results a').first()).toBeVisible();
  await page.goto(ROOT+'v2/');
  await expect(page).toHaveURL(/\/Research-\/v3\/library\//);
  await expect(page.locator('#library-results a').first()).toBeVisible();
});

test('no-JS public root keeps original research article links',async({browser})=>{
  const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:393,height:852}});
  try{
    const page=await context.newPage();
    await page.goto(ROOT);
    await expect(page.locator('main#main[data-site-home]')).toBeVisible();
    await expect(page.locator('#explore a[href="'+V3+'library/"]')).toBeVisible();
    await expect(page.locator('#method')).toBeVisible();
    const article=page.locator('#featured a[href^="'+RESEARCH+'"]').first();
    await expect(article).toBeVisible();
    await article.click();
    await expect(page).toHaveURL(new RegExp('/Research-/v3/research/'));
    await expect(page.locator('article[data-pagefind-body]')).toBeVisible();
  }finally{
    await context.close();
  }
});

for(const width of [320,393,768,1440]){
  test('single Astro home remains readable without horizontal overflow at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:852});
    await page.goto(ROOT);
    await expect(page.locator('#home h1')).toBeVisible();
    await expect(page.locator('#explore a[href="'+V3+'library/"]')).toBeVisible();
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    expect(overflow,'site extends beyond viewport at '+width+'px').toBeLessThanOrEqual(1);
  });
}
