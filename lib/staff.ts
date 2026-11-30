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
export const listStaff = () => (db().prepare("SELECT id, email, data FROM staff").all() as { id: string; email: string; data: string }[]).map(toStaff).sort((a, b) => a.name.localeCompare(b.name));
export const getStaff = (id: string) => listStaff().find((s) => s.id === id);

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(password, salt, 64).toString("hex")}`;
}
export function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  const expected = Buffer.from(hash, "hex");
  return timingSafeEqual(scryptSync(password, Buffer.from(salt, "hex"), expected.length), expected);
}

export function createStaff(email: string, password: string, data: StaffData) {
  const id = newId();
  db().prepare("INSERT INTO staff (id, email, password, data) VALUES (?, ?, ?, ?)").run(id, email.toLowerCase(), hashPassword(password), JSON.stringify(data));
  return id;
}
export function saveStaff({ id, email, ...data }: Staff) {
  db().prepare("UPDATE staff SET email = ?, data = ? WHERE id = ?").run(email.toLowerCase(), JSON.stringify(data), id);
}
export function setPassword(id: string, password: string) {
  db().prepare("UPDATE staff SET password = ? WHERE id = ?").run(hashPassword(password), id);
}
export const endSessions = (id: string) => { db().prepare("DELETE FROM sessions WHERE staff_id = ?").run(id); };

/** The people whose time can be booked. Before anyone has an account, the studio is one chair on the default hours. */
export function roster(settings: Settings): Staffer[] {
  const all = listStaff();
  if (!all.length) return [{ id: "studio", hours: settings.hours, services: [] }];
  return all.filter((s) => s.active && s.bookable).map(({ id, hours, services }) => ({ id, hours, services }));
}
export const diary = (settings: Settings): Diary => ({ rules: settings, staff: roster(settings), timeOff: listTimeOff() });
