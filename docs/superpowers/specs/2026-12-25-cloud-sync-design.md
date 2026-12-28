# Cloud sync

Approved by the user on 2026-12-25, with "start, make it", "I will right now focus on the Android Google side" and "make changes for both". Android is tested first.

**Why:** papers live only on one phone. A lost phone means lost papers, and a second phone starts empty.

## What it does

- **Where:** iCloud on iPhone, Google Drive on Android. Each person's papers go into their own storage. There is no Klame server. The two do not see each other: papers do not follow someone who changes from one kind of phone to the other.
- **Settings** gets a Sync card with a switch, off at first. iPhone uses the iCloud account of the phone. Android asks which Google account to use, and shows it.
- **Status in words:** "Up to date", "Syncing 3 of 12", or what is wrong and what to do about it.
- **Synced:** folders (name, colour), papers and their details. **Not synced:** theme, sorting, when a paper was last opened, scanned pages that are not saved.
- Every paper is on every phone, so everything works without a connection.
- It syncs when the app opens or comes back, a moment after each change, and on "Sync now". Not while the app is closed. Set to Manual, it syncs only on "Sync now", and says when it last did.
- **Delete everything** asks, when sync is on: only on this phone (which also turns sync off), or everywhere.
- Turning sync off keeps the papers on the phone and the copy in the cloud.

## Rules

1. The latest change to a folder or a paper's details wins, by when it was made, not when it was sent.
2. A paper disappears from a phone only because someone deleted it. A copy that is missing in the cloud is uploaded again.
3. The cloud lists a paper only after the whole file is there. A phone lists it only after the whole file is there.
4. A folder that was deleted on one phone while another put a paper in it comes back.
5. A change made during a sync is never overwritten by something older.
6. If the phone's cloud account changes, sync turns itself off instead of mixing two people's papers.

## Constraints

- The cloud copy is hidden in Klame's own space (Drive's app data folder, iCloud outside "Documents"), so nobody breaks it by moving files. It asks Google for `drive.appdata` only, which needs no security audit.
- Google deletes that space when someone disconnects Klame in Drive's settings. Papers on the phones stay, and rule 2 fills it again. For the same reason, turning sync off does not take back the permission.
- iCloud needs a paid Apple Developer membership to run on a real iPhone.
- Google needs an OAuth client for the app's ID and signing key. Both the app's ID and the iCloud space are tied to `com.anonymous.Klame` until it gets its real ID.
- Files are not encrypted by the app, in the cloud either.
- Follows the existing Settings cards. No new colours.

## Approaches

1. **`react-native-cloud-storage` for both, with a small module of our own (chosen).** One set of file functions for iCloud and Drive. The module asks for Google's permission, and tells how much iCloud still has to send.
   - The proposal named a Google sign-in package. Google removed the API such packages are built on (`play-services-auth` 22), so the module uses its replacement, `AuthorizationClient`.
2. Google Drive on both. Papers would follow a person anywhere, but iPhone users would have to sign in to Google.
3. A server of our own. Live updates and sharing, but running costs, accounts, and other people's papers in our care.

## How the copy is laid out

Files are never changed, only added and removed, and the name says which version it holds. So one look at the list of names tells what is new, and two phones can never write to the same file.

```
folder.<id>.<version>.json                 name, colour, when it was made
document.<id>.<version>.<upload>.json      details, and its folder's name and colour (rule 4)
paper.<id>.<upload>.<extension>            the file itself
folder.<id>.<version>.deleted              a deletion, so that other phones follow it
document.<id>.<version>.deleted
```

A version is the time of the change in milliseconds and four random characters. Every upload has a name of its own, and the record that names it is written only once it is whole. Drive can leave half a file behind under its real name; no record ever points to one (rule 3). The upload's name starts with the time it began. A file that no record points to is removed once its paper is deleted, or after a day, because until then another phone may still be sending it.

## Left to the builder

Wording, how many files go at once, and how long to wait after a change.

## Not included

Syncing while the app is closed, sharing folders with other people, choosing which papers to keep on the phone, uploading on Wi-Fi only.
