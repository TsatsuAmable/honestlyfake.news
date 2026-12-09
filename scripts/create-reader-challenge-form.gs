// Run once from a new project at script.google.com, in the Google account
// that should own both files. Does not publish the form.
function createReaderChallengeInbox() {
  const title = 'HonestlyFake.news — Challenge this comparison';
  const form = FormApp.create(title, false);
  const sheet = SpreadsheetApp.create('HonestlyFake.news — private challenge inbox');
  form.setDescription('Use this form to challenge a specific comparison. Please don’t include names, contact details, or other personal information. We review replies privately. We may publish an edited version only if you opt in below. For this pilot we delete original replies from the form and the linked inbox after 30 days.');
  form.setCollectEmail(false);
  form.setLimitOneResponsePerUser(false);
  form.setPublishingSummary(false);
  form.setAllowResponseEdits(false);
  form.setConfirmationMessage('Thank you. Your reply is in the private review inbox, not on the website.');
  const ref = form.addTextItem().setTitle('Comparison reference').setRequired(true);
  form.addParagraphTextItem().setTitle('Which line are you challenging, and why?').setRequired(true);
  form.addTextItem().setTitle('Source, if you have one');
  form.addMultipleChoiceItem().setTitle('May we publish your challenge without your name?')
    .setChoiceValues(['Yes, you may publish an edited version', 'No, keep my reply private']).setRequired(true);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());
  const prefilled = form.createResponse().withItemResponse(ref.createResponse('venezuela/rescue')).toPrefilledUrl();
  console.log('Edit form: ' + form.getEditUrl());
  console.log('Private inbox: ' + sheet.getUrl());
  console.log('Prefilled responder URL: ' + prefilled);
}
