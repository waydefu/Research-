import {test,expect} from '@playwright/test';

// Historical filename retained so existing CI job selection still exercises the
// cross-route gate. The visual contract now belongs to LIMINAL FIELD.
const BASE='/Research-/v3/';
const ARTICLE=BASE+'research/2026-11-local-ai-inference/01-colibri-moe-streaming/';
const PAGES=[
  {name:'library',url:BASE+'library/',section:'library'},
  {name:'search',url:BASE+'search/',section:'search'},
  {name:'domain',url:BASE+'domains/2026-11-local-ai-inference/',section:'domain'},
  {name:'article',url:ARTICLE,section:'article'}
];

test.describe('LIMINAL FIELD shared shell across every research route',()=>{
  for(const p of PAGES){
    for(const width of [320,393,768,1440]){
      test(`${p.name} / ${width}px: readable type, semantic navigation, no sideways overflow`,async({page},testInfo)=>{
        await page.setViewportSize({width,height:900});
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.goto(p.url);

        await expect(page.locator('html')).toHaveAttribute('lang','zh-Hant-TW');
        await expect(page.locator('html')).toHaveAttribute('data-art-direction','liminal-field');
        await expect(page.locator('body')).toHaveClass(new RegExp('research-inner-'+p.section));
        await expect(page.locator('main#main h1').first()).toBeVisible();
        await expect(page.locator('header .brand-mark path')).toHaveCount(4);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href',new RegExp('^https://waydefu.github.io/Research-/v3/'));
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content','index,follow');

        const metrics=await page.evaluate(()=>{
          const header=document.querySelector('.global-header');
          const bodyFont=getComputedStyle(document.body).fontFamily;
          const headlineFont=getComputedStyle(document.querySelector('main h1')).fontFamily;
          return {
            bodyFont,headlineFont,
            pageWidth:document.documentElement.scrollWidth-innerWidth,
            headerHeight:header.getBoundingClientRect().height,
            links:[...header.querySelectorAll('nav a')].map(a=>a.getAttribute('href')),
            mainCount:document.querySelectorAll('main').length,
          };
        });
        expect(metrics.bodyFont).toContain('Noto Sans TC');
        expect(metrics.headlineFont).toContain('Noto Serif TC');
        expect(metrics.links).toContain(BASE+'search/');
        expect(metrics.links).toContain(BASE+'library/');
        expect(metrics.links).toContain(BASE+'atlas/');
        expect(metrics.links).toContain('/Research-/#method');
        expect(metrics.mainCount).toBe(1);
        expect(metrics.pageWidth,`${p.name} at ${width}px overflows`).toBeLessThanOrEqual(1);
        expect(metrics.headerHeight).toBeGreaterThanOrEqual(64);

        if(width<=768){
          await expect(page.locator('.global-header .desktop-nav')).toBeHidden();
          await expect(page.locator('.header-explore')).toBeVisible();
          const menu=page.locator('.mobile-menu');
          await expect(menu.locator('summary')).toBeVisible();
          const targets=await page.locator('.global-header .brand, .header-explore, .mobile-menu summary').evaluateAll(elements=>elements.map(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})));
          for(const target of targets){
            expect(target.height).toBeGreaterThanOrEqual(44);
            expect(target.width).toBeGreaterThanOrEqual(35);
          }
          await menu.locator('summary').click();
          await expect(menu).toHaveAttribute('open','');
          await expect(menu.getByRole('link',{name:'設計探索'})).toBeVisible();
          await expect(menu.getByRole('link',{name:'研究方法'})).toHaveAttribute('href','/Research-/#method');
          await menu.locator('summary').click();
        }else{
          await expect(page.locator('.global-header .desktop-nav')).toBeVisible();
          await expect(page.locator('.global-header .desktop-nav a:visible')).toHaveCount(4);
          await expect(page.locator('.mobile-menu')).toBeHidden();
        }
        if(width===393||width===1440) await page.screenshot({path:testInfo.outputPath('liminal-'+p.name+'-'+width+'.png'),fullPage:false});
      });
    }
  }

  test('no-JS article retains sources and keyboard-operable site navigation',async({browser})=>{
    const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:393,height:852}});
    const page=await context.newPage();
    await page.goto(ARTICLE);
    await expect(page.locator('article[data-pagefind-body]')).toBeVisible();
    await expect(page.locator('.article-content')).not.toBeEmpty();
    await expect(page.locator('.provenance .sha')).toBeVisible();
    await page.locator('.mobile-menu summary').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.mobile-menu')).toHaveAttribute('open','');
    await expect(page.locator('.mobile-menu__panel a')).toHaveCount(6);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    await context.close();
  });

  test('archive topic disclosure and search fields remain keyboard accessible',async({page})=>{
    await page.setViewportSize({width:393,height:852});
    await page.goto(BASE+'library/');
    const topic=page.locator('.topic-exhibit').first();
    await topic.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(topic).toHaveAttribute('open','');
    await expect(topic.locator('.topic-articles a').first()).toBeVisible();
    await page.goto(BASE+'search/');
    await page.locator('#search-term').focus();
    await expect(page.locator('#search-term')).toBeFocused();
    await expect(page.locator('#domain-filter')).toBeVisible();
  });
});
