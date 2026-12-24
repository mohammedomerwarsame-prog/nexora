/// <reference path="../pb_data/types.d.ts" />
// Double-entry guard: a journal entry may only become "posted" if its lines
// balance (total debit == total credit) and it has at least two lines.

// Note: PocketBase runs each hook handler in its own scope, so helpers must be
// defined inside the handler (top-level functions are not visible to it).

onRecordCreateRequest((e) => {
  // Lines are added after the entry exists, so an entry must be created as a draft and posted later.
  if (e.record.getString("status") === "posted") {
    throw new BadRequestError("Create the journal entry as a draft, add its lines, then post it.");
  }
  e.next();
}, "journal_entries");

// Lines can only be added to a draft entry. Rules cannot check a related record on create, so this hook does.
onRecordCreateRequest((e) => {
  const entry = e.app.findRecordById("journal_entries", e.record.getString("entry"));
  if (entry.getString("status") !== "draft") {
    throw new BadRequestError("Lines can only be added to a draft journal entry.");
  }
  e.next();
}, "journal_lines");

onRecordUpdateRequest((e) => {
  const assertBalanced = (app, entryId) => {
    const lines = app.findRecordsByFilter("journal_lines", "entry = {:id}", "", 0, 0, { id: entryId });
    if (lines.length < 2) {
      throw new BadRequestError("A posted journal entry needs at least two lines.");
    }
    let debit = 0;
    let credit = 0;
    for (const line of lines) {
      debit += line.getInt("debit_minor");
      credit += line.getInt("credit_minor");
    }
    if (debit === 0 || debit !== credit) {
      throw new BadRequestError(`Journal entry is unbalanced: debit ${debit} != credit ${credit}.`);
    }
  };

  try {
    const becomingPosted =
      e.record.getString("status") === "posted" &&
      e.record.original().getString("status") !== "posted";
    if (becomingPosted) {
      assertBalanced(e.app, e.record.id);
      // Only regular users are in the "users" relation. Superusers are skipped.
      if (e.auth && e.auth.collection().name === "users") {
        e.record.set("posted_by", e.auth.id);
      }
    }
  } catch (err) {
    // Log the real reason so it shows in the server output.
    console.log("[ledger] posting failed:", String(err && err.message ? err.message : err));
    throw err;
  }
  e.next();
}, "journal_entries");
