import {test,expect} from '@playwright/test';

const SHEET='/Research-/v3/atlas/sanctum/sanctum-core.css';
const G002='/Research-/v3/atlas/sanctum/g0-02.css';
for(const width of [320,393,768,1440]){
  test('Liminal Field root retains external styles, static visual and readable content at '+width,async({page})=>{
    await page.setViewportSize({width,height:width<=430?852:900});
    await page.goto('/Research-/');
    await expect(page.locator('main#main[data-site-home]')).toHaveCount(1);
    await expect(page.locator('#home h1')).toHaveText('探索未知，留下證據。');
    await expect(page.locator('[data-liminal-field][data-field-mode="home"]')).toHaveCount(1);
    await expect(page.locator('.liminal-field__fallback path').first()).toHaveCount(1);
    await expect(page.locator('[data-liminal-canvas]')).toHaveCount(1);
    await expect(page.locator('#explore .lf-search-form input[name="q"]')).toBeVisible();
    await expect(page.locator('#featured a[href^="/Research-/v3/research/"]').first()).toBeVisible();
    const css=await page.evaluate(()=>{
      const heading=getComputedStyle(document.querySelector('.lf-hero h1'));
      const heroVeil=getComputedStyle(document.querySelector('.lf-hero'),'::before');
      const field=getComputedStyle(document.querySelector('[data-liminal-field]'));
      const form=getComputedStyle(document.querySelector('.lf-search-form__control'));
      return {
        headingFamily:heading.fontFamily,
        headingSize:parseFloat(heading.fontSize),
        heroVeil:heroVeil.backgroundImage,
        stagePosition:field.position,
        stagePointerEvents:field.pointerEvents,
        formBackground:form.backgroundColor,
        chapterCount:document.querySelectorAll('section[data-field-chapter]').length,
        overflow:document.documentElement.scrollWidth-innerWidth,
        sourceCss:[...document.styleSheets].filter(sheet=>sheet.href).length
      };
    });
    expect(css.headingFamily).toMatch(/serif|Songti|PMingLiU/i);
    expect(css.headingSize).toBeGreaterThan(32);
    expect(css.heroVeil).toContain('linear-gradient');
    expect(css.stagePosition).toBe('fixed');
    expect(css.stagePointerEvents).toBe('none');
    expect(css.formBackground).not.toBe('rgba(0, 0, 0, 0)');
    expect(css.chapterCount).toBe(4);
    expect(css.overflow).toBeLessThanOrEqual(1);
    expect(css.sourceCss).toBeGreaterThan(0);
  });

  test('Historic Sanctum preview retains its own extracted CSS at '+width,async({page})=>{
      await page.setViewportSize({width,height:width<=430?852:900});
      await page.goto('/Research-/v3/atlas/sanctum/');
      await expect(page.locator('link[rel="stylesheet"][href="'+SHEET+'"]')).toHaveCount(1);
      await expect(page.locator('link[rel="stylesheet"][href="'+G002+'"]')).toHaveCount(1);
      await expect(page.getByRole('heading',{level:1,name:/技術研究與實作知識庫/})).toBeVisible();
      const css=await page.evaluate(()=>{
        const art=getComputedStyle(document.querySelector('.world-backdrop'),'::before');
        const scene=getComputedStyle(document.querySelector('.world-backdrop'));
        const gradient=getComputedStyle(document.querySelector('.narrative-glass'));
        const title=getComputedStyle(document.querySelector('.hero h1 .zh'));
        return {
          art:art.backgroundImage,
          position:scene.position,
          glass:gradient.backgroundImage,
          headingWeight:title.fontWeight,
          overflow:document.documentElement.scrollWidth-innerWidth,
          inlineStyles:document.querySelectorAll('head style').length,
          links:[...document.querySelectorAll('link[rel="stylesheet"]')].map(l=>l.href)
        };
      });
      expect(css.art).toContain(width<=800?'world-mobile.webp':'world-desktop.webp');
      expect(css.position).toBe('fixed');
      expect(css.glass).toContain('linear-gradient');
      expect(css.headingWeight).toBe('600');
      expect(css.inlineStyles).toBe(0);
      expect(css.overflow).toBeLessThanOrEqual(1);
      const expected=await page.request.get(SHEET);
      expect(expected.ok()).toBe(true);
      expect(await expected.text()).toContain('.world-backdrop');
  });
}
