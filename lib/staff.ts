// The team: accounts, working hours, and which services each person does.
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { DayHours, Settings } from "@/content/model";
import type { Diary, Staffer } from "./booking-core";
import { db } from "./db";
import { listTimeOff, newId } from "./store";

export type Role = "owner" | "stylist";
export type StaffData = { name: string; role: Role; active: boolean; bookable: boolean; canTakePayments: boolean; hours: DayHours[]; services: string[] };
export type Staff = StaffData & { id: string; email: string };

const toStaff = (r: { id: string; email: string; data: string }): Staff => ({ ...(JSON.parse(r.data) as StaffData), id: r.id, email: r.email });
export const listStaff = async () => (await db().prepare("SELECT id, email, data FROM staff").all() as { id: string; email: string; data: string }[]).map(toStaff).sort((a, b) => a.name.localeCompare(b.name));
export const getStaff = async (id: string) => (await listStaff()).find((s) => s.id === id);

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(password, salt, 64).toString("hex")}`;
}
export function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  const expected = Buffer.from(hash, "hex");
  return timingSafeEqual(scryptSync(password, Buffer.from(salt, "hex"), expected.length), expected);
}

export async function createStaff(email: string, password: string, data: StaffData) {
  const id = newId();
  await db().prepare("INSERT INTO staff (id, email, password, data) VALUES (?, ?, ?, ?)").run(id, email.toLowerCase(), hashPassword(password), JSON.stringify(data));
  return id;
}
export async function saveStaff({ id, email, ...data }: Staff) {
  await db().prepare("UPDATE staff SET email = ?, data = ? WHERE id = ?").run(email.toLowerCase(), JSON.stringify(data), id);
}
export async function setPassword(id: string, password: string) {
  await db().prepare("UPDATE staff SET password = ? WHERE id = ?").run(hashPassword(password), id);
}
export const endSessions = async (id: string) => { await db().prepare("DELETE FROM sessions WHERE staff_id = ?").run(id); };

/** The people whose time can be booked. Before anyone has an account, the studio is one chair on the default hours. */
export async function roster(settings: Settings): Promise<Staffer[]> {
  const all = await listStaff();
  if (!all.length) return [{ id: "studio", hours: settings.hours, services: [] }];
  return all.filter((s) => s.active && s.bookable).map(({ id, hours, services }) => ({ id, hours, services }));
}
export const diary = async (settings: Settings): Promise<Diary> => ({ rules: settings, staff: await roster(settings), timeOff: await listTimeOff() });
