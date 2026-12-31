# Rules for Claude

## Always open a pull request when an update is ready
The owner asked for this as a standing rule (no need to ask each time):

1. Finish the update, bump the version in `package.json`, run `npm run site` and `npm test`, and push to the working branch.
2. Run the Windows test on that branch and wait for it to pass:
   `gh api -X POST repos/n38345159-dev/bloxro/actions/workflows/build.yml/dispatches -f ref=<branch>`
3. If it passes, open a pull request into `main` (or update the one already open) and send the owner the link.
4. If it fails, fix it first. Don't open a pull request with a failing test.

**Never merge it yourself.** The owner merges. Merging is what sends the new apps to everyone.
After a merge, check that the release really came out, and tell the owner.
