import {test,expect} from '@playwright/test';

for(const width of [393,1440]){
  test('Liminal Field visual evidence captures canonical pages and unified palette at '+width+'px',async({page},testInfo)=>{
    await page.setViewportSize({width,height:width<500?852:900});
    for(const [name,route] of [
      ['home','/Research-/'],
      ['library','/Research-/v3/library/'],
      ['search','/Research-/v3/search/'],
      ['article','/Research-/v3/research/2026-11-universal-web-engine/17-arctic-waters-threejs-creative-workflow/']
    ]){
      await page.goto(route);
      await expect(page.locator('body')).not.toBeEmpty();
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      expect(overflow,'horizontal overflow on '+name+' '+width).toBeLessThanOrEqual(1);
      const tokens=await page.evaluate(()=>{
        const css=getComputedStyle(document.documentElement);
        return {space:css.getPropertyValue('--palette-space-0').trim(),
          gold:css.getPropertyValue('--palette-gold-primary').trim(),
          cyan:css.getPropertyValue('--palette-cyan-plasma').trim()};
      });
      expect(tokens).toEqual({space:'#070b12',gold:'#d2b47d',cyan:'#82e5dd'});
      if(name==='home'){
        await expect(page.locator('#home h1')).toBeVisible();
        await expect(page.locator('[data-liminal-field] .liminal-field__fallback')).toHaveCount(1);
        await expect(page.locator('#featured a[href^="/Research-/v3/research/"]').first()).toBeVisible();
      }
      await page.screenshot({path:testInfo.outputPath('p1-manual-review-'+width+'-'+name+'.png'),fullPage:true});
    }
  });
}

/* Verify actual new editorial discovery and reduced-motion behavior.
   Screenshots above are inspection evidence, not Owner approval or a golden. */
for(const width of [393,1440]){
  test('P1 editorial discovery and reduced-motion at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:width<500?852:900});
    await page.goto('/Research-/v3/library/');
    await expect(page.locator('.liminal-catalog .liminal-discovery-head h1')).toBeVisible();
    await expect(page.locator('#all-research .liminal-section-heading h2')).toBeVisible();
    await expect(page.locator('#library-results li a').first()).toBeVisible();
    await expect(page.locator('#library .exhibit-list li a[href*="/domains/"]').first()).toBeVisible();
    const topicSummary=page.locator('.liminal-catalog .topic-exhibit summary').first();
    await expect(topicSummary).toBeVisible();
    const style=await page.evaluate(()=>{
      const heading=document.querySelector('.liminal-discovery-head h1');
      const article=document.querySelector('#library-results li a');
      const rule=document.querySelector('#library-results');
      return {
        headingFont:getComputedStyle(heading).fontFamily,
        articleDisplay:getComputedStyle(article).display,
        ruleBorder:getComputedStyle(rule).borderTopWidth,
        mainWidth:document.querySelector('#main').getBoundingClientRect().width
      };
    });
    expect(style.headingFont).toMatch(/serif|Songti|PMingLiU/i);
    expect(style.articleDisplay).not.toBe('none');
    expect(style.mainWidth).toBeGreaterThan(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);

    await topicSummary.click();
    await expect(topicSummary.locator('xpath=..')).toHaveAttribute('open','');

    await page.emulateMedia({reducedMotion:'reduce'});
    const reducedMotion=await page.locator('#library .exhibit-list .domain-scene img').first().evaluate(img=>{
      const computed=getComputedStyle(img);
      return {
        durationSeconds:computed.transitionDuration.split(',').map(value=>{
          const duration=value.trim();
          return duration.endsWith('ms') ? parseFloat(duration)/1000 : parseFloat(duration);
        }),
        transform:computed.transform
      };
    });
    expect(reducedMotion.durationSeconds.length).toBeGreaterThan(0);
    expect(reducedMotion.durationSeconds.every(n=>Number.isFinite(n) && n<=0.001)).toBe(true);
    expect(reducedMotion.transform).toBe('none');
  });
}
