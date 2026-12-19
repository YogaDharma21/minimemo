import assert from "node:assert/strict";
import * as tasksApi from "../packages/convex/convex/tasks.ts";
import * as notesApi from "../packages/convex/convex/notes.ts";

function createMockCtx({ userId = "user_123", tasks = [], notes = [] } = {}) {
  const store = {
    userSettings: [],
    tasks: tasks.map((t, i) => ({
      _id: t._id || `task_${i}`,
      ownerId: t.ownerId ?? userId,
      title: t.title || "",
      detail: t.detail,
      time: t.time,
      date: t.date || "2026-12-19",
      done: Boolean(t.done),
      createdAt: t.createdAt ?? 1000 + i,
      updatedAt: t.updatedAt,
    })),
    notes: notes.map((n, i) => ({
      _id: n._id || `note_${i}`,
      ownerId: n.ownerId ?? userId,
      body: n.body || "",
      photoIds: n.photoIds || [],
      important: Boolean(n.important),
      createdAt: n.createdAt ?? 1000 + i,
    })),
  };

  let seq = 1;

  const findDoc = (id) =>
    store.tasks.find((t) => t._id === id) ||
    store.notes.find((n) => n._id === id) ||
    null;

  return {
    auth: {
      getUserIdentity: async () => (userId ? { subject: userId } : null),
    },
    storage: {
      getUrl: async (id) => `https://storage.mock/${id}`,
      delete: async () => {},
    },
    db: {
      query: (table) => ({
        withIndex: (_name, predicate) => {
          let rows = [...(store[table] || [])];
          if (predicate) {
            const filterHelper = {
              eq: (field, val) => {
                rows = rows.filter((r) => r[field] === val);
                return filterHelper;
              },
              gte: (field, val) => {
                rows = rows.filter((r) => r[field] >= val);
                return filterHelper;
              },
              lte: (field, val) => {
                rows = rows.filter((r) => r[field] <= val);
                return filterHelper;
              },
            };
            predicate(filterHelper);
          }
          return {
            order: (dir = "asc") => ({
              collect: async () =>
                dir === "desc" ? [...rows].reverse() : [...rows],
            }),
            collect: async () => rows,
            unique: async () => rows[0] || null,
          };
        },
      }),
      get: async (id) => findDoc(id),
      patch: async (id, fields) => {
        const doc = findDoc(id);
        if (doc) Object.assign(doc, fields);
      },
      delete: async (id) => {
        for (const table of ["tasks", "notes"]) {
          const idx = store[table].findIndex((d) => d._id === id);
          if (idx !== -1) {
            store[table].splice(idx, 1);
            return;
          }
        }
      },
      insert: async (table, doc) => {
        const item = { _id: `${table}_${seq++}`, ...doc };
        store[table].push(item);
        return item._id;
      },
    },
    _store: store,
  };
}

async function runTests() {
  console.log("Running tasks verification tests...");

  // 1. Date, time, and calendar rollover helpers
  {
    assert.equal(tasksApi.isValidDateString("2026-12-19"), true);
    assert.equal(tasksApi.isValidDateString("2024-02-29"), true);
    assert.equal(tasksApi.isValidDateString("2025-02-29"), false);
    assert.equal(tasksApi.isValidDateString("2026-13-01"), false);
    assert.equal(tasksApi.isValidDateString("2026-12-32"), false);
    assert.equal(tasksApi.isValidDateString("12-19-2026"), false);

    assert.equal(tasksApi.isValidTimeString("00:00"), true);
    assert.equal(tasksApi.isValidTimeString("23:59"), true);
    assert.equal(tasksApi.isValidTimeString("24:00"), false);
    assert.equal(tasksApi.isValidTimeString("9:00"), false);

    assert.equal(tasksApi.nextCalendarDay("2026-01-31"), "2026-02-01");
    assert.equal(tasksApi.nextCalendarDay("2026-12-31"), "2027-01-01");
    assert.equal(tasksApi.nextCalendarDay("2024-02-28"), "2024-02-29");
    assert.equal(tasksApi.nextCalendarDay("2025-02-28"), "2025-03-01");
    assert.throws(() => tasksApi.nextCalendarDay("2025-02-29"), /Invalid date/);
  }

  // 2. tasks.create validates and stores normalized task fields
  {
    const ctx = createMockCtx();
    const id = await tasksApi.create._handler(ctx, {
      title: "  Write release notes  ",
      detail: "  Include tasks export  ",
      time: " 09:30 ",
      date: "2026-12-19",
    });
    const saved = ctx._store.tasks.find((t) => t._id === id);
    assert.ok(saved);
    assert.equal(saved.ownerId, "user_123");
    assert.equal(saved.title, "Write release notes");
    assert.equal(saved.detail, "Include tasks export");
    assert.equal(saved.time, "09:30");
    assert.equal(saved.date, "2026-12-19");
    assert.equal(saved.done, false);

    await assert.rejects(
      () =>
        tasksApi.create._handler(ctx, {
          title: "   ",
          date: "2026-12-19",
        }),
      /Title is required/
    );
    await assert.rejects(
      () =>
        tasksApi.create._handler(ctx, {
          title: "Bad time",
          time: "99:00",
          date: "2026-12-19",
        }),
      /Invalid time/
    );
  }

  // 3. tasks.update, tasks.toggleDone, tasks.rolloverTomorrow, tasks.remove
  {
    const ctx = createMockCtx({
      tasks: [
        {
          _id: "t_overdue",
          title: "Overdue item",
          date: "2026-12-15",
          done: false,
        },
        {
          _id: "t_today",
          title: "Today item",
          date: "2026-12-19",
          done: false,
        },
      ],
    });

    await tasksApi.update._handler(ctx, {
      id: "t_today",
      title: "  Updated today item ",
      detail: "Added detail",
      time: "14:15",
      date: "2026-12-19",
      done: false,
    });
    const updated = ctx._store.tasks.find((t) => t._id === "t_today");
    assert.equal(updated.title, "Updated today item");
    assert.equal(updated.detail, "Added detail");
    assert.equal(updated.time, "14:15");
    assert.ok(typeof updated.updatedAt === "number");

    await tasksApi.toggleDone._handler(ctx, { id: "t_today" });
    assert.equal(updated.done, true);
    await tasksApi.toggleDone._handler(ctx, { id: "t_today" });
    assert.equal(updated.done, false);

    // Overdue task rolls over to todayDate + 1
    await tasksApi.rolloverTomorrow._handler(ctx, {
      id: "t_overdue",
      todayDate: "2026-12-19",
    });
    const overdue = ctx._store.tasks.find((t) => t._id === "t_overdue");
    assert.equal(overdue.date, "2026-12-20");

    // Today task rolls over to tomorrow
    await tasksApi.rolloverTomorrow._handler(ctx, {
      id: "t_today",
      todayDate: "2026-12-19",
    });
    assert.equal(updated.date, "2026-12-20");

    await tasksApi.remove._handler(ctx, { id: "t_overdue" });
    assert.equal(
      ctx._store.tasks.some((t) => t._id === "t_overdue"),
      false
    );
  }

  // 4. Auth and ownership rejection
  {
    const anonCtx = createMockCtx({ userId: null });
    await assert.rejects(
      () =>
        tasksApi.create._handler(anonCtx, {
          title: "No auth",
          date: "2026-12-19",
        }),
      /Not signed in/
    );
    await assert.rejects(
      () => tasksApi.toggleDone._handler(anonCtx, { id: "t1" }),
      /Not signed in/
    );

    const otherOwnerCtx = createMockCtx({
      userId: "user_a",
      tasks: [{ _id: "t_foreign", ownerId: "user_b", title: "Private", date: "2026-12-19" }],
    });
    await assert.rejects(
      () =>
        tasksApi.update._handler(otherOwnerCtx, {
          id: "t_foreign",
          title: "Hijack",
          date: "2026-12-19",
        }),
      /Not found/
    );
    await assert.rejects(
      () => tasksApi.toggleDone._handler(otherOwnerCtx, { id: "t_foreign" }),
      /Not found/
    );
    await assert.rejects(
      () => tasksApi.rolloverTomorrow._handler(otherOwnerCtx, { id: "t_foreign" }),
      /Not found/
    );
    await assert.rejects(
      () => tasksApi.remove._handler(otherOwnerCtx, { id: "t_foreign" }),
      /Not found/
    );
  }

  // 5. Notes no longer extract or emit hashtag tags
  {
    assert.equal("extractTags" in notesApi, false);
    const ctx = createMockCtx();
    const noteId = await notesApi.create._handler(ctx, {
      body: "Note mentioning #removed-tag and #cleanup",
      photoIds: [],
      createdAt: 2000,
    });
    const storedNote = ctx._store.notes.find((n) => n._id === noteId);
    assert.ok(storedNote);
    assert.equal("tags" in storedNote, false);

    const listed = await notesApi.listMine._handler(ctx, {});
    assert.equal(listed.length, 1);
    assert.equal("tags" in listed[0], false);
  }

  console.log("All tasks verification tests PASSED!");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
