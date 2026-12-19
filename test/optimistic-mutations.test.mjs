import assert from "node:assert/strict";

function createMockLocalStore(initialQueries = {}) {
  const store = new Map();
  for (const [key, val] of Object.entries(initialQueries)) {
    store.set(key, JSON.parse(JSON.stringify(val)));
  }

  const serialize = (func, args) => `${func.name || "func"}:${JSON.stringify(args || {})}`;

  return {
    getQuery(func, args) {
      return store.get(serialize(func, args));
    },
    setQuery(func, args, value) {
      store.set(serialize(func, args), JSON.parse(JSON.stringify(value)));
    },
    raw: store,
  };
}

function applyRemoveOptimistic(localStore, { id, pinHash }, activePinHash, listMineFunc) {
  const queryArgsList = [{}];
  if (activePinHash) queryArgsList.push({ pinHash: activePinHash });
  if (pinHash && pinHash !== activePinHash) queryArgsList.push({ pinHash });
  for (const qArgs of queryArgsList) {
    const current = localStore.getQuery(listMineFunc, qArgs);
    if (Array.isArray(current)) {
      localStore.setQuery(
        listMineFunc,
        qArgs,
        current.filter((n) => n._id !== id)
      );
    }
  }
}

function applySetImportantOptimistic(
  localStore,
  { id, important, pinHash },
  activePinHash,
  unlocked,
  listMineFunc
) {
  const queryArgsList = [{}];
  if (activePinHash) queryArgsList.push({ pinHash: activePinHash });
  if (pinHash && pinHash !== activePinHash) queryArgsList.push({ pinHash });
  for (const qArgs of queryArgsList) {
    const current = localStore.getQuery(listMineFunc, qArgs);
    if (Array.isArray(current)) {
      localStore.setQuery(
        listMineFunc,
        qArgs,
        current.map((n) =>
          n._id === id
            ? {
                ...n,
                important,
                isLocked: important ? Boolean(n.isLocked && !unlocked) : false,
              }
            : n
        )
      );
    }
  }
}

function nextDayString(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  const yy = String(dt.getUTCFullYear()).padStart(4, "0");
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function applyToggleTaskDoneOptimistic(
  localStore,
  { id },
  queryArgsList,
  listTasksFunc
) {
  for (const qArgs of queryArgsList) {
    const current = localStore.getQuery(listTasksFunc, qArgs);
    if (Array.isArray(current)) {
      localStore.setQuery(
        listTasksFunc,
        qArgs,
        current.map((t) => (t._id === id ? { ...t, done: !t.done } : t))
      );
    }
  }
}

function applyRolloverTaskTomorrowOptimistic(
  localStore,
  { id, todayDate },
  queryArgsList,
  listTasksFunc
) {
  for (const qArgs of queryArgsList) {
    const current = localStore.getQuery(listTasksFunc, qArgs);
    if (Array.isArray(current)) {
      localStore.setQuery(
        listTasksFunc,
        qArgs,
        current.map((t) => {
          if (t._id !== id) return t;
          const baseDate =
            todayDate && t.date < todayDate ? todayDate : t.date;
          return { ...t, date: nextDayString(baseDate) };
        })
      );
    }
  }
}

async function run() {
  const listMine = function listMine() {};
  const listTasks = function listTasks() {};

  // Test 1: Remove note removes target note from local query cache
  {
    const store = createMockLocalStore({
      "listMine:{}": [
        { _id: "n1", body: "hello", important: false },
        { _id: "n2", body: "world", important: true },
      ],
    });

    applyRemoveOptimistic(store, { id: "n1" }, null, listMine);
    const updated = store.getQuery(listMine, {});
    assert.equal(updated.length, 1);
    assert.equal(updated[0]._id, "n2");
  }

  // Test 2: Remove note updates both active pin query and default query if present
  {
    const store = createMockLocalStore({
      'listMine:{"pinHash":"pin_abc"}': [
        { _id: "n1", body: "secret", important: true },
        { _id: "n2", body: "other", important: false },
      ],
    });

    applyRemoveOptimistic(
      store,
      { id: "n1", pinHash: "pin_abc" },
      "pin_abc",
      listMine
    );
    const updated = store.getQuery(listMine, { pinHash: "pin_abc" });
    assert.equal(updated.length, 1);
    assert.equal(updated[0]._id, "n2");
  }

  // Test 3: Set important toggles to true optimistically
  {
    const store = createMockLocalStore({
      "listMine:{}": [
        { _id: "n1", body: "hello", important: false, isLocked: false },
      ],
    });

    applySetImportantOptimistic(
      store,
      { id: "n1", important: true },
      null,
      true,
      listMine
    );
    const updated = store.getQuery(listMine, {});
    assert.equal(updated[0].important, true);
    assert.equal(updated[0].isLocked, false);
  }

  // Test 4: Set important toggles to false optimistically and unlocks
  {
    const store = createMockLocalStore({
      "listMine:{}": [
        { _id: "n1", body: "hello", important: true, isLocked: true },
      ],
    });

    applySetImportantOptimistic(
      store,
      { id: "n1", important: false },
      null,
      false,
      listMine
    );
    const updated = store.getQuery(listMine, {});
    assert.equal(updated[0].important, false);
    assert.equal(updated[0].isLocked, false);
  }

  // Test 5: Toggle task done updates cached task queries optimistically
  {
    const rangeArgs = { fromDate: "2026-12-19", toDate: "2026-12-19", includeOverdueBefore: true };
    const store = createMockLocalStore({
      "listTasks:{}": [
        { _id: "t1", title: "Review PR", date: "2026-12-19", done: false },
      ],
      [`listTasks:${JSON.stringify(rangeArgs)}`]: [
        { _id: "t1", title: "Review PR", date: "2026-12-19", done: false },
      ],
    });

    applyToggleTaskDoneOptimistic(store, { id: "t1" }, [{}, rangeArgs], listTasks);
    assert.equal(store.getQuery(listTasks, {})[0].done, true);
    assert.equal(store.getQuery(listTasks, rangeArgs)[0].done, true);
  }

  // Test 6: Rollover task tomorrow updates overdue and today tasks optimistically
  {
    const store = createMockLocalStore({
      "listTasks:{}": [
        { _id: "t_overdue", title: "Old task", date: "2026-12-10", done: false },
        { _id: "t_yearend", title: "Year end", date: "2026-12-31", done: false },
      ],
    });

    applyRolloverTaskTomorrowOptimistic(
      store,
      { id: "t_overdue", todayDate: "2026-12-19" },
      [{}],
      listTasks
    );
    applyRolloverTaskTomorrowOptimistic(
      store,
      { id: "t_yearend", todayDate: "2026-12-19" },
      [{}],
      listTasks
    );
    const updated = store.getQuery(listTasks, {});
    assert.equal(updated[0].date, "2026-12-20");
    assert.equal(updated[1].date, "2027-01-01");
  }

  console.log("All optimistic mutation tests passed.");
}

run();
