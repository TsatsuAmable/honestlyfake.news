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
  const panel=page.locator('#reader-challenges');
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
  await page.getByText('Challenge this reading', {exact:true}).click();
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
  const formPanel=page.locator('.challenge-form-panel');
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
