import {test,expect} from '@playwright/test';
const ROOT='/Research-/';
const BASE=ROOT+'v3/';
const ARTICLE=BASE+'research/2026-11-local-ai-inference/01-colibri-moe-streaming/';

for(const width of [320,393,430]){
  test('mobile home keeps actions clear of decorative field and one native menu at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:852});
    await page.goto(ROOT);
    const homeMenu=page.locator('.mobile-menu summary');
    await expect(homeMenu).toBeVisible();
    await expect(page.locator('.mobile-menu')).toHaveCount(1);
    await expect(page.locator('.desktop-nav')).toBeHidden();
    const positions=await page.evaluate(()=>{
      const rect=sel=>document.querySelector(sel).getBoundingClientRect();
      const action=rect('.lf-hero .lf-button--primary');
      const search=rect('.lf-search-form input');
      const menu=rect('.mobile-menu summary');
      const field=document.querySelector('.liminal-field');
      return {actionHeight:action.height,searchHeight:search.height,menuHeight:menu.height,
        fieldPointer:getComputedStyle(field).pointerEvents,overflow:document.documentElement.scrollWidth-innerWidth};
    });
    expect(positions.actionHeight).toBeGreaterThanOrEqual(44);
    expect(positions.searchHeight).toBeGreaterThanOrEqual(44);
    expect(positions.menuHeight).toBeGreaterThanOrEqual(44);
    expect(positions.fieldPointer).toBe('none');
    expect(positions.overflow).toBeLessThanOrEqual(1);
    await homeMenu.click();
    await expect(page.locator('.mobile-menu')).toHaveAttribute('open','');
    await expect(page.locator('.mobile-menu__panel a')).toHaveCount(6);
    await homeMenu.click();
    await expect(page.locator('.mobile-menu')).not.toHaveAttribute('open','');
  });
}
test('topic disclosure lists every article in place without search or script',async({page})=>{
  await page.goto(BASE+'library/');
  const target=page.locator('.topic-exhibit[data-topic="模型推論與記憶體"]');
  await expect(target).toBeVisible();
  const count=await page.locator('#library-results li[data-topic="模型推論與記憶體"]').count();
  expect(count).toBeGreaterThan(0);
  await expect(target.locator('.topic-articles a').first()).not.toBeVisible();
  const initial=page.url();
  await target.locator('summary').click();
  await expect(target).toHaveAttribute('open','');
  await expect(target.locator('.topic-articles a')).toHaveCount(count);
  await expect(target.locator('.topic-articles a').first()).toBeVisible();
  expect(page.url()).toBe(initial);
  await expect(page.locator('#library-topic')).toHaveValue('');
});
test('topic articles work without JavaScript and keep direct article links',async({browser})=>{
  const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:360,height:780}});
  const page=await context.newPage();
  await page.goto(BASE+'library/');
  const target=page.locator('.topic-exhibit[data-topic="模型推論與記憶體"]');
  await target.locator('summary').click();
  await expect(target.locator('a').first()).toBeVisible();
  await target.locator('a').first().click();
  await expect(page.locator('.article-content')).not.toBeEmpty();
  await context.close();
});
test('local AI article is readable on mobile, has contextual gradient, not Markdown fences in preview',async({page})=>{
  await page.setViewportSize({width:393,height:852});
  await page.goto(ARTICLE);
  await expect(page.getByRole('heading',{level:1})).toContainText('記憶體不足時');
  await expect(page.locator('.reading-deck')).toContainText('固態硬碟');
  await expect(page.locator('.reading-deck')).not.toContainText('~~~');
  await expect(page.locator('.reading-deck')).not.toContainText('ready in 32s');
  const r=await page.evaluate(()=>{
    const side=document.querySelector('.reading-sidebar').getBoundingClientRect();
    const article=document.querySelector('.document').getBoundingClientRect();
    return {gap:article.top-side.bottom,background:getComputedStyle(document.querySelector('.reading-layout')).backgroundImage,overflow:document.documentElement.scrollWidth-innerWidth};
  });
  expect(r.gap).toBeLessThan(55);
  expect(r.background).toContain('radial-gradient');
  expect(r.overflow).toBeLessThanOrEqual(1);
});
