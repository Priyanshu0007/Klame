# Paper details

Approved by the user on 2027-01-01, with "yes write the build plan, for both android and ios and features around it and how we will be showing that specific data after capturing and processing". They had asked for invoice detection that finds "information like purchase date, warranty upto", depending on the type of invoice, and for "all at on device". The section "How it is shown" was added for that last message and is our proposal.

Later that day they asked for government documents, assignments, books and newspapers too, and that each "should work differently". What each of those shows is our proposal.

**Why (our reading):** to know whether something is still covered without opening the paper, and to hear about it before the cover ends.

## What it does

- Klame reads each paper just after it is saved, in the background. Nobody waits for it.
- It works out the type of paper, then looks for what matters for that type.

| Type | What it looks for |
|---|---|
| Product purchase | Shop, purchase date, total, warranty length, covered until |
| Bill | Company, bill date, due date, amount |
| Insurance | Insurer, policy number, start, end |
| Service or repair | Company, date, total, guarantee length, covered until |
| Government document | Name, office that issued it, number, date, how long it is valid, valid until |
| Assignment | Title, school, course code, due date |
| Book | Title, author, publisher |
| Newspaper | Name, date |
| Anything else | Title, date, total |

- The paper's screen opens them in a sheet:

```
Product purchase           Change
Shop             Croma
Bought           12 Mar 2026
Total            ₹54,990
Warranty         2 years
Covered until    12 Mar 2028
                 Check this
```

- Tap a line to correct it. Change picks another type and reads the paper again for that type.
- Papers from before this version offer "Read details" instead.
- Search also finds the shop, company, insurer, title, author and policy number.
- One reminder comes 30 days before a warranty, guarantee or policy ends, or a government document expires. Tapping it opens the paper.

## How it is shown

Saving works as today: the scan closes and the paper is in its folder at once. What was read then shows in four places, from a glance to the full list.

| Where | What | When |
|---|---|---|
| **Card** above the tab bar | "Reading Scan 1 Jan 2027", then "Croma, covered until 12 Mar 2028" | Just after saving. Goes away by itself after 8 seconds |
| **Row** in a folder, Recent and Search | A third line: "Covered until 12 Mar 2028" | Always |
| **Paper**, a bar between its name and its buttons | The same line, and "1 to check" if something is uncertain. Opens the sheet | Always |
| **Sheet** | Every line, to check and correct | On tap |

The line says what matters most for the type:

| Type | Line |
|---|---|
| Purchase, service, insurance | "Covered until 12 Mar 2028", in the last 30 days "Cover ends in 12 days", afterwards "Cover ended 12 Mar 2028" |
| Bill | "₹2,140 due 5 Apr 2026" |
| Government document | "Valid until 10 Apr 2029", in the last 30 days "Expires in 12 days", afterwards "Expired 10 Apr 2029". Without an end, "Issued 10 Apr 2026" |
| Assignment | "Due 20 Jan 2027" |
| Book | "by Rabindranath Tagore" |
| Newspaper | "15 Oct 2019" |
| No end or due date known, or another type | "₹54,990 on 12 Mar 2026", or the one of the two that is known |

- What has a title is called by it: in lists as "Gitanjali, by Rabindranath Tagore", and on the card above the line. A newspaper's title is its name.
- Several papers added together share one card: "3 papers read", with "1 to check" below. It opens Recent.
- Tapping the card of one paper opens that paper with its sheet.
- When nothing was found the card just goes, the row stays as it is today, and the paper's bar says "Add details".
- The card is hidden while a paper or the camera fills the screen.

## Rules

1. Reading, sorting and reminding all happen on the phone. No paper, text or detail is sent anywhere. The only exception is the user's own cloud, when sync is on, as for the papers themselves.
2. Nothing is guessed. What is not found stays empty. What is found but uncertain says "Check this" until the user confirms or corrects it.
3. A warranty length is filled in only when the paper states one. "Covered until" is the purchase date plus that length, unless the paper states an end date or the user enters one.
4. What the user entered is never replaced by a reading.
5. A paper is saved whether or not it can be read. Reading never delays, blocks or fails a save.

## Not in this version

Due date reminders for bills and assignments, totals per month, lists of single items on an invoice, renaming or moving papers by what they say, searching the full text, and scripts other than Latin. The words it looks for, such as "Invoice date", are English.

**It would be a failure if** people trusted a wrong date. So an empty line is better than a wrong one, and "Check this" is used freely.

## Approaches

1. **Text recognition on the phone, then written rules (chosen).** Works on every phone Klame supports and without a connection. The rules are plain TypeScript, the same on both platforms, and easy to test. They miss unusual layouts, so every line can be edited.
2. **An AI model built into the phone.** Better with unusual layouts, but only recent, expensive phones have one. Everyone else would still need the rules, and the same paper could give different answers on different phones. It can be added later behind the same step.
3. **An online AI service.** The most accurate, but papers leave the phone. Ruled out by the user.

## How it works

```
paper saved ─► draw its pages ─► recognise text ─► rules ─► details in the record ─► reminder
               (pdf-pages)       (text-reader)     (src/details)
```

- **Text:** a small Expo module, `text-reader`, returns the lines of a picture and where each is. iOS uses Vision, Android uses ML Kit with its Latin model inside the app (about 4 MB for each kind of processor).
- **One way in:** PDF pages are drawn and recognised too, even when the PDF contains text. Android can read that text only from version 15, and the rules need to know where words are, so that "Total" is matched with the amount beside it.
- **How much:** the first 5 pages, one paper at a time.
- **Dates:** 03/04/2026 can be read two ways. Other dates on the paper decide, then its currency or tax words, then the phone's region. If only the region decided, it says "Check this".
- **Titles:** the largest text in the upper half of the first page. Other text nearly as large, or a larger line that may be missing, makes it "Check this". The name of a newspaper is often drawn, so it is looked for in the small print too, and then has to be checked.
- **Type:** words that only one type has count three times as much as others. A book needs a title page or the page with its ISBN, as a page from inside a book says nothing about it. A newspaper is known by how many lines a page has.
- **Stored** in the paper's record: the type, and for each line its value, whether it is certain, and whether the user entered it. Days are stored as `2026-03-12`, not as a moment, so they do not shift between time zones.

### Sync

- Details are part of the paper's record, so a change to them counts as a change to the paper.
- Only the phone that added a paper reads it by itself. Otherwise two phones would keep replacing each other's reading.
- An older version of Klame writes records without details. When one arrives, the phone keeps the details it has.
- As with names, the latest change to a paper wins as a whole.

### Reminders

- `expo-notifications`, used only for local notifications. Without an exact time, so Android needs no alarm permission.
- At 10:00, 30 days before the end. With less than 30 days left it comes 7 days before, and with less than 7 there is none.
- They are worked out again from the papers whenever those change and when the app opens. So editing, deleting, syncing and "Delete everything" need no special handling.
- iOS keeps at most 64 waiting notifications, so only the nearest 50 are set.
- Permission is asked when the first end date is found. If it is refused, the sheet says that reminders are off and links to the phone's settings.
- With sync on, each phone reminds by itself.

## When something goes wrong

- **Locked or damaged PDF:** the sheet says it could not be read. Lines can still be filled in by hand.
- **Nothing found:** empty lines for "Anything else", to fill in or to change the type.
- **App closed while reading:** the paper shows "Read details".
- **Paper deleted while reading:** the result is dropped.

## Testing

- Unit: the rules, against the recognised lines of made-up papers of every type, including unclear dates, missing warranties and several totals. Also end dates, reminder times, merging with older records, and that corrections survive.
- Integration: add a paper, see its details, correct one, find it by shop. Text recognition and notifications are replaced, as other native parts are.
- By hand on both platforms: real recognition of a scan, a photo and a PDF, and a reminder that opens its paper.

## Worth knowing

- **ML Kit reports to Google.** It processes pictures and text on the phone and does not send them. But it does send Google usage figures, such as phone model, app version, speed and errors, and Google documents no way to turn that off. The README's privacy section has to say so. iOS has nothing like it.
- `expo-notifications` may add the push entitlement on iOS. Local notifications do not need it, so it should be left out.
- New native parts mean a new development build, not just a reload.

## Left to the builder

Further words the rules look for, small wording, and the card's movement.
