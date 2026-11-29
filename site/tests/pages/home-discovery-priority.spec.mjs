import {test,expect} from '@playwright/test';

const ROOT='/Research-/',LIBRARY=ROOT+'v3/library/',SEARCH=ROOT+'v3/search/';

for(const width of [320,360,393,430,768]){
  test(`mobile entry points stay actionable, readable and accessible at ${width}px`,async({page})=>{
    await page.setViewportSize({width,height:852});
    await page.goto(ROOT);
    const catalog=page.locator('.lf-hero .lf-button--primary');
    const search=page.locator('.lf-search-form button');
    await expect(page.locator('main#main[data-site-home]')).toBeVisible();
    await expect(page.locator('.liminal-field__fallback')).toBeAttached();
    await expect(page.locator('.liminal-field')).toHaveAttribute('aria-hidden','true');
    await expect(catalog).toBeVisible();
    await expect(search).toBeVisible();
    await expect(catalog).toHaveAttribute('href',LIBRARY);
    await expect(page.locator('.lf-search-form')).toHaveAttribute('action',SEARCH);

    const result=await page.evaluate(()=>{
      const bounds=s=>document.querySelector(s).getBoundingClientRect();
      const tap=bounds('.lf-hero .lf-button--primary');
      const submit=bounds('.lf-search-form button');
      const input=bounds('.lf-search-form input');
      const menu=bounds('.mobile-menu summary');
      const nav=bounds('.global-header__inner');
      return {tapHeight:tap.height,submitHeight:submit.height,inputHeight:input.height,menuHeight:menu.height,
        navHeight:nav.height,overflow:document.documentElement.scrollWidth-innerWidth,
        bodyFont:parseFloat(getComputedStyle(document.body).fontSize)};
    });
    expect(result.tapHeight).toBeGreaterThanOrEqual(44);
    expect(result.submitHeight).toBeGreaterThanOrEqual(44);
    expect(result.inputHeight).toBeGreaterThanOrEqual(44);
    expect(result.menuHeight).toBeGreaterThanOrEqual(44);
    expect(result.bodyFont).toBeGreaterThanOrEqual(16);
    expect(result.overflow).toBeLessThanOrEqual(1);
    await catalog.click();
    await expect(page).toHaveURL(LIBRARY);
    await expect(page.getByRole('heading',{level:1,name:/想了解一項技術/})).toBeVisible();
  });
}

test('desktop promotes the full archive, search, design and an honest method anchor',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto(ROOT);
  const nav=page.locator('.global-header .desktop-nav a');
  await expect(nav).toHaveCount(4);
  expect(await nav.allTextContents()).toEqual(['研究典藏','全文搜尋','設計探索','研究方法']);
  await expect(nav.first()).toHaveAttribute('href',LIBRARY);
  await expect(nav.last()).toHaveAttribute('href',ROOT+'#method');
  await expect(page.locator('#method')).toBeAttached();
});

test('hero paths are distinct and search carries the entered query to the search page',async({page})=>{
  await page.setViewportSize({width:393,height:852});
  await page.goto(ROOT);
  await expect(page.locator('.lf-hero .lf-button--primary')).toHaveAttribute('href',LIBRARY);
  await expect(page.locator('.lf-hero .lf-button--quiet')).toHaveAttribute('href',SEARCH);
  await page.locator('#lf-home-search').fill('AI 代理');
  await page.locator('.lf-search-form button').click();
  await expect(page).toHaveURL(/\/Research-\/v3\/search\/\?q=/);
  expect(new URL(page.url()).searchParams.get('q')).toBe('AI 代理');
});

test('home follows a clear hierarchy from observation to evidence',async({page})=>{
  await page.goto(ROOT);
  const hierarchy=await page.locator('main .lf-chapter').evaluateAll(nodes=>nodes.map(n=>n.id));
  expect(hierarchy).toEqual(['home','explore','featured','method']);
  await expect(page.locator('.lf-path')).toHaveCount(3);
  await expect(page.locator('.lf-domain-links a')).toHaveCount(6);
  await expect(page.locator('.lf-feature-list .lf-feature')).toHaveCount(3);
  const featured=await page.locator('.lf-feature h3 a').evaluateAll(els=>els.map(a=>a.getAttribute('href')));
  expect(featured.every(href=>href.startsWith(ROOT+'v3/research/'))).toBe(true);
  await expect(page.locator('.lf-featured__foot a')).toHaveAttribute('href',LIBRARY);
  await expect(page.locator('.lf-method-list li')).toHaveCount(3);
});

test('native mobile menu and footer point to real destinations',async({page})=>{
  await page.setViewportSize({width:393,height:852});
  await page.goto(ROOT);
  const menu=page.locator('.mobile-menu');
  await menu.locator('summary').click();
  await expect(menu).toHaveAttribute('open','');
  await expect(menu.locator('a[href="'+LIBRARY+'"]')).toBeVisible();
  await expect(menu.locator('a[href="'+SEARCH+'"]')).toBeVisible();
  await expect(menu.locator('a[href="'+ROOT+'#method"]')).toBeVisible();
  await expect(page.locator('.global-footer a[href="'+LIBRARY+'"]')).toHaveCount(1);
  await expect(page.locator('.lf-chapter-nav a')).toHaveCount(4);
});

test('full research and category destinations remain accessible without JavaScript',async({browser})=>{
  const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:393,height:852}});
  const page=await ctx.newPage();
  await page.goto(ROOT);
  await expect(page.locator('.liminal-field__fallback')).toBeVisible();
  await expect(page.locator('.lf-hero .lf-button--primary')).toBeVisible();
  await expect(page.locator('.lf-domain-links a')).toHaveCount(6);
  await page.locator('.lf-domain-links a').first().click();
  await expect(page.locator('.domain-introduction h1')).toBeVisible();
  await ctx.close();
});
