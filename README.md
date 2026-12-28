# HubSpot workflow actions

Three custom code actions for HubSpot workflows, with tests. Each file stands alone, so it can be pasted straight into a workflow.

| Action | What it fixes |
| --- | --- |
| [Speed to lead](actions/speed-to-lead.js) | A lead that arrives on Friday night looks days late on Monday |
| [Scanner click filter](actions/scanner-click-filter.js) | Security software clicks links in emails, and lead scores go up for nobody |
| [Job title classifier](actions/job-title-classifier.js) | Free-text job titles can't be used in lists or routing |

## See it run

You need Node.js 22 or later. There is nothing to install.

    npm run demo
    npm test

    Arrived             Minutes, plain   Minutes, fair   Met 30 minute target
    Tuesday 10:00am     20               20              yes
    Friday 9:00pm       3552             12              yes
    Sunday 2:00pm       1140             60              no

## Speed to lead: move the clock, not the maths

The usual way is to subtract nights and weekends from every calculation. That spreads the hard part everywhere.

This moves the start time once, to 8am on the next working day. After that, everything is plain subtraction. It also gets the weekends when the clocks change right.

## Using one

1. Add a custom code action to a workflow and choose Node.js 24.
2. Paste in the whole file.
3. Add the inputs, secrets and outputs listed at the top of it.
4. Test it on one record before turning the workflow on.

## Limits

- Speed to lead doesn't know public holidays. A lead that arrives at 4:50pm and is answered the next morning counts the night.
- The scanner filter uses two rules: a click within 10 seconds of delivery, or three different links within 3 seconds. A slow scanner will get through.
- The classifier marks a title for review when it isn't sure.

Contains no employer or client code or data.
