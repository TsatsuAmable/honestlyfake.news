import { expect, test } from '@playwright/test';

test('reader challenges appear under Mistrust the editor without publishing the demo', async ({ page }) => {
  await page.goto('/cases/venezuela/#mistrust-editor');
  const review = page.locator('#mistrust-editor');
  await expect(review.getByRole('heading', { name: 'A fair reading' })).toBeVisible();
  if (process.env.HFN_PREVIEW !== '1') {
    await expect(page.locator('[data-challenge-demo]')).toHaveCount(0);
    await expect(review.getByText('Example only, not a reader submission')).toHaveCount(0);
    return;
  }
  const panel = review.locator('#reader-challenges');
  await expect(panel).toBeVisible();
  const answer = panel.getByText(/The cited audit says sanctions likely contributed/);
  await expect(answer).toBeHidden();
  await panel.locator(':scope > summary').click();
  const header = panel.locator('#objection-preview-example > summary');
  await expect(header).toBeVisible();
  await expect(answer).toBeHidden();
  await header.click();
  await expect(answer).toBeVisible();
  await expect(panel.getByText('Example only, not a reader submission')).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Send a private challenge' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('a reader-objection link opens the comparison and both nested panels', async ({ page }) => {
  test.skip(process.env.HFN_PREVIEW !== '1', 'the example only exists in preview');
  await page.goto('/cases/venezuela/#objection-preview-example');
  await expect(page.locator('#compare')).toHaveJSProperty('open', true);
  await expect(page.locator('#reader-review-details')).toHaveJSProperty('open', true);
  await expect(page.locator('#reader-challenges')).toHaveJSProperty('open', true);
  await expect(page.locator('#objection-preview-example')).toHaveJSProperty('open', true);
});

test('native challenge validates in place and never sends from preview', async ({page}) => {
  test.skip(process.env.HFN_PREVIEW !== '1', 'form preview only');
  let sends=0;
  await page.route('**/api/reader-challenges', route => { sends++; return route.abort(); });
  await page.goto('/cases/venezuela/#reader-challenges');
  const panel=page.locator('#challenges-rescue');
  await panel.getByText('Challenge this reading', {exact:true}).click();
  const form=panel.getByRole('form',{name:'Challenge this reading'});
  await expect(form.getByLabel('What did we get wrong or leave out?')).toBeVisible();
  await expect(form.getByLabel('You may publish a redacted excerpt')).not.toBeChecked();
  await form.getByRole('button',{name:'Test submission'}).click();
  await expect(form.locator('[role=status]')).toBeEmpty();
  await form.getByLabel('What did we get wrong or leave out?').fill('The evidence may support a narrower claim.');
  await form.getByRole('button',{name:'Test submission'}).click();
  await expect(form.getByRole('status')).toHaveText('Preview only. Nothing was sent.');
  expect(sends).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('native form preserves a challenge on failure and clears only after a matching receipt', async ({page}) => {
  test.skip(process.env.HFN_PREVIEW !== '1', 'tests the live code path with a hermetic intercepted endpoint');
  const calls=[];
  await page.route('**/api/reader-challenges', async route => {
    const data=route.request().postDataJSON();
    calls.push(data);
    await route.fulfill(calls.length===1
      ? {status:503,json:{ok:false}}
      : {status:201,json:{ok:true,id:data.id}});
  });
  await page.goto('/cases/venezuela/#reader-challenges');
  await page.locator('#challenge-rescue > summary').click();
  const form=page.getByRole('form',{name:'Challenge this reading'});
  await form.evaluate(el=>{el.dataset.preview='false';});
  const challenge=form.getByLabel('What did we get wrong or leave out?');
  const submit=form.getByRole('button',{name:'Test submission'});
  await challenge.fill('The evidence may support a narrower claim.');
  await submit.click();
  await expect(form.getByRole('status')).toContainText('couldn’t confirm receipt');
  await expect(challenge).toHaveValue('The evidence may support a narrower claim.');
  await submit.click();
  await expect(form.getByRole('status')).toContainText('Received privately');
  await expect(challenge).toHaveValue('');
  expect(calls).toHaveLength(2);
  expect(calls[0]).toMatchObject({article:'venezuela',point:'rescue',publicationConsent:false,company:''});
  expect(calls[1].id).toBe(calls[0].id);
});

test('public Venezuela challenge stays in the article and retries a private submission', async ({page}) => {
  await page.goto('/cases/venezuela/#reader-challenges');
  const formPanel=page.locator('#challenge-rescue');
  test.skip(await formPanel.count()!==1 || process.env.HFN_PREVIEW==='1','requires the enabled release build');
  const bodies=[];
  await page.route('**/api/reader-challenges', async route => {
    const req=route.request();
    const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST'};
    if(req.method()==='OPTIONS') return route.fulfill({status:204,headers});
    const body=req.postDataJSON();
    bodies.push(body);
    return route.fulfill(bodies.length===1 ? {status:503,json:{ok:false},headers} : {status:201,json:{ok:true,id:body.id},headers});
  });
  await formPanel.getByText('Challenge this reading',{exact:true}).click();
  const form=formPanel.getByRole('form',{name:'Challenge this reading'});
  const note=form.getByLabel('What did we get wrong or leave out?');
  const submit=form.getByRole('button',{name:'Send privately'});
  await expect(form.getByLabel('You may publish a redacted excerpt')).not.toBeChecked();
  await note.fill('Synthetic browser test: the conclusion may be too broad.');
  await submit.click();
  await expect(form.getByRole('status')).toContainText('couldn’t confirm receipt');
  await expect(note).toHaveValue('Synthetic browser test: the conclusion may be too broad.');
  await submit.click();
  await expect(form.getByRole('status')).toContainText('Received privately');
  await expect(note).toHaveValue('');
  expect(bodies).toHaveLength(2);
  expect(bodies[0]).toMatchObject({article:'venezuela',point:'rescue',publicationConsent:false,company:''});
  expect(bodies[1]).toEqual(bodies[0]);
  await expect(page).toHaveURL(/\/cases\/venezuela\/#reader-challenges$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('reach the evidence and challenge a non-pilot comparison without exposing private text', async ({page}) => {
  const preview = process.env.HFN_PREVIEW === '1';
  const requests=[];
  await page.route('**/api/reader-challenges', async route => {
    const req=route.request();
    const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST'};
    if (req.method()==='OPTIONS') return route.fulfill({status:204,headers});
    requests.push(req.method());
    if (req.method()==='GET') return route.fulfill({json:{targets:{'cardiff-strike-ballot':['comparison']}},headers});
    const body=req.postDataJSON();
    expect(body).toMatchObject({article:'cardiff-strike-ballot',point:'comparison',publicationConsent:false,company:''});
    return route.fulfill({status:201,json:{ok:true,id:body.id},headers});
  });
  await page.goto('/cases/cardiff-strike-ballot/');
  await page.locator('.source-line a').click();
  await expect(page.locator('#compare')).toHaveJSProperty('open',true);
  await expect(page.locator('.key-source a')).toHaveAttribute('href','https://www.pcs.org.uk/BallotResults2026');
  const more=page.locator('.analysis-more');
  if (!(await more.evaluate(el=>el.open))) await more.locator('summary').click();
  await expect(more.getByRole('cell',{name:'46.22%'})).toBeVisible();
  const turnout = more.getByRole('columnheader',{name:'Turnout'});
  expect(await turnout.evaluate(th => {
    const range = document.createRange();
    range.selectNodeContents(th);
    return range.getClientRects().length;
  })).toBe(1);
  await expect(more.locator('.receipt a').first()).toBeVisible();
  expect(requests).toEqual([]);
  await page.locator('.challenge-link').click();
  const form=page.locator('#challenge-comparison form');
  const submit=form.getByRole('button');
  await expect(submit).toBeVisible();
  await expect(submit).toBeEnabled();
  await expect(form.getByRole('checkbox')).not.toBeChecked();
  await form.getByRole('textbox').first().fill('Synthetic challenge about turnout.');
  await submit.click();
  await expect(form.getByRole('status')).toContainText(preview?'Nothing was sent':'Received privately');
  expect(requests).toEqual(preview?[]:['GET','POST']);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('a pilot-only receiver cannot take an unsupported challenge', async ({page}) => {
  test.skip(process.env.HFN_PREVIEW==='1','preview never contacts a receiver');
  const requests=[];
  await page.route('**/api/reader-challenges',route=>{
    requests.push(route.request().method());
    return route.fulfill({status:405,json:{ok:false},headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto('/cases/venezuela/#challenge-mandate');
  const form=page.locator('#challenge-mandate form');
  await expect(form.getByRole('status')).toContainText('unavailable');
  await expect(form.getByRole('button')).toBeDisabled();
  await form.getByRole('textbox').first().fill('Local only');
  await form.evaluate(el=>el.requestSubmit());
  await expect(form.getByRole('textbox').first()).toHaveValue('Local only');
  await expect(page.locator('.reader-review-corrections')).toContainText('public tracker');
  expect(requests).toEqual(['GET']);
});
