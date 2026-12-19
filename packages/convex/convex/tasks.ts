import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidDateString(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const [yStr, mStr, dStr] = s.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function isValidTimeString(s: string): boolean {
  return TIME_RE.test(s);
}

export function nextCalendarDay(dateStr: string): string {
  if (!isValidDateString(dateStr)) {
    throw new Error("Invalid date");
  }
  const [yStr, mStr, dStr] = dateStr.split("-");
  const dt = new Date(
    Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + 1),
  );
  const y = String(dt.getUTCFullYear()).padStart(4, "0");
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function requireOwnerId(ctx: any): Promise<string> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Not signed in");
  return identity.subject;
}

async function requireOwnedTask(ctx: any, id: any) {
  const ownerId = await requireOwnerId(ctx);
  const task = await ctx.db.get(id);
  if (!task || task.ownerId !== ownerId) throw new Error("Not found");
  return task;
}

function parseTaskFields(args: {
  title: string;
  detail?: string;
  time?: string;
  date: string;
}) {
  const title = args.title.trim();
  if (!title) throw new Error("Title is required");
  if (!isValidDateString(args.date)) throw new Error("Invalid date");

  const rawDetail = args.detail?.trim();
  const detail = rawDetail ? rawDetail : undefined;

  const rawTime = args.time?.trim();
  let time: string | undefined = undefined;
  if (rawTime) {
    if (!isValidTimeString(rawTime)) throw new Error("Invalid time");
    time = rawTime;
  }

  return { title, detail, time, date: args.date };
}

export const listMine = query({
  args: {
    fromDate: v.optional(v.string()),
    toDate: v.optional(v.string()),
    includeOverdueBefore: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const ownerId = identity.subject;

    if (args.fromDate !== undefined && !isValidDateString(args.fromDate)) {
      throw new Error("Invalid fromDate");
    }
    if (args.toDate !== undefined && !isValidDateString(args.toDate)) {
      throw new Error("Invalid toDate");
    }
    if (
      args.fromDate !== undefined &&
      args.toDate !== undefined &&
      args.fromDate > args.toDate
    ) {
      return [];
    }

    const tasks = await ctx.db
      .query("tasks")
      .withIndex("by_owner_created", (q: any) => q.eq("ownerId", ownerId))
      .order("asc")
      .collect();

    if (args.fromDate === undefined && args.toDate === undefined) {
      return tasks;
    }

    return tasks.filter((task: any) => {
      const afterFrom =
        args.fromDate === undefined || task.date >= args.fromDate;
      const beforeTo = args.toDate === undefined || task.date <= args.toDate;
      const inRange = afterFrom && beforeTo;
      const isOverdue = Boolean(
        args.includeOverdueBefore &&
          args.fromDate !== undefined &&
          !task.done &&
          task.date < args.fromDate,
      );
      return inRange || isOverdue;
    });
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    detail: v.optional(v.string()),
    time: v.optional(v.string()),
    date: v.string(),
  },
  handler: async (ctx, args) => {
    const ownerId = await requireOwnerId(ctx);
    const { title, detail, time, date } = parseTaskFields(args);
    return await ctx.db.insert("tasks", {
      ownerId,
      title,
      detail,
      time,
      date,
      done: false,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("tasks"),
    title: v.string(),
    detail: v.optional(v.string()),
    time: v.optional(v.string()),
    date: v.string(),
    done: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireOwnedTask(ctx, args.id);
    const { title, detail, time, date } = parseTaskFields(args);
    const patch: {
      title: string;
      detail: string | undefined;
      time: string | undefined;
      date: string;
      updatedAt: number;
      done?: boolean;
    } = {
      title,
      detail,
      time,
      date,
      updatedAt: Date.now(),
    };
    if (args.done !== undefined) {
      patch.done = args.done;
    }
    await ctx.db.patch(args.id, patch);
  },
});

export const toggleDone = mutation({
  args: {
    id: v.id("tasks"),
  },
  handler: async (ctx, args) => {
    const task = await requireOwnedTask(ctx, args.id);
    await ctx.db.patch(args.id, {
      done: !task.done,
      updatedAt: Date.now(),
    });
  },
});

export const rolloverTomorrow = mutation({
  args: {
    id: v.id("tasks"),
    todayDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const task = await requireOwnedTask(ctx, args.id);
    const baseDate =
      args.todayDate &&
      isValidDateString(args.todayDate) &&
      task.date < args.todayDate
        ? args.todayDate
        : task.date;
    const nextDate = nextCalendarDay(baseDate);
    await ctx.db.patch(args.id, {
      date: nextDate,
      updatedAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: {
    id: v.id("tasks"),
  },
  handler: async (ctx, args) => {
    await requireOwnedTask(ctx, args.id);
    await ctx.db.delete(args.id);
  },
});
