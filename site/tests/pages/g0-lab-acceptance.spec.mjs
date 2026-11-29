import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// G0 automated *lab* acceptance. The Chromium viewport/touch results are NOT
// Android/iOS hardware validation, nor subjective visual signoff.
const ROOT='/Research-/';
const CASES=[
  {name:'home',path:ROOT,selector:'main#main[data-site-home] #home h1'},
  {name:'library',path:ROOT+'v3/library/',selector:'#library-results li a'},
  {name:'search',path:ROOT+'v3/search/',selector:'#search-form input[type="search"]'},
  {name:'article',path:ROOT+'v3/research/2026-11-universal-web-engine/17-arctic-waters-threejs-creative-workflow/',selector:'article[data-pagefind-body] .provenance'}
];
const sizes=[
  {width:320,height:720},
  {width:360,height:780},
  {width:393,height:852},
  {width:430,height:932},
  {width:768,height:1024},
  {width:1440,height:900}
];

for(const size of sizes){
  test('G0 Chromium viewport evidence '+size.width+'px across all four page types',async({page},testInfo)=>{
    await page.setViewportSize(size);
    for(const item of CASES){
      await page.goto(item.path);
      await expect(page.locator('html')).toHaveAttribute('lang','zh-Hant-TW');
      await expect(page.getByRole('heading',{level:1})).toHaveCount(1);
      await expect(page.getByRole('heading',{level:1})).toBeVisible();
      await expect(page.locator(item.selector).first()).toBeVisible();
      // The desktop navigation is intentionally excluded from the accessibility
      // tree at mobile widths; assert the actual accessible disclosure instead.
      await expect(page.locator('.global-header nav.desktop-nav[aria-label="主要導覽"]')).toHaveCount(1);
      if(size.width<=900){
        const menu=page.locator('.global-header details.mobile-menu');
        await expect(menu.locator('summary')).toBeVisible();
        await menu.locator('summary').click();
        await expect(page.getByRole('navigation',{name:'手機主要導覽'})).toBeVisible();
        await menu.locator('summary').click();
        await expect(menu).not.toHaveAttribute('open');
      }else{
        await expect(page.getByRole('navigation',{name:'主要導覽'})).toBeVisible();
      }
      await expect(page.locator('a.skip[href="#main"]')).toHaveCount(1);
      const evidence=await page.evaluate(()=>{
        const root=document.documentElement,body=document.body;
        const title=document.querySelector('h1'),header=document.querySelector('.global-header');
        const overflow=root.scrollWidth-innerWidth;
        const background=getComputedStyle(body).backgroundImage;
        const headingStyle=title?getComputedStyle(title):null;
        const navCount=[...document.querySelectorAll('a[href]')].filter(a=>a.getAttribute('href')?.startsWith('/Research-/')).length;
        return {
          url:location.pathname,
          viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},
          scrollWidth:root.scrollWidth,overflow,
          text:title?.textContent?.trim().slice(0,140),
          fontFamily:headingStyle?.fontFamily,fontSize:headingStyle?.fontSize,
          color:headingStyle?.color,
          bodyBackground:background.slice(0,250),
          documentReady:document.readyState,
          localResearchLinks:navCount,
          headerVisible:Boolean(header&&header.getBoundingClientRect().width>0),
          imageCount:document.images.length,
          mainCount:document.querySelectorAll('main#main').length,
          canonical:document.querySelector('link[rel="canonical"]')?.href,
          indexing:document.querySelector('meta[name="robots"]')?.content,
          sourceArticleCount:document.querySelectorAll('article[data-pagefind-body]').length
        };
      });
      expect(evidence.overflow,item.name+' overflow '+JSON.stringify(evidence)).toBeLessThanOrEqual(1);
      expect(evidence.headerVisible,item.name+' missing site header').toBe(true);
      await expect(page.locator('.global-header .brand-type')).toContainText('RESEARCH—');
      await expect(page.locator('.global-header .brand-mark svg, .global-header svg.brand-mark')).toHaveCount(1);
      expect(evidence.localResearchLinks,item.name+' lost local navigation').toBeGreaterThan(0);
      expect(evidence.text?.length).toBeGreaterThan(4);
      expect(evidence.mainCount).toBe(1);
      expect(evidence.indexing).toBe('index,follow');
      expect(evidence.canonical).toBe('https://waydefu.github.io'+item.path);
      if(item.name==='article')expect(evidence.sourceArticleCount).toBe(1);
      await testInfo.attach('g0-'+item.name+'-'+size.width+'.json',{
        body:Buffer.from(JSON.stringify(evidence,null,2)),contentType:'application/json'
      });
      await page.screenshot({path:testInfo.outputPath('g0-'+item.name+'-'+size.width+'-top.png')});
    }
  });
}

// Capture four legible source-backed sections, not merely four headers.
for(const width of [393,1440]){
  test('G0 homepage scroll chapters and navigation at '+width+'px',async({page},testInfo)=>{
    await page.setViewportSize({width,height:width<500?852:900});
    await page.goto(ROOT);
    const chapters=['#home','#explore','#featured','#method'];
    for(const chapter of chapters)await expect(page.locator(chapter)).toBeAttached();
    const max=await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight);
    expect(max).toBeGreaterThan(200);
    for(const chapter of chapters){
      await page.locator(chapter).scrollIntoViewIfNeeded();
      await expect(page.locator(chapter)).toBeVisible();
      await page.screenshot({path:testInfo.outputPath('g0-home-'+width+'-'+chapter.slice(1)+'.png')});
    }
    await expect(page.locator('#featured a[href^="/Research-/v3/research/"]')).not.toHaveCount(0);
  });
}

test('G0 Android-like Chromium touch emulation: find content and collapse embedded demo',async({browser})=>{
  // Emulator configuration only; this test is NOT POCO F8 Ultra hardware evidence.
  const context=await browser.newContext({
    viewport:{width:393,height:852},deviceScaleFactor:3,
    isMobile:true,hasTouch:true,reducedMotion:'reduce'
  });
  const page=await context.newPage();
  await page.goto(ROOT);
  await expect(page.locator('#home h1')).toBeVisible();
  await expect(page.locator('.global-footer')).toContainText('RESEARCH');
  await expect(page.locator('.global-footer')).not.toContainText('CONCEPT STUDY');
  await expect(page.locator('.mobile-menu summary')).toBeVisible();
  await page.locator('.mobile-menu summary').tap();
  await expect(page.locator('.mobile-menu__panel a[href="/Research-/v3/search/"]')).toBeVisible();
  await page.locator('.mobile-menu summary').tap();
  await page.goto(ROOT+'v3/library/');
  await page.locator('#library-keyword').fill('Arctic Waters');
  await expect(page.locator('#library-result-count')).toContainText('1 /');
  await page.locator('#library-results li:visible a').first().tap();
  await expect(page.locator('.source-studio')).toBeVisible();
  const button=page.locator('.demo-load').first();
  const frame=page.locator('.demo-viewport iframe').first();
  await page.route(/https:\/\/(?:3ditions\.drop3\.app|threejs\.org)\//,route=>route.abort());
  await button.tap();
  await expect(frame).toHaveAttribute('src',/3ditions\.drop3\.app/);
  await button.tap();
  await expect(frame).not.toHaveAttribute('src',/https:/);
  await expect(button).toHaveAttribute('aria-expanded','false');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await context.close();
});

test('G0 reduced motion leaves reading, controls and full references usable',async({browser})=>{
  const context=await browser.newContext({viewport:{width:360,height:780},reducedMotion:'reduce',javaScriptEnabled:false});
  const page=await context.newPage();
  await page.goto(ROOT+'v3/library/');
  await expect(page.locator('#library-results li').first()).toBeVisible();
  await page.goto(ROOT+'v3/research/2026-11-universal-web-engine/10-creative-direction-and-reference-sites/');
  await expect(page.locator('.article-content')).not.toBeEmpty();
  await expect(page.locator('.source-index summary')).toContainText('完整 33 筆');
  await page.locator('.source-index summary').click();
  await expect(page.locator('.source-index li')).toHaveCount(33);
  expect(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
  await context.close();
});

for(const width of [320,393]){
  test('G0 simulated mobile navigation is keyboard accessible with practical touch targets at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:852});
    await page.goto(ROOT+'v3/library/');
    await expect(page.getByRole('link',{name:/返回觀測所首頁/})).toHaveAttribute('href',ROOT);
    await expect(page.locator('.desktop-nav')).toBeHidden();
    await expect(page.locator('.mobile-menu summary')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
    await page.locator('.mobile-menu summary').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.mobile-menu')).toHaveAttribute('open','');
    const targets=await page.locator('.mobile-menu__panel a:visible').evaluateAll(links=>links.map(a=>({
      label:a.textContent.trim(),width:a.getBoundingClientRect().width,height:a.getBoundingClientRect().height
    })));
    expect(targets.length).toBeGreaterThanOrEqual(4);
    for(const target of targets){
      expect(target.height,target.label+' is too short to tap').toBeGreaterThanOrEqual(40);
      expect(target.width,target.label+' is too narrow to tap').toBeGreaterThanOrEqual(24);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    await page.locator('.mobile-menu__panel a[href="/Research-/v3/search/"]').click();
    await expect(page).toHaveURL(/\/Research-\/v3\/search\//);
    await expect(page.locator('#search-form')).toBeVisible();
  });
}

test('G0 mobile WCAG serious/critical audit across home, archive, search and original article',async({page})=>{
  await page.setViewportSize({width:393,height:852});
  for(const item of CASES){
    await page.goto(item.path);
    const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
    const blocking=results.violations.filter(v=>['serious','critical'].includes(v.impact));
    expect(blocking.map(v=>item.name+' / '+v.id+' / '+v.nodes.map(n=>n.target.join(',')).join('|'))).toEqual([]);
  }
});
